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

// Get all packages with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      type, 
      is_trial,
      is_active,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        p.id,
        p.name,
        p.description,
        p.price,
        p.download_speed,
        p.upload_speed,
        p.data_limit,
        p.time_limit,
        p.device_limit,
        p.type,
        p.is_trial,
        p.is_active,
        p.burst_speed,
        p.burst_threshold,
        p.burst_time,
        p.priority,
        p.pool_name,
        p.queue_type,
        p.parent_queue,
        p.max_limit,
        p.created_at,
        p.updated_at,
        COUNT(c.id) as subscriber_count,
        SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue
      FROM packages p
      LEFT JOIN customers c ON p.id = c.package_id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by type
    if (type) {
      query += ' AND p.type = ?';
      params.push(type);
    }
    
    // Filter by trial status
    if (is_trial !== undefined) {
      query += ' AND p.is_trial = ?';
      params.push(is_trial === 'true' ? 1 : 0);
    }
    
    // Filter by active status
    if (is_active !== undefined) {
      query += ' AND p.is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        p.name LIKE ? OR 
        p.description LIKE ? OR
        p.type LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    
    // Add GROUP BY clause
    query += ' GROUP BY p.id';
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'name', 'price', 'download_speed', 'type'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY p.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const packages = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT p.id) as total
      FROM packages p
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (type) {
      countQuery += ' AND p.type = ?';
      countParams.push(type);
    }
    if (is_trial !== undefined) {
      countQuery += ' AND p.is_trial = ?';
      countParams.push(is_trial === 'true' ? 1 : 0);
    }
    if (is_active !== undefined) {
      countQuery += ' AND p.is_active = ?';
      countParams.push(is_active === 'true' ? 1 : 0);
    }
    if (search) {
      countQuery += ` AND (
        p.name LIKE ? OR 
        p.description LIKE ? OR
        p.type LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: packages,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching packages:', error);
    res.status(500).json({ error: 'Failed to fetch packages' });
  }
});

// Get package statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_packages,
        COUNT(CASE WHEN is_active = 1 THEN 1 END) as active_packages,
        COUNT(CASE WHEN is_active = 0 THEN 1 END) as inactive_packages,
        COUNT(CASE WHEN type = 'hotspot' THEN 1 END) as hotspot_packages,
        COUNT(CASE WHEN type = 'pppoe' THEN 1 END) as pppoe_packages,
        COUNT(CASE WHEN type = 'data_plan' THEN 1 END) as data_plan_packages,
        COUNT(CASE WHEN is_trial = 1 THEN 1 END) as trial_packages,
        AVG(price) as average_price,
        MIN(price) as min_price,
        MAX(price) as max_price,
        AVG(download_speed) as average_speed,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 END) as packages_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as packages_this_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as packages_this_month
      FROM packages
    `);
    
    // Get subscriber statistics
    const subscriberStats = await db.query(`
      SELECT 
        COUNT(c.id) as total_subscribers,
        SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as total_monthly_revenue,
        AVG(CASE WHEN c.status = 'active' THEN p.price ELSE NULL END) as average_revenue_per_user
      FROM packages p
      LEFT JOIN customers c ON p.id = c.package_id
    `);
    
    res.json({
      ...stats[0],
      ...subscriberStats[0]
    });
  } catch (error) {
    console.error('Error fetching package stats:', error);
    res.status(500).json({ error: 'Failed to fetch package statistics' });
  }
});

// Get single package by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const package = await db.query(`
      SELECT 
        p.*,
        COUNT(c.id) as subscriber_count,
        SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue
      FROM packages p
      LEFT JOIN customers c ON p.id = c.package_id
      WHERE p.id = ?
      GROUP BY p.id
    `, [id]);
    
    if (package.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }
    
    // Get recent subscribers
    const recentSubscribers = await db.query(`
      SELECT 
        c.id,
        c.full_name,
        c.email,
        c.phone,
        c.status,
        c.created_at
      FROM customers c
      WHERE c.package_id = ?
      ORDER BY c.created_at DESC
      LIMIT 10
    `, [id]);
    
    res.json({
      ...package[0],
      recent_subscribers: recentSubscribers
    });
  } catch (error) {
    console.error('Error fetching package:', error);
    res.status(500).json({ error: 'Failed to fetch package' });
  }
});

// Create new package
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      download_speed,
      upload_speed,
      data_limit,
      time_limit,
      device_limit = 1,
      type = 'hotspot',
      is_trial = false,
      is_active = true,
      burst_speed,
      burst_threshold,
      burst_time,
      priority = 8,
      pool_name,
      queue_type = 'simple',
      parent_queue,
      max_limit
    } = req.body;
    
    // Validate required fields
    if (!name || !price || !download_speed) {
      return res.status(400).json({ error: 'Name, price, and download speed are required' });
    }
    
    // Validate package type
    const validTypes = ['hotspot', 'pppoe', 'data_plan', 'static_ip'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: 'Invalid package type' });
    }
    
    const result = await db.query(`
      INSERT INTO packages (
        name, description, price, download_speed, upload_speed,
        data_limit, time_limit, device_limit, type, is_trial, is_active,
        burst_speed, burst_threshold, burst_time, priority, pool_name,
        queue_type, parent_queue, max_limit, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      name, description, price, download_speed, upload_speed || download_speed,
      data_limit, time_limit, device_limit, type, is_trial, is_active,
      burst_speed, burst_threshold, burst_time, priority, pool_name,
      queue_type, parent_queue, max_limit, req.user.id
    ]);
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_package', 'package', ?, ?, ?, NOW())
    `, [
      req.user.id,
      result.insertId,
      JSON.stringify({ name, type, price, download_speed }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: 'Package created successfully', 
      id: result.insertId
    });
  } catch (error) {
    console.error('Error creating package:', error);
    res.status(500).json({ error: 'Failed to create package' });
  }
});

// Update package
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_at;
    delete updates.created_by;
    delete updates.subscriber_count;
    delete updates.monthly_revenue;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if package exists
    const existingPackage = await db.query('SELECT * FROM packages WHERE id = ?', [id]);
    if (existingPackage.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }
    
    // Validate package type if provided
    if (updates.type) {
      const validTypes = ['hotspot', 'pppoe', 'data_plan', 'static_ip'];
      if (!validTypes.includes(updates.type)) {
        return res.status(400).json({ error: 'Invalid package type' });
      }
    }
    
    // Add updated timestamp and user
    updates.updated_at = new Date();
    updates.updated_by = req.user.id;
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE packages SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_package', 'package', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Package updated successfully' });
  } catch (error) {
    console.error('Error updating package:', error);
    res.status(500).json({ error: 'Failed to update package' });
  }
});

// Delete package
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if package exists
    const existingPackage = await db.query('SELECT name FROM packages WHERE id = ?', [id]);
    if (existingPackage.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }
    
    // Check if package has active subscribers
    const activeSubscribers = await db.query(
      'SELECT COUNT(*) as count FROM customers WHERE package_id = ? AND status = "active"',
      [id]
    );
    
    if (activeSubscribers[0].count > 0) {
      return res.status(400).json({ 
        error: `Cannot delete package with ${activeSubscribers[0].count} active subscribers. Please reassign or deactivate subscribers first.` 
      });
    }
    
    // Delete package
    await db.query('DELETE FROM packages WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_package', 'package', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ name: existingPackage[0].name }),
      req.ip
    ]);
    
    res.json({ message: 'Package deleted successfully' });
  } catch (error) {
    console.error('Error deleting package:', error);
    res.status(500).json({ error: 'Failed to delete package' });
  }
});

// Bulk delete packages
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { package_ids } = req.body;
    
    if (!Array.isArray(package_ids) || package_ids.length === 0) {
      return res.status(400).json({ error: 'Package IDs array is required' });
    }
    
    // Get package details for logging
    const packages = await db.query(
      `SELECT id, name FROM packages WHERE id IN (${package_ids.map(() => '?').join(',')})`,
      package_ids
    );
    
    if (packages.length === 0) {
      return res.status(404).json({ error: 'No packages found' });
    }
    
    // Check for active subscribers
    const activeSubscribers = await db.query(
      `SELECT package_id, COUNT(*) as count 
       FROM customers 
       WHERE package_id IN (${package_ids.map(() => '?').join(',')}) AND status = 'active'
       GROUP BY package_id`,
      package_ids
    );
    
    if (activeSubscribers.length > 0) {
      const packagesWithSubscribers = activeSubscribers.map(sub => 
        `Package ID ${sub.package_id}: ${sub.count} subscribers`
      ).join(', ');
      
      return res.status(400).json({ 
        error: `Cannot delete packages with active subscribers: ${packagesWithSubscribers}` 
      });
    }
    
    // Delete packages
    await db.query(
      `DELETE FROM packages WHERE id IN (${package_ids.map(() => '?').join(',')})`,
      package_ids
    );
    
    // Log bulk deletion
    for (const package of packages) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_delete_package', 'package', ?, ?, ?, NOW())
      `, [
        req.user.id,
        package.id,
        JSON.stringify({ name: package.name }),
        req.ip
      ]);
    }
    
    res.json({ 
      message: `${packages.length} packages deleted successfully`,
      deleted_count: packages.length
    });
  } catch (error) {
    console.error('Error bulk deleting packages:', error);
    res.status(500).json({ error: 'Failed to delete packages' });
  }
});

// Export packages
router.post('/export', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { package_ids, format = 'csv' } = req.body;
    
    let packages;
    if (package_ids && package_ids.length > 0) {
      // Export specific packages
      packages = await db.query(`
        SELECT 
          p.*,
          COUNT(c.id) as subscriber_count,
          SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue
        FROM packages p
        LEFT JOIN customers c ON p.id = c.package_id
        WHERE p.id IN (${package_ids.map(() => '?').join(',')})
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `, package_ids);
    } else {
      // Export all packages
      packages = await db.query(`
        SELECT 
          p.*,
          COUNT(c.id) as subscriber_count,
          SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue
        FROM packages p
        LEFT JOIN customers c ON p.id = c.package_id
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `);
    }
    
    if (format === 'json') {
      res.json(packages);
    } else {
      // CSV format
      const csv = packages.map(pkg => 
        Object.values(pkg).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );
      
      const headers = Object.keys(packages[0] || {}).join(',');
      const csvContent = [headers, ...csv].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=packages_export.csv');
      res.send(csvContent);
    }
  } catch (error) {
    console.error('Error exporting packages:', error);
    res.status(500).json({ error: 'Failed to export packages' });
  }
});

// Get package templates
router.get('/templates/list', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const templates = [
      {
        id: 'basic_home',
        name: 'Basic Home',
        description: 'Perfect for light browsing and social media',
        price: 1500,
        download_speed: 10,
        upload_speed: 5,
        type: 'hotspot',
        data_limit: null,
        time_limit: null,
        device_limit: 3
      },
      {
        id: 'standard_home',
        name: 'Standard Home',
        description: 'Great for streaming and video calls',
        price: 2500,
        download_speed: 25,
        upload_speed: 10,
        type: 'hotspot',
        data_limit: null,
        time_limit: null,
        device_limit: 5
      },
      {
        id: 'premium_home',
        name: 'Premium Home',
        description: 'High-speed for gaming and 4K streaming',
        price: 4000,
        download_speed: 50,
        upload_speed: 25,
        type: 'hotspot',
        data_limit: null,
        time_limit: null,
        device_limit: 10
      },
      {
        id: 'business_basic',
        name: 'Business Basic',
        description: 'Reliable connectivity for small offices',
        price: 5000,
        download_speed: 30,
        upload_speed: 30,
        type: 'pppoe',
        data_limit: null,
        time_limit: null,
        device_limit: null
      },
      {
        id: 'data_1gb',
        name: '1GB Data Bundle',
        description: 'Perfect for mobile users',
        price: 100,
        download_speed: 10,
        upload_speed: 5,
        type: 'data_plan',
        data_limit: 1024,
        time_limit: 2592000, // 30 days
        device_limit: 1
      },
      {
        id: 'trial_3days',
        name: '3-Day Free Trial',
        description: 'Try our service risk-free',
        price: 0,
        download_speed: 5,
        upload_speed: 2,
        type: 'hotspot',
        data_limit: 5120, // 5GB
        time_limit: 259200, // 3 days
        device_limit: 1,
        is_trial: true
      }
    ];
    
    res.json(templates);
  } catch (error) {
    console.error('Error fetching package templates:', error);
    res.status(500).json({ error: 'Failed to fetch package templates' });
  }
});

// Create package from template
router.post('/templates/:templateId', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { templateId } = req.params;
    const customizations = req.body;
    
    // Get template (this would normally come from a database)
    const templatesResponse = await fetch(`${req.protocol}://${req.get('host')}/api/packages/templates/list`);
    const templates = await templatesResponse.json();
    const template = templates.find(t => t.id === templateId);
    
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    // Merge template with customizations
    const packageData = {
      ...template,
      ...customizations,
      name: customizations.name || template.name,
      description: customizations.description || template.description
    };
    
    // Remove template-specific fields
    delete packageData.id;
    
    // Create the package
    const result = await db.query(`
      INSERT INTO packages (
        name, description, price, download_speed, upload_speed,
        data_limit, time_limit, device_limit, type, is_trial, is_active,
        priority, queue_type, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      packageData.name,
      packageData.description,
      packageData.price,
      packageData.download_speed,
      packageData.upload_speed || packageData.download_speed,
      packageData.data_limit,
      packageData.time_limit,
      packageData.device_limit,
      packageData.type,
      packageData.is_trial || false,
      packageData.is_active !== false,
      packageData.priority || 8,
      packageData.queue_type || 'simple',
      req.user.id
    ]);
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_package_from_template', 'package', ?, ?, ?, NOW())
    `, [
      req.user.id,
      result.insertId,
      JSON.stringify({ template_id: templateId, name: packageData.name }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: 'Package created from template successfully', 
      id: result.insertId
    });
  } catch (error) {
    console.error('Error creating package from template:', error);
    res.status(500).json({ error: 'Failed to create package from template' });
  }
});

module.exports = router;
