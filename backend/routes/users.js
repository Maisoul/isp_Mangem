const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');
const multer = require('multer');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Get all users with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      connection_type, 
      status, 
      search, 
      active_subscription,
      has_expiry,
      expired,
      offline,
      page = 1,
      limit = 20,
      sort_by = 'created_date',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        c.id,
        c.username,
        c.full_name,
        c.email,
        c.phone,
        c.status,
        c.connection_type,
        c.bandwidth_plan_name,
        c.package_id,
        c.expiry_date,
        c.created_date,
        c.last_online,
        c.account_number,
        p.name as package_name,
        p.price as package_price,
        CASE 
          WHEN c.expiry_date IS NOT NULL AND c.expiry_date < NOW() THEN 1
          ELSE 0
        END as is_expired,
        CASE 
          WHEN c.last_online IS NULL OR c.last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE) THEN 1
          ELSE 0
        END as is_offline
      FROM customers c
      LEFT JOIN packages p ON c.package_id = p.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by connection type
    if (connection_type && connection_type !== 'all') {
      query += ' AND c.connection_type = ?';
      params.push(connection_type);
    }
    
    // Filter by status
    if (status) {
      if (status === 'suspended') {
        query += ' AND c.status = "suspended"';
      } else if (status === 'offline') {
        query += ' AND (c.last_online IS NULL OR c.last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE))';
      } else {
        query += ' AND c.status = ?';
        params.push(status);
      }
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        c.username LIKE ? OR 
        c.full_name LIKE ? OR 
        c.email LIKE ? OR 
        c.phone LIKE ? OR
        c.account_number LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Filter by active subscription
    if (active_subscription === 'true') {
      query += ' AND c.status = "active"';
    }
    
    // Filter by expiry
    if (has_expiry === 'true') {
      query += ' AND c.expiry_date IS NOT NULL';
    } else if (has_expiry === 'false') {
      query += ' AND c.expiry_date IS NULL';
    }
    
    // Filter expired users
    if (expired === 'true') {
      query += ' AND c.expiry_date IS NOT NULL AND c.expiry_date < NOW()';
    }
    
    // Filter offline users
    if (offline === 'true') {
      query += ' AND (c.last_online IS NULL OR c.last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE))';
    }
    
    // Add sorting
    const allowedSortFields = ['username', 'full_name', 'created_date', 'last_online', 'expiry_date'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_date';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY c.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const users = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM customers c
      LEFT JOIN packages p ON c.package_id = p.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (connection_type && connection_type !== 'all') {
      countQuery += ' AND c.connection_type = ?';
      countParams.push(connection_type);
    }
    if (status) {
      if (status === 'suspended') {
        countQuery += ' AND c.status = "suspended"';
      } else if (status === 'offline') {
        countQuery += ' AND (c.last_online IS NULL OR c.last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE))';
      } else {
        countQuery += ' AND c.status = ?';
        countParams.push(status);
      }
    }
    if (search) {
      countQuery += ` AND (
        c.username LIKE ? OR 
        c.full_name LIKE ? OR 
        c.email LIKE ? OR 
        c.phone LIKE ? OR
        c.account_number LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN connection_type = 'hotspot' THEN 1 END) as hotspot_users,
        COUNT(CASE WHEN connection_type = 'pppoe' THEN 1 END) as pppoe_users,
        COUNT(CASE WHEN status = 'suspended' THEN 1 END) as paused_users,
        COUNT(CASE WHEN last_online IS NULL OR last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE) THEN 1 END) as offline_users,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_users,
        COUNT(CASE WHEN expiry_date IS NOT NULL AND expiry_date < NOW() THEN 1 END) as expired_users,
        COUNT(CASE WHEN expiry_date IS NOT NULL THEN 1 END) as users_with_expiry,
        AVG(CASE WHEN status = 'active' THEN 1 ELSE 0 END) * 100 as active_percentage
      FROM customers
    `);
    
    res.json(stats[0]);
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ error: 'Failed to fetch user statistics' });
  }
});

// Get single user by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await db.query(`
      SELECT 
        c.*,
        p.name as package_name,
        p.price as package_price,
        p.bandwidth_up,
        p.bandwidth_down
      FROM customers c
      LEFT JOIN packages p ON c.package_id = p.id
      WHERE c.id = ?
    `, [id]);
    
    if (user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(user[0]);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Create new user
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      username,
      password,
      full_name,
      email,
      phone,
      connection_type = 'hotspot',
      package_id,
      expiry_date,
      status = 'active',
      account_number
    } = req.body;
    
    // Validate required fields
    if (!username || !full_name) {
      return res.status(400).json({ error: 'Username and full name are required' });
    }
    
    // Check if username already exists
    const existingUser = await db.query('SELECT id FROM customers WHERE username = ?', [username]);
    if (existingUser.length > 0) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    
    // Generate account number if not provided
    const finalAccountNumber = account_number || `ACC${Date.now()}`;
    
    const result = await db.query(`
      INSERT INTO customers (
        username, password, full_name, email, phone, connection_type,
        package_id, expiry_date, status, account_number, created_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      username, password, full_name, email, phone, connection_type,
      package_id, expiry_date, status, finalAccountNumber
    ]);
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_user', 'customer', ?, ?, ?, NOW())
    `, [
      req.user.id,
      result.insertId,
      JSON.stringify({ username, full_name, connection_type }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: 'User created successfully', 
      id: result.insertId 
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Update user
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_date;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if user exists
    const existingUser = await db.query('SELECT * FROM customers WHERE id = ?', [id]);
    if (existingUser.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE customers SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_user', 'customer', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user exists
    const existingUser = await db.query('SELECT username, full_name FROM customers WHERE id = ?', [id]);
    if (existingUser.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Delete user
    await db.query('DELETE FROM customers WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_user', 'customer', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ username: existingUser[0].username, full_name: existingUser[0].full_name }),
      req.ip
    ]);
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Bulk delete users
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { user_ids } = req.body;
    
    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ error: 'User IDs array is required' });
    }
    
    // Get user details for logging
    const users = await db.query(
      `SELECT id, username, full_name FROM customers WHERE id IN (${user_ids.map(() => '?').join(',')})`,
      user_ids
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'No users found' });
    }
    
    // Delete users
    await db.query(
      `DELETE FROM customers WHERE id IN (${user_ids.map(() => '?').join(',')})`,
      user_ids
    );
    
    // Log bulk deletion
    for (const user of users) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_delete_user', 'customer', ?, ?, ?, NOW())
      `, [
        req.user.id,
        user.id,
        JSON.stringify({ username: user.username, full_name: user.full_name }),
        req.ip
      ]);
    }
    
    res.json({ 
      message: `${users.length} users deleted successfully`,
      deleted_count: users.length
    });
  } catch (error) {
    console.error('Error bulk deleting users:', error);
    res.status(500).json({ error: 'Failed to delete users' });
  }
});

// Send bulk SMS
router.post('/bulk-sms', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { user_ids, message, template_id } = req.body;
    
    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ error: 'User IDs array is required' });
    }
    
    if (!message && !template_id) {
      return res.status(400).json({ error: 'Message or template ID is required' });
    }
    
    // Get users with phone numbers
    const users = await db.query(
      `SELECT id, username, full_name, phone FROM customers WHERE id IN (${user_ids.map(() => '?').join(',')}) AND phone IS NOT NULL`,
      user_ids
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: 'No users with phone numbers found' });
    }
    
    let finalMessage = message;
    
    // If template_id is provided, get template
    if (template_id) {
      const template = await db.query('SELECT content FROM sms_templates WHERE id = ?', [template_id]);
      if (template.length > 0) {
        finalMessage = template[0].content;
      }
    }
    
    // Send SMS to each user
    const smsResults = [];
    for (const user of users) {
      try {
        // Replace placeholders in message
        let personalizedMessage = finalMessage
          .replace('{username}', user.username)
          .replace('{full_name}', user.full_name);
        
        // Here you would integrate with your SMS service (Twilio, etc.)
        // For now, we'll just log the SMS
        await db.query(`
          INSERT INTO sms_logs (phone, message, status, user_id, sent_by, created_at)
          VALUES (?, ?, 'sent', ?, ?, NOW())
        `, [user.phone, personalizedMessage, user.id, req.user.id]);
        
        smsResults.push({ user_id: user.id, status: 'sent' });
      } catch (error) {
        console.error(`Error sending SMS to user ${user.id}:`, error);
        smsResults.push({ user_id: user.id, status: 'failed', error: error.message });
      }
    }
    
    res.json({ 
      message: 'Bulk SMS processing completed',
      results: smsResults,
      total_sent: smsResults.filter(r => r.status === 'sent').length
    });
  } catch (error) {
    console.error('Error sending bulk SMS:', error);
    res.status(500).json({ error: 'Failed to send bulk SMS' });
  }
});

// Bulk change package
router.post('/bulk-change-package', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { user_ids, package_id, expiry_date } = req.body;
    
    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ error: 'User IDs array is required' });
    }
    
    if (!package_id) {
      return res.status(400).json({ error: 'Package ID is required' });
    }
    
    // Verify package exists
    const packageExists = await db.query('SELECT name FROM packages WHERE id = ?', [package_id]);
    if (packageExists.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }
    
    // Update users' packages
    let updateQuery = 'UPDATE customers SET package_id = ?';
    let params = [package_id];
    
    if (expiry_date) {
      updateQuery += ', expiry_date = ?';
      params.push(expiry_date);
    }
    
    updateQuery += ` WHERE id IN (${user_ids.map(() => '?').join(',')})`;
    params.push(...user_ids);
    
    await db.query(updateQuery, params);
    
    // Log the bulk package change
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_change_package', 'customer', ?, ?, ?, NOW())
    `, [
      req.user.id,
      0, // No specific entity ID for bulk operations
      JSON.stringify({ 
        user_ids, 
        new_package_id: package_id, 
        package_name: packageExists[0].name,
        expiry_date 
      }),
      req.ip
    ]);
    
    res.json({ 
      message: `Package updated for ${user_ids.length} users`,
      updated_count: user_ids.length
    });
  } catch (error) {
    console.error('Error bulk changing package:', error);
    res.status(500).json({ error: 'Failed to change package for users' });
  }
});

// Export users
router.post('/export', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { user_ids, format = 'csv' } = req.body;
    
    let users;
    if (user_ids && user_ids.length > 0) {
      // Export specific users
      users = await db.query(
        `SELECT * FROM customers WHERE id IN (${user_ids.map(() => '?').join(',')})`,
        user_ids
      );
    } else {
      // Export all users
      users = await db.query('SELECT * FROM customers ORDER BY created_date DESC');
    }
    
    if (format === 'json') {
      res.json(users);
    } else {
      // CSV format
      const csv = users.map(user => 
        Object.values(user).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );
      
      const headers = Object.keys(users[0] || {}).join(',');
      const csvContent = [headers, ...csv].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=users_export.csv');
      res.send(csvContent);
    }
  } catch (error) {
    console.error('Error exporting users:', error);
    res.status(500).json({ error: 'Failed to export users' });
  }
});

// Import users from Excel
router.post('/import/excel', authenticateToken, requireRole(['admin', 'super_admin']), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Excel file is required' });
    }
    
    // Read Excel file
    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet);
    
    const results = [];
    let successCount = 0;
    let errorCount = 0;
    
    for (const row of data) {
      try {
        const {
          username,
          password,
          full_name,
          email,
          phone,
          connection_type = 'hotspot',
          package_id,
          expiry_date,
          status = 'active'
        } = row;
        
        if (!username || !full_name) {
          results.push({ row, status: 'error', message: 'Username and full name are required' });
          errorCount++;
          continue;
        }
        
        // Check if username already exists
        const existingUser = await db.query('SELECT id FROM customers WHERE username = ?', [username]);
        if (existingUser.length > 0) {
          results.push({ row, status: 'error', message: 'Username already exists' });
          errorCount++;
          continue;
        }
        
        // Insert user
        await db.query(`
          INSERT INTO customers (
            username, password, full_name, email, phone, connection_type,
            package_id, expiry_date, status, account_number, created_date
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
        `, [
          username, password, full_name, email, phone, connection_type,
          package_id, expiry_date, status, `ACC${Date.now()}_${Math.random().toString(36).substr(2, 5)}`
        ]);
        
        results.push({ row, status: 'success', message: 'User created successfully' });
        successCount++;
      } catch (error) {
        results.push({ row, status: 'error', message: error.message });
        errorCount++;
      }
    }
    
    // Clean up uploaded file
    fs.unlinkSync(req.file.path);
    
    // Log the import
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'import_users_excel', 'customer', ?, ?, ?, NOW())
    `, [
      req.user.id,
      0,
      JSON.stringify({ total_rows: data.length, success_count: successCount, error_count: errorCount }),
      req.ip
    ]);
    
    res.json({
      message: 'Import completed',
      total_rows: data.length,
      success_count: successCount,
      error_count: errorCount,
      results
    });
  } catch (error) {
    console.error('Error importing users from Excel:', error);
    
    // Clean up uploaded file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ error: 'Failed to import users from Excel' });
  }
});

module.exports = router;
