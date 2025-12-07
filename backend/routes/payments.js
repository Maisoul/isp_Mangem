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

// Get all payments with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      checked, 
      customer_id,
      payment_method,
      status,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        p.id,
        p.customer_id,
        p.customer_name,
        p.phone,
        p.receipt_number,
        p.amount,
        p.payment_method,
        p.status,
        p.checked,
        p.created_at,
        p.updated_at,
        p.notes,
        c.full_name as user_name,
        c.phone as customer_phone
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by checked status
    if (checked !== undefined) {
      query += ' AND p.checked = ?';
      params.push(checked === 'true' ? 1 : 0);
    }
    
    // Filter by customer
    if (customer_id) {
      query += ' AND p.customer_id = ?';
      params.push(customer_id);
    }
    
    // Filter by payment method
    if (payment_method) {
      query += ' AND p.payment_method = ?';
      params.push(payment_method);
    }
    
    // Filter by status
    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        p.customer_name LIKE ? OR 
        p.receipt_number LIKE ? OR
        p.phone LIKE ? OR
        c.full_name LIKE ? OR
        c.phone LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'amount', 'customer_name', 'checked'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY p.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const payments = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT p.id) as total
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (checked !== undefined) {
      countQuery += ' AND p.checked = ?';
      countParams.push(checked === 'true' ? 1 : 0);
    }
    if (customer_id) {
      countQuery += ' AND p.customer_id = ?';
      countParams.push(customer_id);
    }
    if (payment_method) {
      countQuery += ' AND p.payment_method = ?';
      countParams.push(payment_method);
    }
    if (status) {
      countQuery += ' AND p.status = ?';
      countParams.push(status);
    }
    if (search) {
      countQuery += ` AND (
        p.customer_name LIKE ? OR 
        p.receipt_number LIKE ? OR
        p.phone LIKE ? OR
        c.full_name LIKE ? OR
        c.phone LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: payments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// Get payment statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_payments,
        COUNT(CASE WHEN checked = 1 THEN 1 END) as checked_payments,
        COUNT(CASE WHEN checked = 0 THEN 1 END) as unchecked_payments,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_payments,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_payments,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payments,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_amount,
        AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as average_amount,
        MIN(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as min_amount,
        MAX(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as max_amount,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() AND status = 'completed' THEN 1 END) as payments_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status = 'completed' THEN 1 END) as payments_this_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND status = 'completed' THEN 1 END) as payments_this_month,
        SUM(CASE WHEN DATE(created_at) = CURDATE() AND status = 'completed' THEN amount ELSE 0 END) as daily_earnings,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status = 'completed' THEN amount ELSE 0 END) as weekly_earnings,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND status = 'completed' THEN amount ELSE 0 END) as monthly_earnings
      FROM payments
    `);
    
    // Get payment method breakdown
    const methodStats = await db.query(`
      SELECT 
        payment_method,
        COUNT(*) as count,
        SUM(amount) as total_amount
      FROM payments 
      WHERE status = 'completed'
      GROUP BY payment_method
    `);
    
    res.json({
      ...stats[0],
      payment_methods: methodStats
    });
  } catch (error) {
    console.error('Error fetching payment stats:', error);
    res.status(500).json({ error: 'Failed to fetch payment statistics' });
  }
});

// Get single payment by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const payment = await db.query(`
      SELECT 
        p.*,
        c.full_name as customer_name,
        c.email as customer_email,
        c.phone as customer_phone
      FROM payments p
      LEFT JOIN customers c ON p.customer_id = c.id
      WHERE p.id = ?
    `, [id]);
    
    if (payment.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    res.json(payment[0]);
  } catch (error) {
    console.error('Error fetching payment:', error);
    res.status(500).json({ error: 'Failed to fetch payment' });
  }
});

// Create new payment
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      customer_id,
      amount,
      payment_method = 'cash',
      receipt_number,
      phone,
      notes,
      status = 'completed',
      checked = false
    } = req.body;
    
    // Validate required fields
    if (!customer_id || !amount) {
      return res.status(400).json({ error: 'Customer ID and amount are required' });
    }
    
    // Get customer details
    const customer = await db.query('SELECT full_name, phone FROM customers WHERE id = ?', [customer_id]);
    if (customer.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    const result = await db.query(`
      INSERT INTO payments (
        customer_id, customer_name, amount, payment_method, receipt_number,
        phone, notes, status, checked, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      customer_id,
      customer[0].full_name,
      amount,
      payment_method,
      receipt_number,
      phone || customer[0].phone,
      notes,
      status,
      checked,
      req.user.id
    ]);
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_payment', 'payment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      result.insertId,
      JSON.stringify({ customer_id, amount, payment_method }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: 'Payment created successfully', 
      id: result.insertId
    });
  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(500).json({ error: 'Failed to create payment' });
  }
});

// Update payment
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_at;
    delete updates.created_by;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if payment exists
    const existingPayment = await db.query('SELECT * FROM payments WHERE id = ?', [id]);
    if (existingPayment.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Add updated timestamp and user
    updates.updated_at = new Date();
    updates.updated_by = req.user.id;
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE payments SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_payment', 'payment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Payment updated successfully' });
  } catch (error) {
    console.error('Error updating payment:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

// Delete payment
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if payment exists
    const existingPayment = await db.query('SELECT customer_name, amount FROM payments WHERE id = ?', [id]);
    if (existingPayment.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Delete payment
    await db.query('DELETE FROM payments WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_payment', 'payment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ customer_name: existingPayment[0].customer_name, amount: existingPayment[0].amount }),
      req.ip
    ]);
    
    res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    console.error('Error deleting payment:', error);
    res.status(500).json({ error: 'Failed to delete payment' });
  }
});

// Bulk delete payments
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { payment_ids } = req.body;
    
    if (!Array.isArray(payment_ids) || payment_ids.length === 0) {
      return res.status(400).json({ error: 'Payment IDs array is required' });
    }
    
    // Get payment details for logging
    const payments = await db.query(
      `SELECT id, customer_name, amount FROM payments WHERE id IN (${payment_ids.map(() => '?').join(',')})`,
      payment_ids
    );
    
    if (payments.length === 0) {
      return res.status(404).json({ error: 'No payments found' });
    }
    
    // Delete payments
    await db.query(
      `DELETE FROM payments WHERE id IN (${payment_ids.map(() => '?').join(',')})`,
      payment_ids
    );
    
    // Log bulk deletion
    for (const payment of payments) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_delete_payment', 'payment', ?, ?, ?, NOW())
      `, [
        req.user.id,
        payment.id,
        JSON.stringify({ customer_name: payment.customer_name, amount: payment.amount }),
        req.ip
      ]);
    }
    
    res.json({ 
      message: `${payments.length} payments deleted successfully`,
      deleted_count: payments.length
    });
  } catch (error) {
    console.error('Error bulk deleting payments:', error);
    res.status(500).json({ error: 'Failed to delete payments' });
  }
});

// Export payments
router.post('/export', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { payment_ids, format = 'csv' } = req.body;
    
    let payments;
    if (payment_ids && payment_ids.length > 0) {
      // Export specific payments
      payments = await db.query(`
        SELECT 
          p.*,
          c.full_name as customer_name,
          c.email as customer_email,
          c.phone as customer_phone
        FROM payments p
        LEFT JOIN customers c ON p.customer_id = c.id
        WHERE p.id IN (${payment_ids.map(() => '?').join(',')})
        ORDER BY p.created_at DESC
      `, payment_ids);
    } else {
      // Export all payments
      payments = await db.query(`
        SELECT 
          p.*,
          c.full_name as customer_name,
          c.email as customer_email,
          c.phone as customer_phone
        FROM payments p
        LEFT JOIN customers c ON p.customer_id = c.id
        ORDER BY p.created_at DESC
      `);
    }
    
    if (format === 'json') {
      res.json(payments);
    } else {
      // CSV format
      const csv = payments.map(payment => 
        Object.values(payment).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );
      
      const headers = Object.keys(payments[0] || {}).join(',');
      const csvContent = [headers, ...csv].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=payments_export.csv');
      res.send(csvContent);
    }
  } catch (error) {
    console.error('Error exporting payments:', error);
    res.status(500).json({ error: 'Failed to export payments' });
  }
});

// Update payment checked status
router.patch('/:id/check', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { checked } = req.body;
    
    if (typeof checked !== 'boolean') {
      return res.status(400).json({ error: 'Checked status must be a boolean' });
    }
    
    // Check if payment exists
    const existingPayment = await db.query('SELECT * FROM payments WHERE id = ?', [id]);
    if (existingPayment.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Update checked status
    await db.query('UPDATE payments SET checked = ?, updated_at = NOW(), updated_by = ? WHERE id = ?', [
      checked,
      req.user.id,
      id
    ]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_payment_check_status', 'payment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ checked }),
      req.ip
    ]);
    
    res.json({ message: 'Payment check status updated successfully' });
  } catch (error) {
    console.error('Error updating payment check status:', error);
    res.status(500).json({ error: 'Failed to update payment check status' });
  }
});

module.exports = router;
