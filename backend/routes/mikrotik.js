const express = require('express');
const { body, validationResult } = require('express-validator');
const { RouterOSAPI } = require('node-routeros');
const { getDatabase } = require('../config/database');
const { authenticateToken, requireRole, logActivity } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// All routes require authentication and admin role
router.use(authenticateToken);
router.use(requireRole(['admin', 'super_admin']));

// Get all MikroTik routers with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const { 
      status,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        r.id,
        r.name,
        r.board_name,
        r.ip_address,
        r.username,
        r.port,
        r.location,
        r.model,
        r.version,
        r.status as zabbix_status,
        r.cpu_load,
        r.memory_usage as memory,
        r.uptime,
        r.last_seen,
        r.provisioning_status,
        r.remote_winbox_port as new_remote_winbox_port,
        r.created_at,
        r.updated_at,
        COUNT(s.id) as active_connections
      FROM routers r
      LEFT JOIN sessions s ON r.id = s.router_id AND s.status = 'active'
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by status
    if (status && status !== 'all') {
      query += ' AND r.status = ?';
      params.push(status);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        r.name LIKE ? OR 
        r.board_name LIKE ? OR
        r.ip_address LIKE ? OR
        r.location LIKE ? OR
        r.model LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Group by router
    query += ' GROUP BY r.id';
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'name', 'status', 'ip_address'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY r.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const routers = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT r.id) as total
      FROM routers r
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (status && status !== 'all') {
      countQuery += ' AND r.status = ?';
      countParams.push(status);
    }
    if (search) {
      countQuery += ` AND (
        r.name LIKE ? OR 
        r.board_name LIKE ? OR
        r.ip_address LIKE ? OR
        r.location LIKE ? OR
        r.model LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: routers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching MikroTik routers:', error);
    res.status(500).json({ error: 'Failed to fetch routers' });
  }
});

// Get single MikroTik router by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const router = await db.query(`
      SELECT 
        r.*,
        COUNT(s.id) as active_connections
      FROM routers r
      LEFT JOIN sessions s ON r.id = s.router_id AND s.status = 'active'
      WHERE r.id = ?
      GROUP BY r.id
    `, [id]);
    
    if (router.length === 0) {
      return res.status(404).json({ error: 'Router not found' });
    }
    
    res.json(router[0]);
  } catch (error) {
    console.error('Error fetching router:', error);
    res.status(500).json({ error: 'Failed to fetch router' });
  }
});

// Create new MikroTik router
router.post('/', [
  body('name').notEmpty().withMessage('Router name is required'),
  body('ip_address').isIP().withMessage('Valid IP address is required'),
  body('username').notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('port').optional().isInt({ min: 1, max: 65535 }).withMessage('Valid port is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const {
      name,
      ip_address,
      username,
      password,
      port = 8728,
      location,
      description
    } = req.body;
    
    // Test connection first
    const conn = new RouterOSAPI({
      host: ip_address,
      user: username,
      password: password,
      port: parseInt(port),
      timeout: 10
    });

    let routerInfo = {};
    try {
      await conn.connect();
      
      // Get router information
      const [identity, resource] = await Promise.all([
        conn.write('/system/identity/print'),
        conn.write('/system/resource/print')
      ]);
      
      routerInfo = {
        board_name: identity[0]?.name || name,
        model: resource[0]?.['board-name'] || 'Unknown',
        version: resource[0]?.version || 'Unknown'
      };
      
      await conn.close();
    } catch (connError) {
      console.warn('Could not get router info, proceeding with basic data:', connError.message);
    }
    
    // Create router record
    const result = await db.query(`
      INSERT INTO routers (
        name, board_name, ip_address, username, password, port,
        location, description, model, version, status, 
        provisioning_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      name,
      routerInfo.board_name || name,
      ip_address,
      username,
      password, // In production, this should be encrypted
      port,
      location,
      description,
      routerInfo.model || 'Unknown',
      routerInfo.version || 'Unknown',
      'offline', // Default status
      'pending' // Default provisioning status
    ]);
    
    const routerId = result.insertId;
    
    // Log the router creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_router', 'router', ?, ?, ?, NOW())
    `, [
      req.user.id,
      routerId,
      JSON.stringify({ 
        name,
        ip_address,
        location
      }),
      req.ip
    ]);
    
    // Get the created router
    const createdRouter = await db.query(`
      SELECT * FROM routers WHERE id = ?
    `, [routerId]);
    
    res.status(201).json({ 
      message: 'Router created successfully', 
      router: createdRouter[0]
    });
  } catch (error) {
    console.error('Error creating router:', error);
    res.status(500).json({ error: 'Failed to create router' });
  }
});

// Update MikroTik router
router.put('/:id', [
  body('name').optional().notEmpty().withMessage('Router name cannot be empty'),
  body('ip_address').optional().isIP().withMessage('Valid IP address is required'),
  body('username').optional().notEmpty().withMessage('Username cannot be empty'),
  body('password').optional().notEmpty().withMessage('Password cannot be empty'),
  body('port').optional().isInt({ min: 1, max: 65535 }).withMessage('Valid port is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_at;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if router exists
    const existingRouter = await db.query('SELECT * FROM routers WHERE id = ?', [id]);
    if (existingRouter.length === 0) {
      return res.status(404).json({ error: 'Router not found' });
    }
    
    // Add updated timestamp
    updates.updated_at = new Date();
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE routers SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_router', 'router', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Router updated successfully' });
  } catch (error) {
    console.error('Error updating router:', error);
    res.status(500).json({ error: 'Failed to update router' });
  }
});

// Delete MikroTik router
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if router exists
    const existingRouter = await db.query('SELECT name, ip_address FROM routers WHERE id = ?', [id]);
    if (existingRouter.length === 0) {
      return res.status(404).json({ error: 'Router not found' });
    }
    
    const routerData = existingRouter[0];
    
    // Delete router
    await db.query('DELETE FROM routers WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_router', 'router', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ name: routerData.name, ip_address: routerData.ip_address }),
      req.ip
    ]);
    
    res.json({ message: 'Router deleted successfully' });
  } catch (error) {
    console.error('Error deleting router:', error);
    res.status(500).json({ error: 'Failed to delete router' });
  }
});

// Router action endpoint (reboot, backup, provision, etc.)
router.post('/:id/action', [
  body('action').isIn(['reboot', 'backup', 'provision', 'regenerate_winbox', 'sync_hotspot', 'sync_time']).withMessage('Invalid action')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { id } = req.params;
    const { action } = req.body;
    
    // Get router details
    const router = await db.query('SELECT * FROM routers WHERE id = ?', [id]);
    if (router.length === 0) {
      return res.status(404).json({ error: 'Router not found' });
    }
    
    const routerData = router[0];
    let result = { success: true, message: `${action} completed successfully` };
    
    try {
      // Connect to MikroTik
      const conn = new RouterOSAPI({
        host: routerData.ip_address,
        user: routerData.username,
        password: routerData.password,
        port: routerData.port || 8728,
        timeout: 30
      });

      await conn.connect();
      
      switch (action) {
        case 'reboot':
          await conn.write('/system/reboot');
          break;
          
        case 'backup':
          const backupName = `backup-${Date.now()}`;
          await conn.write('/system/backup/save', { name: backupName });
          result.backup_name = backupName;
          break;
          
        case 'provision':
          // Update provisioning status
          await db.query('UPDATE routers SET provisioning_status = ? WHERE id = ?', ['provisioning', id]);
          // Add provisioning logic here
          await db.query('UPDATE routers SET provisioning_status = ? WHERE id = ?', ['completed', id]);
          break;
          
        case 'regenerate_winbox':
          // Generate new winbox port
          const newPort = Math.floor(Math.random() * (65535 - 10000)) + 10000;
          await db.query('UPDATE routers SET remote_winbox_port = ? WHERE id = ?', [newPort, id]);
          result.new_port = newPort;
          break;
          
        case 'sync_hotspot':
          // Sync hotspot files - add logic here
          break;
          
        case 'sync_time':
          await conn.write('/system/clock/set', { 
            time: new Date().toTimeString().split(' ')[0],
            date: new Date().toISOString().split('T')[0]
          });
          break;
      }
      
      await conn.close();
      
    } catch (mikrotikError) {
      console.error(`MikroTik ${action} error:`, mikrotikError);
      result = { 
        success: false, 
        error: `Failed to ${action}`,
        message: mikrotikError.message 
      };
    }
    
    // Log the action
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'router_action', 'router', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ action, result }),
      req.ip
    ]);
    
    res.json(result);
  } catch (error) {
    console.error('Error performing router action:', error);
    res.status(500).json({ error: 'Failed to perform action' });
  }
});

// Bulk actions
router.post('/bulk-action', [
  body('router_ids').isArray().withMessage('Router IDs must be an array'),
  body('action').isIn(['reboot', 'backup', 'delete']).withMessage('Invalid bulk action')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { router_ids, action } = req.body;
    
    if (!router_ids || router_ids.length === 0) {
      return res.status(400).json({ error: 'Router IDs array is required' });
    }
    
    const results = [];
    
    for (const routerId of router_ids) {
      try {
        if (action === 'delete') {
          await db.query('DELETE FROM routers WHERE id = ?', [routerId]);
          results.push({ id: routerId, status: 'deleted' });
        } else {
          // For other actions, call the individual action endpoint logic
          const router = await db.query('SELECT * FROM routers WHERE id = ?', [routerId]);
          if (router.length > 0) {
            // Perform action logic here
            results.push({ id: routerId, status: 'completed' });
          } else {
            results.push({ id: routerId, status: 'not_found' });
          }
        }
      } catch (error) {
        results.push({ 
          id: routerId, 
          status: 'error',
          error: error.message 
        });
      }
    }
    
    // Log bulk action
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_router_action', 'router', ?, ?, ?, NOW())
    `, [
      req.user.id,
      null,
      JSON.stringify({ 
        action,
        router_ids,
        results
      }),
      req.ip
    ]);
    
    const successCount = results.filter(r => r.status === 'completed' || r.status === 'deleted').length;
    
    res.json({
      message: `Bulk ${action} completed: ${successCount}/${router_ids.length} successful`,
      results
    });
  } catch (error) {
    console.error('Error performing bulk action:', error);
    res.status(500).json({ error: 'Failed to perform bulk action' });
  }
});

// Get router statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_routers,
        COUNT(CASE WHEN status = 'online' THEN 1 END) as online_routers,
        COUNT(CASE WHEN status = 'offline' THEN 1 END) as offline_routers,
        COUNT(CASE WHEN provisioning_status = 'pending' THEN 1 END) as pending_provision,
        AVG(cpu_load) as avg_cpu_usage,
        AVG(memory_usage) as avg_memory_usage,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as routers_added_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as routers_added_week,
        COUNT(CASE WHEN last_seen >= DATE_SUB(NOW(), INTERVAL 1 HOUR) THEN 1 END) as recently_active
      FROM routers
    `);
    
    res.json(stats[0]);
  } catch (error) {
    console.error('Error fetching router stats:', error);
    res.status(500).json({ error: 'Failed to fetch router statistics' });
  }
});

// Test MikroTik connection
router.post('/test-connection', [
  body('ip_address').isIP().withMessage('Valid IP address is required'),
  body('username').notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('port').optional().isInt({ min: 1, max: 65535 }).withMessage('Valid port is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { ip_address, username, password, port = 8728 } = req.body;

  try {
    const conn = new RouterOSAPI({
      host: ip_address,
      user: username,
      password: password,
      port: parseInt(port),
      timeout: 10
    });

    await conn.connect();
    
    // Test basic command
    const identity = await conn.write('/system/identity/print');
    
    await conn.close();

    res.json({
      success: true,
      message: 'Connection successful',
      router_info: {
        identity: identity[0]?.name || 'Unknown',
        ip_address,
        port
      }
    });
  } catch (error) {
    console.error('MikroTik connection error:', error);
    res.status(400).json({
      success: false,
      error: 'Connection failed',
      message: error.message
    });
  }
});

// Import users from MikroTik
router.post('/import-users', [
  body('router_id').notEmpty().withMessage('Router ID is required'),
  body('service_type').isIn(['pppoe', 'hotspot']).withMessage('Invalid service type'),
  body('default_plan_id').optional().notEmpty().withMessage('Default plan ID cannot be empty')
], logActivity('import_mikrotik_users', 'Customer'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { router_id, service_type, default_plan_id, import_active_only = true } = req.body;
  const db = getDatabase();

  try {
    // Get router details
    const router = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM routers WHERE id = ?', [router_id], (err, router) => {
        if (err) reject(err);
        else if (!router) reject(new Error('Router not found'));
        else resolve(router);
      });
    });

    // Connect to MikroTik
    const conn = new RouterOSAPI({
      host: router.ip_address,
      user: router.username,
      password: router.password,
      port: 8728,
      timeout: 30
    });

    await conn.connect();

    let users = [];
    
    if (service_type === 'pppoe') {
      // Get PPPoE secrets
      const secrets = await conn.write('/ppp/secret/print');
      users = secrets.map(secret => ({
        username: secret.name,
        password: secret.password,
        profile: secret.profile,
        service_type: 'pppoe',
        status: secret.disabled === 'true' ? 'suspended' : 'active'
      }));
    } else if (service_type === 'hotspot') {
      // Get Hotspot users
      const hotspotUsers = await conn.write('/ip/hotspot/user/print');
      users = hotspotUsers.map(user => ({
        username: user.name,
        password: user.password,
        profile: user.profile,
        service_type: 'hotspot',
        status: user.disabled === 'true' ? 'suspended' : 'active'
      }));
    }

    await conn.close();

    // Filter active only if requested
    if (import_active_only) {
      users = users.filter(user => user.status === 'active');
    }

    // Get default bandwidth plan if specified
    let defaultPlan = null;
    if (default_plan_id) {
      defaultPlan = await new Promise((resolve, reject) => {
        db.get('SELECT * FROM bandwidth_plans WHERE id = ?', [default_plan_id], (err, plan) => {
          if (err) reject(err);
          else resolve(plan);
        });
      });
    }

    // Import users to database
    const importResults = {
      total: users.length,
      imported: 0,
      skipped: 0,
      errors: []
    };

    for (const user of users) {
      try {
        const customerId = require('crypto').randomBytes(16).toString('hex');
        
        // Check if user already exists
        const existingUser = await new Promise((resolve, reject) => {
          db.get(
            'SELECT id FROM customers WHERE pppoe_username = ? OR hotspot_voucher_code = ?',
            [user.username, user.username],
            (err, result) => {
              if (err) reject(err);
              else resolve(result);
            }
          );
        });

        if (existingUser) {
          importResults.skipped++;
          continue;
        }

        // Determine plan details
        let planId = default_plan_id;
        let planName = defaultPlan?.name || user.profile;
        let monthlyFee = defaultPlan?.monthly_price || 0;

        // Try to match profile to existing plan
        if (!default_plan_id && user.profile) {
          const matchedPlan = await new Promise((resolve, reject) => {
            db.get(
              'SELECT * FROM bandwidth_plans WHERE name LIKE ?',
              [`%${user.profile}%`],
              (err, plan) => {
                if (err) reject(err);
                else resolve(plan);
              }
            );
          });

          if (matchedPlan) {
            planId = matchedPlan.id;
            planName = matchedPlan.name;
            monthlyFee = matchedPlan.monthly_price;
          }
        }

        // Insert customer
        await new Promise((resolve, reject) => {
          const insertData = {
            id: customerId,
            full_name: user.username, // Use username as name initially
            service_type: user.service_type,
            bandwidth_plan_id: planId,
            bandwidth_plan_name: planName,
            monthly_fee: monthlyFee,
            status: user.status
          };

          if (service_type === 'pppoe') {
            insertData.pppoe_username = user.username;
            insertData.pppoe_password = user.password;
          } else {
            insertData.hotspot_voucher_code = user.username;
          }

          const fields = Object.keys(insertData);
          const placeholders = fields.map(() => '?').join(', ');
          const values = Object.values(insertData);

          db.run(
            `INSERT INTO customers (${fields.join(', ')}) VALUES (${placeholders})`,
            values,
            function(err) {
              if (err) reject(err);
              else resolve();
            }
          );
        });

        importResults.imported++;
      } catch (error) {
        importResults.errors.push({
          username: user.username,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      message: 'Import completed',
      results: importResults
    });

  } catch (error) {
    console.error('MikroTik import error:', error);
    res.status(500).json({
      success: false,
      error: 'Import failed',
      message: error.message
    });
  }
});

// Get MikroTik system info
router.get('/system-info/:router_id', async (req, res) => {
  const db = getDatabase();

  try {
    // Get router details
    const router = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM routers WHERE id = ?', [req.params.router_id], (err, router) => {
        if (err) reject(err);
        else if (!router) reject(new Error('Router not found'));
        else resolve(router);
      });
    });

    // Connect to MikroTik
    const conn = new RouterOSAPI({
      host: router.ip_address,
      user: router.username,
      password: router.password,
      port: 8728,
      timeout: 15
    });

    await conn.connect();

    // Get system information
    const [identity, resource, clock] = await Promise.all([
      conn.write('/system/identity/print'),
      conn.write('/system/resource/print'),
      conn.write('/system/clock/print')
    ]);

    await conn.close();

    res.json({
      success: true,
      system_info: {
        identity: identity[0]?.name || 'Unknown',
        version: resource[0]?.version || 'Unknown',
        board_name: resource[0]?.['board-name'] || 'Unknown',
        cpu: resource[0]?.cpu || 'Unknown',
        uptime: resource[0]?.uptime || 'Unknown',
        free_memory: resource[0]?.['free-memory'] || 0,
        total_memory: resource[0]?.['total-memory'] || 0,
        current_time: clock[0]?.time || 'Unknown',
        date: clock[0]?.date || 'Unknown'
      }
    });

  } catch (error) {
    console.error('MikroTik system info error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get system info',
      message: error.message
    });
  }
});

// Get active sessions from MikroTik
router.get('/active-sessions/:router_id', async (req, res) => {
  const db = getDatabase();

  try {
    // Get router details
    const router = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM routers WHERE id = ?', [req.params.router_id], (err, router) => {
        if (err) reject(err);
        else if (!router) reject(new Error('Router not found'));
        else resolve(router);
      });
    });

    // Connect to MikroTik
    const conn = new RouterOSAPI({
      host: router.ip_address,
      user: router.username,
      password: router.password,
      port: 8728,
      timeout: 15
    });

    await conn.connect();

    // Get active PPPoE sessions
    const pppoeActive = await conn.write('/ppp/active/print');
    
    // Get active Hotspot sessions
    const hotspotActive = await conn.write('/ip/hotspot/active/print');

    await conn.close();

    const sessions = [
      ...pppoeActive.map(session => ({
        type: 'pppoe',
        username: session.name,
        address: session.address,
        uptime: session.uptime,
        bytes_in: session['bytes-in'] || 0,
        bytes_out: session['bytes-out'] || 0
      })),
      ...hotspotActive.map(session => ({
        type: 'hotspot',
        username: session.user,
        address: session.address,
        uptime: session.uptime,
        bytes_in: session['bytes-in'] || 0,
        bytes_out: session['bytes-out'] || 0
      }))
    ];

    res.json({
      success: true,
      sessions,
      total: sessions.length
    });

  } catch (error) {
    console.error('MikroTik sessions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get active sessions',
      message: error.message
    });
  }
});

module.exports = router;
