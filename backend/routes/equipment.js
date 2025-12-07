const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// All routes require authentication and admin role
router.use(authenticateToken);
router.use(requireRole(['admin', 'super_admin']));

// Get all equipment with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const { 
      search,
      category,
      status,
      type,
      user_id,
      page = 1,
      limit = 20,
      sort_by = 'created_at',
      sort_order = 'desc'
    } = req.query;
    
    let query = `
      SELECT 
        e.id,
        e.name,
        e.equipment_name,
        e.type,
        e.category,
        e.model,
        e.serial_number,
        e.status,
        e.condition_status,
        e.location,
        e.price,
        e.equipment_price,
        e.purchase_cost,
        e.paid_amount,
        e.amount_paid,
        e.purchase_date,
        e.warranty_expires,
        e.notes,
        e.description,
        e.user_id,
        e.assigned_to,
        e.created_at,
        e.updated_at,
        u.name as user_name,
        u.full_name as assigned_user_name
      FROM equipment e
      LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Search functionality
    if (search) {
      query += ` AND (
        e.name LIKE ? OR 
        e.equipment_name LIKE ? OR
        e.model LIKE ? OR
        e.serial_number LIKE ? OR
        e.location LIKE ? OR
        e.description LIKE ? OR
        u.name LIKE ? OR
        u.full_name LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    // Filter by category
    if (category && category !== 'all') {
      query += ' AND e.category = ?';
      params.push(category);
    }
    
    // Filter by status
    if (status && status !== 'all') {
      query += ' AND e.status = ?';
      params.push(status);
    }
    
    // Filter by type
    if (type && type !== 'all') {
      query += ' AND e.type = ?';
      params.push(type);
    }
    
    // Filter by user
    if (user_id) {
      query += ' AND (e.user_id = ? OR e.assigned_to = ?)';
      params.push(user_id, user_id);
    }
    
    // Add sorting
    const allowedSortFields = ['created_at', 'updated_at', 'name', 'equipment_name', 'price', 'purchase_date'];
    const sortField = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const sortDirection = sort_order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY e.${sortField} ${sortDirection}`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const equipment = await db.query(query, params);
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT e.id) as total
      FROM equipment e
      LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
      WHERE 1=1
    `;
    
    // Apply same filters for count
    const countParams = [];
    if (search) {
      countQuery += ` AND (
        e.name LIKE ? OR 
        e.equipment_name LIKE ? OR
        e.model LIKE ? OR
        e.serial_number LIKE ? OR
        e.location LIKE ? OR
        e.description LIKE ? OR
        u.name LIKE ? OR
        u.full_name LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (category && category !== 'all') {
      countQuery += ' AND e.category = ?';
      countParams.push(category);
    }
    if (status && status !== 'all') {
      countQuery += ' AND e.status = ?';
      countParams.push(status);
    }
    if (type && type !== 'all') {
      countQuery += ' AND e.type = ?';
      countParams.push(type);
    }
    if (user_id) {
      countQuery += ' AND (e.user_id = ? OR e.assigned_to = ?)';
      countParams.push(user_id, user_id);
    }
    
    const [{ total }] = await db.query(countQuery, countParams);
    
    res.json({
      data: equipment,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching equipment:', error);
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

// Get single equipment by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const equipment = await db.query(`
      SELECT 
        e.*,
        u.name as user_name,
        u.full_name as assigned_user_name,
        u.email as user_email,
        u.phone as user_phone
      FROM equipment e
      LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
      WHERE e.id = ?
    `, [id]);
    
    if (equipment.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    res.json(equipment[0]);
  } catch (error) {
    console.error('Error fetching equipment:', error);
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

// Create new equipment
router.post('/', [
  body('name').optional().notEmpty().withMessage('Equipment name cannot be empty'),
  body('equipment_name').optional().notEmpty().withMessage('Equipment name cannot be empty'),
  body('type').notEmpty().withMessage('Equipment type is required'),
  body('price').optional().isNumeric().withMessage('Price must be a number'),
  body('equipment_price').optional().isNumeric().withMessage('Equipment price must be a number'),
  body('purchase_cost').optional().isNumeric().withMessage('Purchase cost must be a number')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const {
      name,
      equipment_name,
      type,
      category,
      model,
      serial_number,
      status = 'available',
      condition_status = 'good',
      location,
      price,
      equipment_price,
      purchase_cost,
      paid_amount = 0,
      amount_paid = 0,
      purchase_date,
      warranty_expires,
      notes,
      description,
      user_id,
      assigned_to
    } = req.body;
    
    // Create equipment record
    const result = await db.query(`
      INSERT INTO equipment (
        name, equipment_name, type, category, model, serial_number,
        status, condition_status, location, price, equipment_price, 
        purchase_cost, paid_amount, amount_paid, purchase_date, 
        warranty_expires, notes, description, user_id, assigned_to,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `, [
      name || equipment_name,
      equipment_name || name,
      type,
      category,
      model,
      serial_number,
      status,
      condition_status,
      location,
      price || equipment_price || purchase_cost,
      equipment_price || price || purchase_cost,
      purchase_cost || price || equipment_price,
      paid_amount || amount_paid,
      amount_paid || paid_amount,
      purchase_date,
      warranty_expires,
      notes || description,
      description || notes,
      user_id || assigned_to,
      assigned_to || user_id
    ]);
    
    const equipmentId = result.insertId;
    
    // Log the equipment creation
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'create_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      equipmentId,
      JSON.stringify({ 
        name: name || equipment_name,
        type,
        category,
        price: price || equipment_price || purchase_cost
      }),
      req.ip
    ]);
    
    // Get the created equipment
    const createdEquipment = await db.query(`
      SELECT e.*, u.name as user_name, u.full_name as assigned_user_name
      FROM equipment e
      LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
      WHERE e.id = ?
    `, [equipmentId]);
    
    res.status(201).json({ 
      message: 'Equipment created successfully', 
      equipment: createdEquipment[0]
    });
  } catch (error) {
    console.error('Error creating equipment:', error);
    res.status(500).json({ error: 'Failed to create equipment' });
  }
});

// Update equipment
router.put('/:id', [
  body('name').optional().notEmpty().withMessage('Equipment name cannot be empty'),
  body('equipment_name').optional().notEmpty().withMessage('Equipment name cannot be empty'),
  body('type').optional().notEmpty().withMessage('Equipment type cannot be empty'),
  body('price').optional().isNumeric().withMessage('Price must be a number'),
  body('equipment_price').optional().isNumeric().withMessage('Equipment price must be a number'),
  body('purchase_cost').optional().isNumeric().withMessage('Purchase cost must be a number')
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
    
    // Check if equipment exists
    const existingEquipment = await db.query('SELECT * FROM equipment WHERE id = ?', [id]);
    if (existingEquipment.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Add updated timestamp
    updates.updated_at = new Date();
    
    // Build update query
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    
    await db.query(`UPDATE equipment SET ${setClause} WHERE id = ?`, [...values, id]);
    
    // Log the update
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'update_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ updated_fields: fields, changes: updates }),
      req.ip
    ]);
    
    res.json({ message: 'Equipment updated successfully' });
  } catch (error) {
    console.error('Error updating equipment:', error);
    res.status(500).json({ error: 'Failed to update equipment' });
  }
});

// Delete equipment
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if equipment exists
    const existingEquipment = await db.query('SELECT name, equipment_name, type FROM equipment WHERE id = ?', [id]);
    if (existingEquipment.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    const equipmentData = existingEquipment[0];
    
    // Delete equipment
    await db.query('DELETE FROM equipment WHERE id = ?', [id]);
    
    // Log the deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'delete_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ 
        name: equipmentData.name || equipmentData.equipment_name,
        type: equipmentData.type
      }),
      req.ip
    ]);
    
    res.json({ message: 'Equipment deleted successfully' });
  } catch (error) {
    console.error('Error deleting equipment:', error);
    res.status(500).json({ error: 'Failed to delete equipment' });
  }
});

// Bulk delete equipment
router.post('/bulk-delete', [
  body('equipment_ids').isArray().withMessage('Equipment IDs must be an array')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { equipment_ids } = req.body;
    
    if (!equipment_ids || equipment_ids.length === 0) {
      return res.status(400).json({ error: 'Equipment IDs array is required' });
    }
    
    // Get equipment details before deletion
    const equipmentDetails = await db.query(
      `SELECT id, name, equipment_name, type FROM equipment WHERE id IN (${equipment_ids.map(() => '?').join(',')})`,
      equipment_ids
    );
    
    // Delete equipment
    await db.query(
      `DELETE FROM equipment WHERE id IN (${equipment_ids.map(() => '?').join(',')})`,
      equipment_ids
    );
    
    // Log bulk deletion
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'bulk_delete_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      null,
      JSON.stringify({ 
        equipment_ids,
        deleted_equipment: equipmentDetails
      }),
      req.ip
    ]);
    
    res.json({
      message: `Successfully deleted ${equipmentDetails.length} equipment items`,
      deleted_count: equipmentDetails.length
    });
  } catch (error) {
    console.error('Error performing bulk delete:', error);
    res.status(500).json({ error: 'Failed to perform bulk delete' });
  }
});

// Assign equipment to user
router.post('/:id/assign', [
  body('user_id').notEmpty().withMessage('User ID is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { id } = req.params;
    const { user_id, notes } = req.body;
    
    // Check if equipment exists
    const equipment = await db.query('SELECT * FROM equipment WHERE id = ?', [id]);
    if (equipment.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    // Check if user exists
    const user = await db.query('SELECT id, name, full_name FROM customers WHERE id = ?', [user_id]);
    if (user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Update equipment assignment
    await db.query(`
      UPDATE equipment 
      SET user_id = ?, assigned_to = ?, status = 'assigned', updated_at = NOW()
      WHERE id = ?
    `, [user_id, user_id, id]);
    
    // Log the assignment
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'assign_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ 
        assigned_to_user_id: user_id,
        assigned_to_user_name: user[0].name || user[0].full_name,
        notes
      }),
      req.ip
    ]);
    
    res.json({ message: 'Equipment assigned successfully' });
  } catch (error) {
    console.error('Error assigning equipment:', error);
    res.status(500).json({ error: 'Failed to assign equipment' });
  }
});

// Unassign equipment from user
router.post('/:id/unassign', async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    
    // Check if equipment exists
    const equipment = await db.query('SELECT * FROM equipment WHERE id = ?', [id]);
    if (equipment.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    
    const equipmentData = equipment[0];
    
    // Update equipment to unassign
    await db.query(`
      UPDATE equipment 
      SET user_id = NULL, assigned_to = NULL, status = 'available', updated_at = NOW()
      WHERE id = ?
    `, [id]);
    
    // Log the unassignment
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'unassign_equipment', 'equipment', ?, ?, ?, NOW())
    `, [
      req.user.id,
      id,
      JSON.stringify({ 
        previously_assigned_to: equipmentData.user_id || equipmentData.assigned_to,
        notes
      }),
      req.ip
    ]);
    
    res.json({ message: 'Equipment unassigned successfully' });
  } catch (error) {
    console.error('Error unassigning equipment:', error);
    res.status(500).json({ error: 'Failed to unassign equipment' });
  }
});

// Get equipment statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_equipment,
        COUNT(CASE WHEN status = 'available' THEN 1 END) as available_equipment,
        COUNT(CASE WHEN status = 'assigned' THEN 1 END) as assigned_equipment,
        COUNT(CASE WHEN status = 'maintenance' THEN 1 END) as maintenance_equipment,
        COUNT(CASE WHEN status = 'retired' THEN 1 END) as retired_equipment,
        SUM(CASE WHEN price IS NOT NULL THEN price ELSE purchase_cost END) as total_value,
        SUM(CASE WHEN status = 'assigned' AND (price IS NOT NULL OR purchase_cost IS NOT NULL) 
            THEN COALESCE(price, purchase_cost) ELSE 0 END) as assigned_value,
        AVG(CASE WHEN price IS NOT NULL THEN price ELSE purchase_cost END) as avg_equipment_value,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as equipment_added_today,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as equipment_added_week,
        COUNT(CASE WHEN warranty_expires < NOW() THEN 1 END) as expired_warranties,
        COUNT(CASE WHEN warranty_expires BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY) THEN 1 END) as expiring_warranties
      FROM equipment
    `);
    
    // Get category breakdown
    const categoryStats = await db.query(`
      SELECT 
        category,
        COUNT(*) as count,
        SUM(CASE WHEN price IS NOT NULL THEN price ELSE purchase_cost END) as total_value
      FROM equipment
      WHERE category IS NOT NULL
      GROUP BY category
      ORDER BY count DESC
    `);
    
    // Get type breakdown
    const typeStats = await db.query(`
      SELECT 
        type,
        COUNT(*) as count,
        SUM(CASE WHEN price IS NOT NULL THEN price ELSE purchase_cost END) as total_value
      FROM equipment
      WHERE type IS NOT NULL
      GROUP BY type
      ORDER BY count DESC
    `);
    
    res.json({
      ...stats[0],
      category_breakdown: categoryStats,
      type_breakdown: typeStats
    });
  } catch (error) {
    console.error('Error fetching equipment stats:', error);
    res.status(500).json({ error: 'Failed to fetch equipment statistics' });
  }
});

// Get equipment by user
router.get('/user/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    
    const equipment = await db.query(`
      SELECT 
        e.*,
        u.name as user_name,
        u.full_name as assigned_user_name
      FROM equipment e
      LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
      WHERE e.user_id = ? OR e.assigned_to = ?
      ORDER BY e.created_at DESC
    `, [user_id, user_id]);
    
    res.json(equipment);
  } catch (error) {
    console.error('Error fetching user equipment:', error);
    res.status(500).json({ error: 'Failed to fetch user equipment' });
  }
});

module.exports = router;
