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

// Get all tickets with filtering and pagination
router.get('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { 
      status, 
      priority,
      customer_id,
      assigned_to,
      search, 
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        t.id,
        t.ticket_number,
        t.subject,
        t.description,
        t.status,
        t.priority,
        t.category,
        t.customer_id,
        t.assigned_to,
        t.created_at,
        t.updated_at,
        t.resolved_at,
        t.closed_at,
        c.full_name as customer_name,
        c.email as customer_email,
        c.phone as customer_phone,
        a.username as assigned_user
      FROM tickets t
      LEFT JOIN customers c ON t.customer_id = c.id
      LEFT JOIN admin_users a ON t.assigned_to = a.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by status (can be comma-separated)
    if (status) {
      const statusList = status.split(',').map(s => s.trim());
      const statusPlaceholders = statusList.map(() => '?').join(',');
      query += ` AND t.status IN (${statusPlaceholders})`;
      params.push(...statusList);
    }
    
    // Filter by priority
    if (priority) {
      query += ' AND t.priority = ?';
      params.push(priority);
    }
    
    // Filter by customer
    if (customer_id) {
      query += ' AND t.customer_id = ?';
      params.push(customer_id);
    }
    
    // Filter by assigned user
    if (assigned_to) {
      query += ' AND t.assigned_to = ?';
      params.push(assigned_to);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        t.subject LIKE ? OR 
        t.description LIKE ? OR 
        t.ticket_number LIKE ? OR
        c.full_name LIKE ? OR
        c.email LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'status', 'priority', 'subject'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY t.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const tickets = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM tickets t
      LEFT JOIN customers c ON t.customer_id = c.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (status) {
      const statusList = status.split(',').map(s => s.trim());
      const statusPlaceholders = statusList.map(() => '?').join(',');
      countQuery += ` AND t.status IN (${statusPlaceholders})`;
      countParams.push(...statusList);
    }
    if (priority) {
      countQuery += ' AND t.priority = ?';
      countParams.push(priority);
    }
    if (customer_id) {
      countQuery += ' AND t.customer_id = ?';
      countParams.push(customer_id);
    }
    if (assigned_to) {
      countQuery += ' AND t.assigned_to = ?';
      countParams.push(assigned_to);
    }
    if (search) {
      countQuery += ` AND (
        t.subject LIKE ? OR 
        t.description LIKE ? OR 
        t.ticket_number LIKE ? OR
        c.full_name LIKE ? OR
        c.email LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: tickets,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching tickets:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

// Get ticket statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_tickets,
        COUNT(CASE WHEN status IN ('open', 'in_progress', 'waiting_customer') THEN 1 END) as open_tickets,
        COUNT(CASE WHEN status IN ('resolved', 'closed') THEN 1 END) as closed_tickets,
        COUNT(CASE WHEN status = 'open' THEN 1 END) as new_tickets,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_tickets,
        COUNT(CASE WHEN status = 'waiting_customer' THEN 1 END) as waiting_customer_tickets,
        COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_tickets,
        COUNT(CASE WHEN priority = 'critical' THEN 1 END) as critical_tickets,
        COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_tickets,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 END) as tickets_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as tickets_this_week,
        AVG(CASE WHEN resolved_at IS NOT NULL THEN TIMESTAMPDIFF(HOUR, created_at, resolved_at) END) as avg_resolution_time_hours
      FROM tickets
    `);
    
    res.json(stats[0]);
  } catch (error) {
    console.error('Error fetching ticket stats:', error);
    res.status(500).json({ error: 'Failed to fetch ticket statistics' });
  }
});

// Get single ticket by ID
router.get('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const ticket = await db.query(`
      SELECT 
        t.*,
        c.full_name as customer_name,
        c.email as customer_email,
        c.phone as customer_phone,
        a.username as assigned_user
      FROM tickets t
      LEFT JOIN customers c ON t.customer_id = c.id
      LEFT JOIN admin_users a ON t.assigned_to = a.id
      WHERE t.id = ?
    `, [id]);
    
    if (ticket.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    // Get ticket comments/replies
    const comments = await db.query(`
      SELECT 
        tc.*,
        u.username as author_name
      FROM ticket_comments tc
      LEFT JOIN admin_users u ON tc.author_id = u.id
      WHERE tc.ticket_id = ?
      ORDER BY tc.created_at ASC
    `, [id]);
    
    res.json({
      ...ticket[0],
      comments
    });
  } catch (error) {
    console.error('Error fetching ticket:', error);
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
});

// Create new ticket
router.post('/', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const {
      subject,
      description,
      priority = 'medium',
      category = 'general',
      customer_id,
      assigned_to,
      status = 'open'
    } = req.body;
    
    // Validate required fields
    if (!subject || !description || !customer_id) {
      return res.status(400).json({ error: 'Subject, description, and customer are required' });
    }
    
    // Generate ticket number
    const ticketNumber = `TKT-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
    
    const result = await db.query(`
      INSERT INTO tickets (
        ticket_number, subject, description, priority, category,
        customer_id, assigned_to, status, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      ticketNumber, subject, description, priority, category,
      customer_id, assigned_to, status, req.user.id
    ]);
    
    // Log the creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_ticket', 'ticket', ?, ?, ?, NOW())
    `, [
      req.user.id,
      result.insertId,
      JSON.stringify({ ticket_number: ticketNumber, subject, priority, customer_id }),
      req.ip
    ]);
    
    res.status(201).json({ 
      message: 'Ticket created successfully', 
      id: result.insertId,
      ticket_number: ticketNumber
    });
  } catch (error) {
    console.error('Error creating ticket:', error);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

// Update ticket
router.put('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updates.id;
    delete updates.ticket_number;
    delete updates.created_at;
    delete updates.created_by;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    // Check if ticket exists
    const existingTicket = await db.query('SELECT * FROM tickets WHERE id = ?', [id]);
    if (existingTicket.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    // Add updated timestamp and user
    updates.updated_at = new Date();
    updates.updated_by = req.user.id;
    
    // Set resolved/closed timestamps based on status
    if (updates.status === 'resolved' && existingTicket[0].status !== 'resolved') {
      updates.resolved_at = new Date();
    }
    if (updates.status === 'closed' && existingTicket[0].status !== 'closed') {
      updates.closed_at = new Date();
    }
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE tickets SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_ticket', 'ticket', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Ticket updated successfully' });
  } catch (error) {
    console.error('Error updating ticket:', error);
    res.status(500).json({ error: 'Failed to update ticket' });
  }
});

// Delete ticket
router.delete('/:id', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if ticket exists
    const existingTicket = await db.query('SELECT ticket_number, subject FROM tickets WHERE id = ?', [id]);
    if (existingTicket.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    // Delete ticket comments first (foreign key constraint)
    await db.query('DELETE FROM ticket_comments WHERE ticket_id = ?', [id]);
    
    // Delete ticket
    await db.query('DELETE FROM tickets WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_ticket', 'ticket', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ ticket_number: existingTicket[0].ticket_number, subject: existingTicket[0].subject }),
      req.ip
    ]);
    
    res.json({ message: 'Ticket deleted successfully' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
});

// Bulk delete tickets
router.post('/bulk-delete', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { ticket_ids } = req.body;
    
    if (!Array.isArray(ticket_ids) || ticket_ids.length === 0) {
      return res.status(400).json({ error: 'Ticket IDs array is required' });
    }
    
    // Get ticket details for logging
    const tickets = await db.query(
      `SELECT id, ticket_number, subject FROM tickets WHERE id IN (${ticket_ids.map(() => '?').join(',')})`,
      ticket_ids
    );
    
    if (tickets.length === 0) {
      return res.status(404).json({ error: 'No tickets found' });
    }
    
    // Delete ticket comments first
    await db.query(
      `DELETE FROM ticket_comments WHERE ticket_id IN (${ticket_ids.map(() => '?').join(',')})`,
      ticket_ids
    );
    
    // Delete tickets
    await db.query(
      `DELETE FROM tickets WHERE id IN (${ticket_ids.map(() => '?').join(',')})`,
      ticket_ids
    );
    
    // Log bulk deletion
    for (const ticket of tickets) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_delete_ticket', 'ticket', ?, ?, ?, NOW())
      `, [
        req.user.id,
        ticket.id,
        JSON.stringify({ ticket_number: ticket.ticket_number, subject: ticket.subject }),
        req.ip
      ]);
    }
    
    res.json({ 
      message: `${tickets.length} tickets deleted successfully`,
      deleted_count: tickets.length
    });
  } catch (error) {
    console.error('Error bulk deleting tickets:', error);
    res.status(500).json({ error: 'Failed to delete tickets' });
  }
});

// Export tickets
router.post('/export', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { ticket_ids, format = 'csv' } = req.body;
    
    let tickets;
    if (ticket_ids && ticket_ids.length > 0) {
      // Export specific tickets
      tickets = await db.query(`
        SELECT 
          t.*,
          c.full_name as customer_name,
          c.email as customer_email,
          a.username as assigned_user
        FROM tickets t
        LEFT JOIN customers c ON t.customer_id = c.id
        LEFT JOIN admin_users a ON t.assigned_to = a.id
        WHERE t.id IN (${ticket_ids.map(() => '?').join(',')})
        ORDER BY t.created_at DESC
      `, ticket_ids);
    } else {
      // Export all tickets
      tickets = await db.query(`
        SELECT 
          t.*,
          c.full_name as customer_name,
          c.email as customer_email,
          a.username as assigned_user
        FROM tickets t
        LEFT JOIN customers c ON t.customer_id = c.id
        LEFT JOIN admin_users a ON t.assigned_to = a.id
        ORDER BY t.created_at DESC
      `);
    }
    
    if (format === 'json') {
      res.json(tickets);
    } else {
      // CSV format
      const csv = tickets.map(ticket => 
        Object.values(ticket).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );
      
      const headers = Object.keys(tickets[0] || {}).join(',');
      const csvContent = [headers, ...csv].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=tickets_export.csv');
      res.send(csvContent);
    }
  } catch (error) {
    console.error('Error exporting tickets:', error);
    res.status(500).json({ error: 'Failed to export tickets' });
  }
});

// Add comment to ticket
router.post('/:id/comments', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { content, is_internal = false } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: 'Comment content is required' });
    }
    
    // Check if ticket exists
    const ticket = await db.query('SELECT id FROM tickets WHERE id = ?', [id]);
    if (ticket.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    const result = await db.query(`
      INSERT INTO ticket_comments (ticket_id, content, author_id, is_internal, created_at)
      VALUES (?, ?, ?, ?, NOW())
    `, [id, content, req.user.id, is_internal]);
    
    // Update ticket's updated_at timestamp
    await db.query('UPDATE tickets SET updated_at = NOW() WHERE id = ?', [id]);
    
    res.status(201).json({ 
      message: 'Comment added successfully',
      id: result.insertId
    });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// Get ticket comments
router.get('/:id/comments', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const comments = await db.query(`
      SELECT 
        tc.*,
        u.username as author_name
      FROM ticket_comments tc
      LEFT JOIN admin_users u ON tc.author_id = u.id
      WHERE tc.ticket_id = ?
      ORDER BY tc.created_at ASC
    `, [id]);
    
    res.json(comments);
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

module.exports = router;
