const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// All routes require authentication and admin role
router.use(authenticateToken);
router.use(requireRole(['admin', 'super_admin']));

// Get all leads with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const { 
      search,
      status,
      source,
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        l.*,
        COUNT(*) OVER() as total_count
      FROM leads l
      WHERE 1=1
    `;
    
    const params = [];
    
    // Search functionality
    if (search) {
      query += ` AND (
        l.name LIKE ? OR 
        l.email LIKE ? OR
        l.phone LIKE ? OR
        l.company LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Filter by status
    if (status && status !== 'all') {
      query += ' AND l.status = ?';
      params.push(status);
    }
    
    // Filter by source
    if (source && source !== 'all') {
      query += ' AND l.source = ?';
      params.push(source);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'name', 'status'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY l.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const leads = await db.query(query, params);
    
    const total = leads.length > 0 ? leads[0].total_count : 0;
    
    res.json({
      data: leads.map(lead => {
        const { total_count, ...leadData } = lead;
        return leadData;
      }),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ error: 'Failed to fetch leads' });
  }
});

// Get single lead by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const lead = await db.query('SELECT * FROM leads WHERE id = ?', [id]);
    
    if (lead.length === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    res.json(lead[0]);
  } catch (error) {
    console.error('Error fetching lead:', error);
    res.status(500).json({ error: 'Failed to fetch lead' });
  }
});

// Create new lead
router.post('/', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().notEmpty().withMessage('Phone cannot be empty')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const {
      name,
      email,
      phone,
      company,
      source = 'manual',
      status = 'new',
      notes,
      interest_level = 'medium'
    } = req.body;
    
    const result = await db.query(`
      INSERT INTO leads (
        name, email, phone, company, source, status, notes, 
        interest_level, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `, [name, email, phone, company, source, status, notes, interest_level]);
    
    const leadId = result.insertId;
    
    // Log the lead creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_lead', 'lead', ?, ?, ?, NOW())
    `, [
      req.user.id,
      leadId,
      JSON.stringify({ name, email, phone, company }),
      req.ip
    ]);
    
    const createdLead = await db.query('SELECT * FROM leads WHERE id = ?', [leadId]);
    
    res.status(201).json({ 
      message: 'Lead created successfully', 
      lead: createdLead[0]
    });
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(500).json({ error: 'Failed to create lead' });
  }
});

// Update lead
router.put('/:id', [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { id } = req.params;
    const updates = req.body;
    
    delete updates.id;
    delete updates.created_at;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    
    const existingLead = await db.query('SELECT * FROM leads WHERE id = ?', [id]);
    if (existingLead.length === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    updates.updated_at = new Date();
    
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE leads SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_lead', 'lead', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Lead updated successfully' });
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(500).json({ error: 'Failed to update lead' });
  }
});

// Delete lead
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const existingLead = await db.query('SELECT name, email FROM leads WHERE id = ?', [id]);
    if (existingLead.length === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    const leadData = existingLead[0];
    
    await db.query('DELETE FROM leads WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_lead', 'lead', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ name: leadData.name, email: leadData.email }),
      req.ip
    ]);
    
    res.json({ message: 'Lead deleted successfully' });
  } catch (error) {
    console.error('Error deleting lead:', error);
    res.status(500).json({ error: 'Failed to delete lead' });
  }
});

// Bulk delete leads
router.post('/bulk-delete', [
  body('lead_ids').isArray().withMessage('Lead IDs must be an array')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { lead_ids } = req.body;
    
    if (!lead_ids || lead_ids.length === 0) {
      return res.status(400).json({ error: 'Lead IDs array is required' });
    }
    
    const leadDetails = await db.query(
      `SELECT id, name, email FROM leads WHERE id IN (${lead_ids.map(() => '?').join(',')})`,
      lead_ids
    );
    
    await db.query(
      `DELETE FROM leads WHERE id IN (${lead_ids.map(() => '?').join(',')})`,
      lead_ids
    );
    
    // Log bulk deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_delete_leads', 'lead', ?, ?, ?, NOW())
    `, [
      req.user.id,
      null,
      JSON.stringify({ lead_ids, deleted_leads: leadDetails }),
      req.ip
    ]);
    
    res.json({
      message: `Successfully deleted ${leadDetails.length} leads`,
      deleted_count: leadDetails.length
    });
  } catch (error) {
    console.error('Error performing bulk delete:', error);
    res.status(500).json({ error: 'Failed to perform bulk delete' });
  }
});

// Get lead statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_leads,
        COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
        COUNT(CASE WHEN status = 'contacted' THEN 1 END) as contacted_leads,
        COUNT(CASE WHEN status = 'qualified' THEN 1 END) as qualified_leads,
        COUNT(CASE WHEN status = 'converted' THEN 1 END) as converted_leads,
        COUNT(CASE WHEN status = 'lost' THEN 1 END) as lost_leads,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as leads_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as leads_this_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as leads_this_month
      FROM leads
    `);
    
    const sourceStats = await db.query(`
      SELECT 
        source,
        COUNT(*) as count
      FROM leads
      WHERE source IS NOT NULL
      GROUP BY source
      ORDER BY count DESC
    `);
    
    res.json({
      ...stats[0],
      source_breakdown: sourceStats
    });
  } catch (error) {
    console.error('Error fetching lead stats:', error);
    res.status(500).json({ error: 'Failed to fetch lead statistics' });
  }
});

module.exports = router;
