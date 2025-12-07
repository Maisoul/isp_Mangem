const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');
const crypto = require('crypto');

// Get all vouchers with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      is_used, 
      package_id,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        v.id,
        v.code,
        v.package_id,
        v.is_used,
        v.used_by,
        v.used_at,
        v.created_at,
        v.updated_at,
        v.expires_at,
        v.notes,
        p.name as package_name,
        p.price as package_price,
        u.full_name as used_by_name,
        u.phone as used_by_phone
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      LEFT JOIN customers u ON v.used_by = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by usage status
    if (is_used !== undefined) {
      query += ' AND v.is_used = ?';
      params.push(is_used === 'true' ? 1 : 0);
    }
    
    // Filter by package
    if (package_id) {
      query += ' AND v.package_id = ?';
      params.push(package_id);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        v.code LIKE ? OR 
        p.name LIKE ? OR
        u.full_name LIKE ? OR
        u.phone LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'code', 'is_used', 'used_at'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY v.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const vouchers = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT v.id) as total
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      LEFT JOIN customers u ON v.used_by = u.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (is_used !== undefined) {
      countQuery += ' AND v.is_used = ?';
      countParams.push(is_used === 'true' ? 1 : 0);
    }
    if (package_id) {
      countQuery += ' AND v.package_id = ?';
      countParams.push(package_id);
    }
    if (search) {
      countQuery += ` AND (
        v.code LIKE ? OR 
        p.name LIKE ? OR
        u.full_name LIKE ? OR
        u.phone LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: vouchers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching vouchers:', error);
    res.status(500).json({ error: 'Failed to fetch vouchers' });
  }
});

// Get single voucher by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const voucher = await db.query(`
      SELECT 
        v.*,
        p.name as package_name,
        p.price as package_price,
        p.description as package_description,
        u.full_name as used_by_name,
        u.phone as used_by_phone,
        u.email as used_by_email
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      LEFT JOIN customers u ON v.used_by = u.id
      WHERE v.id = ?
    `, [id]);
    
    if (voucher.length === 0) {
      return res.status(404).json({ error: 'Voucher not found' });
    }
    
    res.json(voucher[0]);
  } catch (error) {
    console.error('Error fetching voucher:', error);
    res.status(500).json({ error: 'Failed to fetch voucher' });
  }
});

// Generate voucher code
function generateVoucherCode(length = 12) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Create new voucher(s)
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      package_id,
      quantity = 1,
      expires_at,
      notes,
      custom_code
    } = req.body;
    
    // Validate required fields
    if (!package_id) {
      return res.status(400).json({ error: 'Package ID is required' });
    }
    
    // Validate package exists
    const packageExists = await db.query('SELECT id, name FROM packages WHERE id = ?', [package_id]);
    if (packageExists.length === 0) {
      return res.status(404).json({ error: 'Package not found' });
    }
    
    const createdVouchers = [];
    
    // Generate vouchers
    for (let i = 0; i < quantity; i++) {
      let voucherCode;
      let isUnique = false;
      let attempts = 0;
      
      // Generate unique voucher code
      while (!isUnique && attempts < 10) {
        voucherCode = custom_code && quantity === 1 ? custom_code : generateVoucherCode();
        
        // Check if code already exists
        const existing = await db.query('SELECT id FROM vouchers WHERE code = ?', [voucherCode]);
        if (existing.length === 0) {
          isUnique = true;
        }
        attempts++;
      }
      
      if (!isUnique) {
        return res.status(400).json({ error: 'Failed to generate unique voucher code' });
      }
      
      // Create voucher
      const result = await db.query(`
        INSERT INTO vouchers (
          code, package_id, is_used, expires_at, notes, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, NOW())
      `, [
        voucherCode,
        package_id,
        false,
        expires_at,
        notes,
        req.user.id
      ]);
      
      createdVouchers.push({
        id: result.insertId,
        code: voucherCode,
        package_id,
        package_name: packageExists[0].name
      });
    }
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_vouchers', 'voucher', ?, ?, ?, NOW())
    `, [
      req.user.id,
      createdVouchers[0].id,
      JSON.stringify({ 
        quantity, 
        package_id, 
        package_name: packageExists[0].name,
        voucher_codes: createdVouchers.map(v => v.code)
      }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: `${quantity} voucher(s) created successfully`, 
      vouchers: createdVouchers
    });
  } catch (error) {
    console.error('Error creating vouchers:', error);
    res.status(500).json({ error: 'Failed to create vouchers' });
  }
});

// Redeem voucher
router.post('/redeem', authenticateToken, async (req, res) => {
  try {
    const { code, customer_id } = req.body;
    
    if (!code || !customer_id) {
      return res.status(400).json({ error: 'Voucher code and customer ID are required' });
    }
    
    // Get voucher details
    const voucher = await db.query(`
      SELECT v.*, p.name as package_name, p.price as package_price
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      WHERE v.code = ?
    `, [code]);
    
    if (voucher.length === 0) {
      return res.status(404).json({ error: 'Invalid voucher code' });
    }
    
    const voucherData = voucher[0];
    
    // Check if already used
    if (voucherData.is_used) {
      return res.status(400).json({ error: 'Voucher has already been used' });
    }
    
    // Check if expired
    if (voucherData.expires_at && new Date(voucherData.expires_at) < new Date()) {
      return res.status(400).json({ error: 'Voucher has expired' });
    }
    
    // Validate customer exists
    const customer = await db.query('SELECT id, full_name FROM customers WHERE id = ?', [customer_id]);
    if (customer.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Mark voucher as used
    await db.query(`
      UPDATE vouchers 
      SET is_used = ?, used_by = ?, used_at = NOW(), updated_at = NOW()
      WHERE id = ?
    `, [true, customer_id, voucherData.id]);
    
    // Log the redemption
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'redeem_voucher', 'voucher', ?, ?, ?, NOW())
    `, [
      req.user.id,
      voucherData.id,
      JSON.stringify({ 
        code,
        customer_id,
        customer_name: customer[0].full_name,
        package_name: voucherData.package_name
      }),
      req.ip
    ]);
    
    res.json({ 
      message: 'Voucher redeemed successfully',
      voucher: {
        code: voucherData.code,
        package_name: voucherData.package_name,
        customer_name: customer[0].full_name
      }
    });
  } catch (error) {
    console.error('Error redeeming voucher:', error);
    res.status(500).json({ error: 'Failed to redeem voucher' });
  }
});

// Update voucher
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_at;
    delete updates.created_by;
    delete updates.is_used;
    delete updates.used_by;
    delete updates.used_at;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if voucher exists
    const existingVoucher = await db.query('SELECT * FROM vouchers WHERE id = ?', [id]);
    if (existingVoucher.length === 0) {
      return res.status(404).json({ error: 'Voucher not found' });
    }
    
    // Add updated timestamp and user
    updates.updated_at = new Date();
    updates.updated_by = req.user.id;
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE vouchers SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_voucher', 'voucher', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Voucher updated successfully' });
  } catch (error) {
    console.error('Error updating voucher:', error);
    res.status(500).json({ error: 'Failed to update voucher' });
  }
});

// Delete voucher
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if voucher exists
    const existingVoucher = await db.query('SELECT code, package_id FROM vouchers WHERE id = ?', [id]);
    if (existingVoucher.length === 0) {
      return res.status(404).json({ error: 'Voucher not found' });
    }
    
    // Check if voucher is used
    const voucherData = existingVoucher[0];
    if (voucherData.is_used) {
      return res.status(400).json({ error: 'Cannot delete used voucher' });
    }
    
    // Delete voucher
    await db.query('DELETE FROM vouchers WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_voucher', 'voucher', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ code: voucherData.code, package_id: voucherData.package_id }),
      req.ip
    ]);
    
    res.json({ message: 'Voucher deleted successfully' });
  } catch (error) {
    console.error('Error deleting voucher:', error);
    res.status(500).json({ error: 'Failed to delete voucher' });
  }
});

// Bulk delete vouchers
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { voucher_ids } = req.body;
    
    if (!Array.isArray(voucher_ids) || voucher_ids.length === 0) {
      return res.status(400).json({ error: 'Voucher IDs array is required' });
    }
    
    // Get voucher details for logging and validation
    const vouchers = await db.query(
      `SELECT id, code, package_id, is_used FROM vouchers WHERE id IN (${voucher_ids.map(() => '?').join(',')})`,
      voucher_ids
    );
    
    if (vouchers.length === 0) {
      return res.status(404).json({ error: 'No vouchers found' });
    }
    
    // Check if any vouchers are used
    const usedVouchers = vouchers.filter(v => v.is_used);
    if (usedVouchers.length > 0) {
      return res.status(400).json({ 
        error: `Cannot delete used vouchers: ${usedVouchers.map(v => v.code).join(', ')}` 
      });
    }
    
    // Delete vouchers
    await db.query(
      `DELETE FROM vouchers WHERE id IN (${voucher_ids.map(() => '?').join(',')})`,
      voucher_ids
    );
    
    // Log bulk deletion
    for (const voucher of vouchers) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_delete_voucher', 'voucher', ?, ?, ?, NOW())
      `, [
        req.user.id,
        voucher.id,
        JSON.stringify({ code: voucher.code, package_id: voucher.package_id }),
        req.ip
      ]);
    }
    
    res.json({ 
      message: `${vouchers.length} vouchers deleted successfully`,
      deleted_count: vouchers.length
    });
  } catch (error) {
    console.error('Error bulk deleting vouchers:', error);
    res.status(500).json({ error: 'Failed to delete vouchers' });
  }
});

// Export vouchers
router.post('/export', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { voucher_ids, format = 'csv' } = req.body;
    
    let vouchers;
    if (voucher_ids && voucher_ids.length > 0) {
      // Export specific vouchers
      vouchers = await db.query(`
        SELECT 
          v.*,
          p.name as package_name,
          p.price as package_price,
          u.full_name as used_by_name,
          u.phone as used_by_phone
        FROM vouchers v
        LEFT JOIN packages p ON v.package_id = p.id
        LEFT JOIN customers u ON v.used_by = u.id
        WHERE v.id IN (${voucher_ids.map(() => '?').join(',')})
        ORDER BY v.created_at DESC
      `, voucher_ids);
    } else {
      // Export all vouchers
      vouchers = await db.query(`
        SELECT 
          v.*,
          p.name as package_name,
          p.price as package_price,
          u.full_name as used_by_name,
          u.phone as used_by_phone
        FROM vouchers v
        LEFT JOIN packages p ON v.package_id = p.id
        LEFT JOIN customers u ON v.used_by = u.id
        ORDER BY v.created_at DESC
      `);
    }
    
    if (format === 'json') {
      res.json(vouchers);
    } else {
      // CSV format
      const csv = vouchers.map(voucher => 
        Object.values(voucher).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );
      
      const headers = Object.keys(vouchers[0] || {}).join(',');
      const csvContent = [headers, ...csv].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=vouchers_export.csv');
      res.send(csvContent);
    }
  } catch (error) {
    console.error('Error exporting vouchers:', error);
    res.status(500).json({ error: 'Failed to export vouchers' });
  }
});

// Print vouchers
router.post('/print', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { voucher_ids } = req.body;
    
    if (!Array.isArray(voucher_ids) || voucher_ids.length === 0) {
      return res.status(400).json({ error: 'Voucher IDs array is required' });
    }
    
    // Get voucher details for printing
    const vouchers = await db.query(`
      SELECT 
        v.code,
        v.expires_at,
        p.name as package_name,
        p.description as package_description,
        p.price as package_price
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      WHERE v.id IN (${voucher_ids.map(() => '?').join(',')})
      ORDER BY v.created_at DESC
    `, voucher_ids);
    
    if (vouchers.length === 0) {
      return res.status(404).json({ error: 'No vouchers found' });
    }
    
    // Generate print-friendly format
    const printData = {
      vouchers: vouchers.map(voucher => ({
        code: voucher.code,
        package_name: voucher.package_name,
        package_description: voucher.package_description,
        package_price: voucher.package_price,
        expires_at: voucher.expires_at,
        print_date: new Date().toISOString()
      })),
      total_count: vouchers.length,
      generated_at: new Date().toISOString()
    };
    
    res.json(printData);
  } catch (error) {
    console.error('Error preparing vouchers for print:', error);
    res.status(500).json({ error: 'Failed to prepare vouchers for print' });
  }
});

// Get voucher statistics
router.get('/stats/overview', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_vouchers,
        COUNT(CASE WHEN is_used = 0 THEN 1 END) as unused_vouchers,
        COUNT(CASE WHEN is_used = 1 THEN 1 END) as used_vouchers,
        COUNT(CASE WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 1 END) as expired_vouchers,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as vouchers_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as vouchers_this_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as vouchers_this_month
      FROM vouchers
    `);
    
    // Get package breakdown
    const packageStats = await db.query(`
      SELECT 
        p.name as package_name,
        COUNT(v.id) as voucher_count,
        COUNT(CASE WHEN v.is_used = 1 THEN 1 END) as used_count,
        COUNT(CASE WHEN v.is_used = 0 THEN 1 END) as unused_count
      FROM vouchers v
      LEFT JOIN packages p ON v.package_id = p.id
      GROUP BY v.package_id, p.name
      ORDER BY voucher_count DESC
    `);
    
    res.json({
      ...stats[0],
      package_breakdown: packageStats
    });
  } catch (error) {
    console.error('Error fetching voucher stats:', error);
    res.status(500).json({ error: 'Failed to fetch voucher statistics' });
  }
});

module.exports = router;
