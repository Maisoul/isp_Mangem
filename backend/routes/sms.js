const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const { getDatabase } = require('../config/database');

// Get all SMS messages with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      delivered,
      status,
      phone,
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        s.*,
        u.full_name as user_name,
        c.full_name as customer_name
      FROM sms_logs s
      LEFT JOIN admin_users u ON s.user_id = u.id
      LEFT JOIN customers c ON s.customer_id = c.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by delivery status
    if (delivered !== undefined) {
      query += ' AND s.delivered = ?';
      params.push(delivered === 'true' ? 1 : 0);
    }
    
    // Filter by status
    if (status) {
      query += ' AND s.delivery_status = ?';
      params.push(status);
    }
    
    // Filter by phone number
    if (phone) {
      query += ' AND s.phone_number LIKE ?';
      params.push(`%${phone}%`);
    }
    
    // Add sorting
    const validSortFields = ['created_at', 'phone_number', 'delivered', 'delivery_status'];
    const sortField = validSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY s.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);
    
    const db = getDatabase();
    
    db.all(query, params, (err, smsMessages) => {
      if (err) {
        console.error('Error fetching SMS messages:', err);
        return res.status(500).json({ error: 'Failed to fetch SMS messages' });
      }
      
      // Get total count for pagination
      let countQuery = `SELECT COUNT(*) as total FROM sms_logs s WHERE 1=1`;
      const countParams = [];
      
      if (delivered !== undefined) {
        countQuery += ' AND s.delivered = ?';
        countParams.push(delivered === 'true' ? 1 : 0);
      }
      
      if (status) {
        countQuery += ' AND s.delivery_status = ?';
        countParams.push(status);
      }
      
      if (phone) {
        countQuery += ' AND s.phone_number LIKE ?';
        countParams.push(`%${phone}%`);
      }
      
      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          console.error('Error getting count:', err);
          return res.status(500).json({ error: 'Failed to get count' });
        }
        
        const total = countResult.total;
        
        res.json({
          sms_messages: smsMessages || [],
          pagination: {
            current_page: parseInt(page),
            per_page: parseInt(limit),
            total: total,
            total_pages: Math.ceil(total / limit)
          }
        });
      });
    });
  } catch (error) {
    console.error('Error fetching SMS messages:', error);
    res.status(500).json({ error: 'Failed to fetch SMS messages' });
  }
});

// Get SMS statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const db = getDatabase();
    
    db.get(`
      SELECT 
        COUNT(*) as total_messages,
        COUNT(CASE WHEN delivered = 1 THEN 1 END) as delivered_messages,
        COUNT(CASE WHEN delivered = 0 THEN 1 END) as failed_messages,
        COUNT(CASE WHEN DATE(created_at) = DATE('now') THEN 1 END) as today_messages,
        COUNT(CASE WHEN created_at >= DATE('now', '-7 days') THEN 1 END) as week_messages,
        COUNT(CASE WHEN created_at >= DATE('now', '-30 days') THEN 1 END) as month_messages,
        SUM(cost) as total_cost,
        AVG(cost) as average_cost
      FROM sms_logs
    `, (err, stats) => {
      if (err) {
        console.error('Error fetching SMS statistics:', err);
        return res.status(500).json({ error: 'Failed to fetch SMS statistics' });
      }
      
      db.all(`
        SELECT 
          delivery_status,
          COUNT(*) as count
        FROM sms_logs 
        WHERE delivery_status IS NOT NULL
        GROUP BY delivery_status
      `, (err, deliveryStats) => {
        if (err) {
          console.error('Error fetching delivery stats:', err);
          return res.status(500).json({ error: 'Failed to fetch delivery statistics' });
        }
        
        res.json({
          overview: stats,
          delivery_breakdown: deliveryStats || []
        });
      });
    });
  } catch (error) {
    console.error('Error fetching SMS statistics:', error);
    res.status(500).json({ error: 'Failed to fetch SMS statistics' });
  }
});

// Send SMS message
router.post('/send', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { phone_number, message, customer_id } = req.body;
    
    // Validate required fields
    if (!phone_number || !message) {
      return res.status(400).json({ error: 'Phone number and message are required' });
    }
    
    // Validate phone number format (basic validation)
    const phoneRegex = /^[\+]?[0-9\s\-\(\)]{10,15}$/;
    if (!phoneRegex.test(phone_number)) {
      return res.status(400).json({ error: 'Invalid phone number format' });
    }
    
    // Format phone number (remove spaces, dashes, parentheses)
    const formattedPhone = phone_number.replace(/[\s\-\(\)]/g, '');
    
    // Validate message length
    if (message.length > 1600) {
      return res.status(400).json({ error: 'Message too long. Maximum 1600 characters allowed.' });
    }
    
    // Calculate estimated cost
    const messageSegments = Math.ceil(message.length / 160);
    const estimatedCost = messageSegments * 0.05;
    
    const db = getDatabase();
    
    // Insert SMS log entry
    db.run(`
      INSERT INTO sms_logs (
        phone_number, message, user_id, customer_id, 
        cost, delivered, delivery_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `, [
      formattedPhone,
      message,
      req.user.id,
      customer_id,
      estimatedCost,
      0,
      'pending'
    ], function(err) {
      if (err) {
        console.error('Error inserting SMS:', err);
        return res.status(500).json({ error: 'Failed to send SMS' });
      }
      
      const smsId = this.lastID;
      
      // Simulate SMS sending
      const deliverySuccess = Math.random() > 0.1; // 90% success rate
      
      // Update delivery status
      db.run(`
        UPDATE sms_logs 
        SET delivered = ?, delivery_status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        deliverySuccess ? 1 : 0,
        deliverySuccess ? 'delivered' : 'failed',
        smsId
      ], (err) => {
        if (err) {
          console.error('Error updating SMS status:', err);
        }
        
        res.status(201).json({ 
          message: 'SMS sent successfully',
          sms: {
            id: smsId,
            phone_number: formattedPhone,
            message: message,
            delivered: deliverySuccess,
            delivery_status: deliverySuccess ? 'delivered' : 'failed',
            cost: estimatedCost
          }
        });
      });
    });
  } catch (error) {
    console.error('Error sending SMS:', error);
    res.status(500).json({ error: 'Failed to send SMS' });
  }
});

// Bulk send SMS
router.post('/bulk-send', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { recipients, message, template_id } = req.body;
    
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ error: 'Recipients array is required' });
    }
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    const results = [];
    const db = getDatabase();
    
    for (const recipient of recipients) {
      const { phone_number, customer_id } = recipient;
      
      if (!phone_number) {
        results.push({ phone_number, status: 'failed', error: 'Phone number required' });
        continue;
      }
      
      const formattedPhone = phone_number.replace(/[\s\-\(\)]/g, '');
      const messageSegments = Math.ceil(message.length / 160);
      const estimatedCost = messageSegments * 0.05;
      
      try {
        await new Promise((resolve, reject) => {
          db.run(`
            INSERT INTO sms_logs (
              phone_number, message, user_id, customer_id, template_id,
              cost, delivered, delivery_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          `, [
            formattedPhone,
            message,
            req.user.id,
            customer_id,
            template_id,
            estimatedCost,
            1, // Assume success for bulk
            'delivered'
          ], function(err) {
            if (err) reject(err);
            else resolve(this.lastID);
          });
        });
        
        results.push({ phone_number: formattedPhone, status: 'sent' });
      } catch (error) {
        results.push({ phone_number: formattedPhone, status: 'failed', error: error.message });
      }
    }
    
    res.json({
      message: 'Bulk SMS sending completed',
      results: results,
      summary: {
        total: recipients.length,
        sent: results.filter(r => r.status === 'sent').length,
        failed: results.filter(r => r.status === 'failed').length
      }
    });
  } catch (error) {
    console.error('Error sending bulk SMS:', error);
    res.status(500).json({ error: 'Failed to send bulk SMS' });
  }
});

module.exports = router;
