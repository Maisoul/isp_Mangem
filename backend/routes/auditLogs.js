const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
router.use(requireAdmin);

// Get all audit logs
router.get('/', (req, res) => {
  const db = getDatabase();
  const { 
    action, entity_type, performed_by, start_date, end_date, 
    limit = 100, offset = 0 
  } = req.query;
  
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];
  
  if (action) {
    sql += ' AND action = ?';
    params.push(action);
  }
  
  if (entity_type) {
    sql += ' AND entity_type = ?';
    params.push(entity_type);
  }
  
  if (performed_by) {
    sql += ' AND performed_by LIKE ?';
    params.push(`%${performed_by}%`);
  }
  
  if (start_date) {
    sql += ' AND date(created_date) >= ?';
    params.push(start_date);
  }
  
  if (end_date) {
    sql += ' AND date(created_date) <= ?';
    params.push(end_date);
  }
  
  sql += ' ORDER BY created_date DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));
  
  db.all(sql, params, (err, logs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    res.json(logs);
  });
});

// Get audit log by ID
router.get('/:id', (req, res) => {
  const db = getDatabase();
  
  db.get('SELECT * FROM audit_logs WHERE id = ?', [req.params.id], (err, log) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (!log) {
      return res.status(404).json({ error: 'Audit log not found' });
    }
    
    res.json(log);
  });
});

// Create audit log (manual entry)
router.post('/', [
  body('action').notEmpty().withMessage('Action is required'),
  body('entity_type').notEmpty().withMessage('Entity type is required'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const logId = require('crypto').randomBytes(16).toString('hex');
  
  const {
    action, entity_type, entity_id, changes, description
  } = req.body;

  db.run(
    `INSERT INTO audit_logs (
      id, action, entity_type, entity_id, performed_by, ip_address, 
      user_agent, changes, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      logId, action, entity_type, entity_id, req.user.email,
      req.ip || req.connection.remoteAddress, req.get('User-Agent') || '',
      JSON.stringify(changes || {}), description
    ],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }

      // Get the created log
      db.get('SELECT * FROM audit_logs WHERE id = ?', [logId], (err, log) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }

        res.status(201).json(log);
      });
    }
  );
});

// Delete audit logs (bulk delete for cleanup)
router.delete('/cleanup', [
  body('older_than_days').isInt({ min: 1 }).withMessage('Valid number of days is required')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const { older_than_days } = req.body;
  
  db.run(
    'DELETE FROM audit_logs WHERE created_date < date("now", "-" || ? || " days")',
    [older_than_days],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      res.json({ 
        message: 'Audit logs cleaned up successfully',
        deleted_count: this.changes
      });
    }
  );
});

// Get audit log statistics
router.get('/stats/overview', (req, res) => {
  const db = getDatabase();
  
  const stats = {};
  let completed = 0;
  const queries = 5;
  
  // Total logs
  db.get('SELECT COUNT(*) as total FROM audit_logs', (err, result) => {
    if (!err) stats.total = result.total;
    if (++completed === queries) res.json(stats);
  });
  
  // Today's logs
  db.get('SELECT COUNT(*) as today FROM audit_logs WHERE date(created_date) = date("now")', (err, result) => {
    if (!err) stats.today = result.today;
    if (++completed === queries) res.json(stats);
  });
  
  // This week's logs
  db.get(
    'SELECT COUNT(*) as this_week FROM audit_logs WHERE created_date >= date("now", "-7 days")',
    (err, result) => {
      if (!err) stats.this_week = result.this_week;
      if (++completed === queries) res.json(stats);
    }
  );
  
  // Actions breakdown
  db.all(
    'SELECT action, COUNT(*) as count FROM audit_logs GROUP BY action ORDER BY count DESC LIMIT 10',
    (err, results) => {
      if (!err) {
        stats.top_actions = results;
      }
      if (++completed === queries) res.json(stats);
    }
  );
  
  // Entity types breakdown
  db.all(
    'SELECT entity_type, COUNT(*) as count FROM audit_logs GROUP BY entity_type ORDER BY count DESC',
    (err, results) => {
      if (!err) {
        stats.by_entity_type = results;
      }
      if (++completed === queries) res.json(stats);
    }
  );
});

// Get logs by entity
router.get('/entity/:entity_type/:entity_id', (req, res) => {
  const db = getDatabase();
  
  db.all(
    'SELECT * FROM audit_logs WHERE entity_type = ? AND entity_id = ? ORDER BY created_date DESC',
    [req.params.entity_type, req.params.entity_id],
    (err, logs) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      res.json(logs);
    }
  );
});

// Get logs by user
router.get('/user/:email', (req, res) => {
  const db = getDatabase();
  const { limit = 50, offset = 0 } = req.query;
  
  db.all(
    'SELECT * FROM audit_logs WHERE performed_by = ? ORDER BY created_date DESC LIMIT ? OFFSET ?',
    [req.params.email, parseInt(limit), parseInt(offset)],
    (err, logs) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      res.json(logs);
    }
  );
});

// Export audit logs (CSV format)
router.get('/export/csv', (req, res) => {
  const db = getDatabase();
  const { start_date, end_date } = req.query;
  
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];
  
  if (start_date) {
    sql += ' AND date(created_date) >= ?';
    params.push(start_date);
  }
  
  if (end_date) {
    sql += ' AND date(created_date) <= ?';
    params.push(end_date);
  }
  
  sql += ' ORDER BY created_date DESC';
  
  db.all(sql, params, (err, logs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    // Generate CSV content
    const headers = [
      'ID', 'Action', 'Entity Type', 'Entity ID', 'Performed By',
      'IP Address', 'Description', 'Created Date'
    ];
    
    let csv = headers.join(',') + '\n';
    
    logs.forEach(log => {
      const row = [
        log.id,
        log.action,
        log.entity_type,
        log.entity_id || '',
        log.performed_by,
        log.ip_address || '',
        (log.description || '').replace(/,/g, ';'),
        log.created_date
      ];
      csv += row.join(',') + '\n';
    });
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  });
});

module.exports = router;
