const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');
const nodemailer = require('nodemailer');

// Configure email transporter (you'll need to configure this with your SMTP settings)
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.SMTP_HOST || 'localhost',
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

// Get all emails with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      status,
      user_id,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        e.id,
        e.user_id,
        e.customer_id,
        e.template_id,
        e.to_email,
        e.from_email,
        e.subject,
        e.body,
        e.html_body,
        e.status,
        e.sent_at,
        e.delivered_at,
        e.opened_at,
        e.clicked_at,
        e.bounced_at,
        e.error_message,
        e.priority,
        e.retry_count,
        e.created_at,
        e.updated_at,
        u.name as user_name,
        u.email as user_email,
        c.full_name as customer_name,
        c.email as customer_email,
        t.name as template_name
      FROM emails e
      LEFT JOIN admin_users u ON e.user_id = u.id
      LEFT JOIN customers c ON e.customer_id = c.id
      LEFT JOIN email_templates t ON e.template_id = t.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by status
    if (status) {
      query += ' AND e.status = ?';
      params.push(status);
    }
    
    // Filter by user
    if (user_id) {
      query += ' AND e.user_id = ?';
      params.push(user_id);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        e.to_email LIKE ? OR 
        e.subject LIKE ? OR
        e.body LIKE ? OR
        u.name LIKE ? OR
        c.full_name LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'sent_at', 'subject', 'status'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY e.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const emails = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT e.id) as total
      FROM emails e
      LEFT JOIN admin_users u ON e.user_id = u.id
      LEFT JOIN customers c ON e.customer_id = c.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (status) {
      countQuery += ' AND e.status = ?';
      countParams.push(status);
    }
    if (user_id) {
      countQuery += ' AND e.user_id = ?';
      countParams.push(user_id);
    }
    if (search) {
      countQuery += ` AND (
        e.to_email LIKE ? OR 
        e.subject LIKE ? OR
        e.body LIKE ? OR
        u.name LIKE ? OR
        c.full_name LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: emails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

// Get single email by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const email = await db.query(`
      SELECT 
        e.*,
        u.name as user_name,
        u.email as user_email,
        c.full_name as customer_name,
        c.email as customer_email,
        t.name as template_name
      FROM emails e
      LEFT JOIN admin_users u ON e.user_id = u.id
      LEFT JOIN customers c ON e.customer_id = c.id
      LEFT JOIN email_templates t ON e.template_id = t.id
      WHERE e.id = ?
    `, [id]);
    
    if (email.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }
    
    res.json(email[0]);
  } catch (error) {
    console.error('Error fetching email:', error);
    res.status(500).json({ error: 'Failed to fetch email' });
  }
});

// Send new email
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      to_email,
      subject,
      body,
      html_body,
      customer_id,
      template_id,
      priority = 'normal'
    } = req.body;
    
    // Validate required fields
    if (!to_email || !subject || !body) {
      return res.status(400).json({ error: 'To email, subject, and body are required' });
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to_email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    const from_email = process.env.FROM_EMAIL || 'noreply@athilink.com';
    
    // Create email log entry
    const result = await db.query(`
      INSERT INTO emails (
        user_id, customer_id, template_id, to_email, from_email, 
        subject, body, html_body, status, priority, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      req.user.id,
      customer_id,
      template_id,
      to_email,
      from_email,
      subject,
      body,
      html_body,
      'pending',
      priority
    ]);
    
    const emailId = result.insertId;
    
    // Send email
    try {
      const transporter = createTransporter();
      
      const mailOptions = {
        from: from_email,
        to: to_email,
        subject: subject,
        text: body,
        html: html_body || body
      };
      
      const info = await transporter.sendMail(mailOptions);
      
      // Update email status to sent
      await db.query(`
        UPDATE emails 
        SET status = ?, sent_at = NOW(), message_id = ?, updated_at = NOW()
        WHERE id = ?
      `, ['sent', info.messageId, emailId]);
      
      // Log the email sending
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'send_email', 'email', ?, ?, ?, NOW())
      `, [
        req.user.id,
        emailId,
        JSON.stringify({ 
          to: to_email, 
          subject: subject,
          message_id: info.messageId
        }),
        req.ip
      ]);
      
    } catch (emailError) {
      console.error('Email sending failed:', emailError);
      
      // Update as failed
      await db.query(`
        UPDATE emails 
        SET status = ?, error_message = ?, updated_at = NOW()
        WHERE id = ?
      `, ['failed', emailError.message, emailId]);
    }
    
    // Get the created email with related data
    const createdEmail = await db.query(`
      SELECT 
        e.*,
        u.name as user_name,
        c.full_name as customer_name
      FROM emails e
      LEFT JOIN admin_users u ON e.user_id = u.id
      LEFT JOIN customers c ON e.customer_id = c.id
      WHERE e.id = ?
    `, [emailId]);
    
    res.status(201).json({ 
      message: 'Email sent successfully', 
      email: createdEmail[0]
    });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

// Update email (mainly for status updates)
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.created_at;
    delete updates.user_id;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if email exists
    const existingEmail = await db.query('SELECT * FROM emails WHERE id = ?', [id]);
    if (existingEmail.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }
    
    // Add updated timestamp
    updates.updated_at = new Date();
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE emails SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_email', 'email', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Email updated successfully' });
  } catch (error) {
    console.error('Error updating email:', error);
    res.status(500).json({ error: 'Failed to update email' });
  }
});

// Delete email
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if email exists
    const existingEmail = await db.query('SELECT to_email, subject FROM emails WHERE id = ?', [id]);
    if (existingEmail.length === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }
    
    const emailData = existingEmail[0];
    
    // Delete email
    await db.query('DELETE FROM emails WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_email', 'email', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ to_email: emailData.to_email, subject: emailData.subject }),
      req.ip
    ]);
    
    res.json({ message: 'Email deleted successfully' });
  } catch (error) {
    console.error('Error deleting email:', error);
    res.status(500).json({ error: 'Failed to delete email' });
  }
});

// Bulk delete emails
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { email_ids } = req.body;
    
    if (!email_ids || !Array.isArray(email_ids) || email_ids.length === 0) {
      return res.status(400).json({ error: 'Email IDs array is required' });
    }
    
    // Get email details for logging
    const emails = await db.query(`
      SELECT id, to_email, subject FROM emails 
      WHERE id IN (${email_ids.map(() => '?').join(',')})
    `, email_ids);
    
    // Delete emails
    const result = await db.query(`
      DELETE FROM emails WHERE id IN (${email_ids.map(() => '?').join(',')})
    `, email_ids);
    
    // Log bulk deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_delete_emails', 'email', ?, ?, ?, NOW())
    `, [
      req.user.id,
      null,
      JSON.stringify({ 
        deleted_count: result.affectedRows,
        email_ids: email_ids,
        emails: emails.map(e => ({ id: e.id, to: e.to_email, subject: e.subject }))
      }),
      req.ip
    ]);
    
    res.json({ 
      message: `Successfully deleted ${result.affectedRows} emails`,
      deleted_count: result.affectedRows
    });
  } catch (error) {
    console.error('Error bulk deleting emails:', error);
    res.status(500).json({ error: 'Failed to delete emails' });
  }
});

// Bulk resend failed emails
router.post('/bulk-resend', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { email_ids } = req.body;
    
    if (!email_ids || !Array.isArray(email_ids) || email_ids.length === 0) {
      return res.status(400).json({ error: 'Email IDs array is required' });
    }
    
    // Get failed emails
    const emails = await db.query(`
      SELECT * FROM emails 
      WHERE id IN (${email_ids.map(() => '?').join(',')}) 
      AND status IN ('failed', 'bounced')
    `, email_ids);
    
    if (emails.length === 0) {
      return res.status(400).json({ error: 'No failed emails found to resend' });
    }
    
    const transporter = createTransporter();
    const results = [];
    
    for (const email of emails) {
      try {
        // Check retry limit
        if (email.retry_count >= 3) {
          results.push({
            id: email.id,
            status: 'skipped',
            reason: 'Maximum retry attempts reached'
          });
          continue;
        }
        
        const mailOptions = {
          from: email.from_email,
          to: email.to_email,
          subject: email.subject,
          text: email.body,
          html: email.html_body || email.body
        };
        
        const info = await transporter.sendMail(mailOptions);
        
        // Update email status
        await db.query(`
          UPDATE emails 
          SET status = ?, sent_at = NOW(), message_id = ?, 
              retry_count = retry_count + 1, error_message = NULL, updated_at = NOW()
          WHERE id = ?
        `, ['sent', info.messageId, email.id]);
        
        results.push({
          id: email.id,
          status: 'resent',
          message_id: info.messageId
        });
        
      } catch (error) {
        // Update retry count and error message
        await db.query(`
          UPDATE emails 
          SET retry_count = retry_count + 1, error_message = ?, updated_at = NOW()
          WHERE id = ?
        `, [error.message, email.id]);
        
        results.push({
          id: email.id,
          status: 'failed',
          error: error.message
        });
      }
    }
    
    // Log bulk resend
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_resend_emails', 'email', ?, ?, ?, NOW())
    `, [
      req.user.id,
      null,
      JSON.stringify({ 
        attempted_count: emails.length,
        results: results
      }),
      req.ip
    ]);
    
    const successCount = results.filter(r => r.status === 'resent').length;
    const failedCount = results.filter(r => r.status === 'failed').length;
    const skippedCount = results.filter(r => r.status === 'skipped').length;
    
    res.json({
      message: `Resend completed: ${successCount} sent, ${failedCount} failed, ${skippedCount} skipped`,
      total_attempted: emails.length,
      successful: successCount,
      failed: failedCount,
      skipped: skippedCount,
      results: results
    });
  } catch (error) {
    console.error('Error bulk resending emails:', error);
    res.status(500).json({ error: 'Failed to resend emails' });
  }
});

// Get email statistics
router.get('/stats/overview', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_emails,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_emails,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered_emails,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_emails,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_emails,
        COUNT(CASE WHEN status = 'bounced' THEN 1 END) as bounced_emails,
        COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) as opened_emails,
        COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) as clicked_emails,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as emails_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as emails_this_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as emails_this_month,
        ROUND(
          (COUNT(CASE WHEN status = 'delivered' THEN 1 END) / NULLIF(COUNT(*), 0)) * 100, 2
        ) as delivery_rate,
        ROUND(
          (COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN status = 'delivered' THEN 1 END), 0)) * 100, 2
        ) as open_rate,
        ROUND(
          (COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END), 0)) * 100, 2
        ) as click_rate
      FROM emails
    `);
    
    // Get daily email stats for the last 7 days
    const dailyStats = await db.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as total_sent,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
        COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) as opened
      FROM emails
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `);
    
    // Get top email types/templates
    const topTemplates = await db.query(`
      SELECT 
        t.name as template_name,
        COUNT(e.id) as email_count,
        ROUND(
          (COUNT(CASE WHEN e.status = 'delivered' THEN 1 END) / NULLIF(COUNT(e.id), 0)) * 100, 2
        ) as delivery_rate
      FROM emails e
      LEFT JOIN email_templates t ON e.template_id = t.id
      WHERE e.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY e.template_id, t.name
      ORDER BY email_count DESC
      LIMIT 5
    `);
    
    res.json({
      ...stats[0],
      daily_stats: dailyStats,
      top_templates: topTemplates
    });
  } catch (error) {
    console.error('Error fetching email stats:', error);
    res.status(500).json({ error: 'Failed to fetch email statistics' });
  }
});

// Track email opens (pixel tracking)
router.get('/track/open/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Update email open tracking
    await db.query(`
      UPDATE emails 
      SET opened_at = COALESCE(opened_at, NOW()), updated_at = NOW()
      WHERE id = ?
    `, [id]);
    
    // Return 1x1 transparent pixel
    const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.set('Content-Type', 'image/gif');
    res.set('Content-Length', pixel.length);
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(pixel);
  } catch (error) {
    console.error('Error tracking email open:', error);
    // Still return pixel even if tracking fails
    const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.set('Content-Type', 'image/gif');
    res.send(pixel);
  }
});

// Track email clicks
router.get('/track/click/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { url } = req.query;
    
    // Update email click tracking
    await db.query(`
      UPDATE emails 
      SET clicked_at = COALESCE(clicked_at, NOW()), updated_at = NOW()
      WHERE id = ?
    `, [id]);
    
    // Redirect to the original URL
    if (url) {
      res.redirect(decodeURIComponent(url));
    } else {
      res.status(400).json({ error: 'URL parameter is required' });
    }
  } catch (error) {
    console.error('Error tracking email click:', error);
    res.status(500).json({ error: 'Failed to track click' });
  }
});

module.exports = router;
