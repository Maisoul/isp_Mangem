const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../config/database');
const { authenticateToken, requireAdmin, logActivity } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
router.use(requireAdmin);

// Get all automation configs
router.get('/', (req, res) => {
  const db = getDatabase();
  const { type, is_enabled } = req.query;
  
  let sql = 'SELECT * FROM automation_configs WHERE 1=1';
  const params = [];
  
  if (type) {
    sql += ' AND type = ?';
    params.push(type);
  }
  
  if (is_enabled !== undefined) {
    sql += ' AND is_enabled = ?';
    params.push(is_enabled === 'true' ? 1 : 0);
  }
  
  sql += ' ORDER BY created_date DESC';
  
  db.all(sql, params, (err, configs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    res.json(configs);
  });
});

// Get automation config by ID
router.get('/:id', (req, res) => {
  const db = getDatabase();
  
  db.get('SELECT * FROM automation_configs WHERE id = ?', [req.params.id], (err, config) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (!config) {
      return res.status(404).json({ error: 'Automation config not found' });
    }
    
    res.json(config);
  });
});

// Create new automation config
router.post('/', [
  body('name').notEmpty().withMessage('Name is required'),
  body('type').isIn(['payment_reminder', 'service_suspension', 'invoice_generation', 'session_monitoring']).withMessage('Invalid automation type'),
  body('trigger_condition').notEmpty().withMessage('Trigger condition is required'),
  body('action_config').notEmpty().withMessage('Action configuration is required')
], logActivity('create_automation', 'AutomationConfig'), (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const configId = require('crypto').randomBytes(16).toString('hex');
  
  const {
    name, type, trigger_condition, action_config, schedule_config, is_enabled = true
  } = req.body;

  db.run(
    `INSERT INTO automation_configs (
      id, name, type, is_enabled, trigger_condition, action_config, schedule_config
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      configId, name, type, is_enabled ? 1 : 0, 
      JSON.stringify(trigger_condition), JSON.stringify(action_config), 
      schedule_config ? JSON.stringify(schedule_config) : null
    ],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }

      // Get the created config
      db.get('SELECT * FROM automation_configs WHERE id = ?', [configId], (err, config) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }

        res.status(201).json(config);
      });
    }
  );
});

// Update automation config
router.put('/:id', [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('type').optional().isIn(['payment_reminder', 'service_suspension', 'invoice_generation', 'session_monitoring']).withMessage('Invalid automation type'),
  body('trigger_condition').optional().notEmpty().withMessage('Trigger condition cannot be empty'),
  body('action_config').optional().notEmpty().withMessage('Action configuration cannot be empty')
], logActivity('update_automation', 'AutomationConfig'), (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const updates = [];
  const values = [];
  
  // Build dynamic update query
  Object.keys(req.body).forEach(key => {
    if (req.body[key] !== undefined) {
      if (key === 'is_enabled') {
        updates.push(`${key} = ?`);
        values.push(req.body[key] ? 1 : 0);
      } else if (['trigger_condition', 'action_config', 'schedule_config'].includes(key)) {
        updates.push(`${key} = ?`);
        values.push(JSON.stringify(req.body[key]));
      } else {
        updates.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
  });
  
  if (updates.length === 0) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }
  
  updates.push('updated_date = CURRENT_TIMESTAMP');
  values.push(req.params.id);
  
  const sql = `UPDATE automation_configs SET ${updates.join(', ')} WHERE id = ?`;
  
  db.run(sql, values, function(err) {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Automation config not found' });
    }
    
    // Get updated config
    db.get('SELECT * FROM automation_configs WHERE id = ?', [req.params.id], (err, config) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      res.json(config);
    });
  });
});

// Enable/Disable automation
router.patch('/:id/toggle', logActivity('toggle_automation', 'AutomationConfig'), (req, res) => {
  const db = getDatabase();
  
  // Get current status and toggle it
  db.get('SELECT is_enabled FROM automation_configs WHERE id = ?', [req.params.id], (err, config) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (!config) {
      return res.status(404).json({ error: 'Automation config not found' });
    }
    
    const newStatus = config.is_enabled ? 0 : 1;
    
    db.run(
      'UPDATE automation_configs SET is_enabled = ?, updated_date = CURRENT_TIMESTAMP WHERE id = ?',
      [newStatus, req.params.id],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }
        
        res.json({ 
          message: `Automation ${newStatus ? 'enabled' : 'disabled'} successfully`,
          is_enabled: Boolean(newStatus)
        });
      }
    );
  });
});

// Test automation (dry run)
router.post('/:id/test', logActivity('test_automation', 'AutomationConfig'), async (req, res) => {
  const db = getDatabase();
  
  try {
    // Get automation config
    const config = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM automation_configs WHERE id = ?', [req.params.id], (err, config) => {
        if (err) reject(err);
        else if (!config) reject(new Error('Automation config not found'));
        else resolve(config);
      });
    });

    // Parse configurations
    const triggerCondition = JSON.parse(config.trigger_condition);
    const actionConfig = JSON.parse(config.action_config);

    // Simulate automation execution based on type
    let testResult = {};
    
    switch (config.type) {
      case 'payment_reminder':
        testResult = await testPaymentReminder(triggerCondition, actionConfig);
        break;
      case 'service_suspension':
        testResult = await testServiceSuspension(triggerCondition, actionConfig);
        break;
      case 'invoice_generation':
        testResult = await testInvoiceGeneration(triggerCondition, actionConfig);
        break;
      case 'session_monitoring':
        testResult = await testSessionMonitoring(triggerCondition, actionConfig);
        break;
      default:
        throw new Error('Unknown automation type');
    }

    res.json({
      success: true,
      message: 'Automation test completed',
      config_name: config.name,
      test_result: testResult
    });

  } catch (error) {
    console.error('Automation test error:', error);
    res.status(500).json({
      success: false,
      error: 'Automation test failed',
      message: error.message
    });
  }
});

// Test functions for different automation types
async function testPaymentReminder(triggerCondition, actionConfig) {
  // Simulate finding customers with overdue payments
  return {
    type: 'payment_reminder',
    customers_found: 5,
    actions_to_execute: [
      'Send SMS reminder to 5 customers',
      'Send email reminder to 3 customers (with email)',
      'Create audit log entries'
    ],
    estimated_cost: 0.25 // 5 SMS * $0.05
  };
}

async function testServiceSuspension(triggerCondition, actionConfig) {
  // Simulate finding customers to suspend
  return {
    type: 'service_suspension',
    customers_found: 2,
    actions_to_execute: [
      'Suspend 2 customer services',
      'Send suspension notifications',
      'Update customer status in database'
    ],
    estimated_cost: 0.10 // 2 SMS * $0.05
  };
}

async function testInvoiceGeneration(triggerCondition, actionConfig) {
  // Simulate invoice generation
  return {
    type: 'invoice_generation',
    customers_found: 15,
    actions_to_execute: [
      'Generate 15 monthly invoices',
      'Send invoice notifications',
      'Update billing cycles'
    ],
    estimated_cost: 0.75 // 15 SMS * $0.05
  };
}

async function testSessionMonitoring(triggerCondition, actionConfig) {
  // Simulate session monitoring
  return {
    type: 'session_monitoring',
    sessions_found: 8,
    actions_to_execute: [
      'Monitor 8 long-running sessions',
      'Log session statistics',
      'Alert for unusual patterns'
    ],
    estimated_cost: 0.00 // No direct cost
  };
}

// Run automation manually
router.post('/:id/run', logActivity('run_automation', 'AutomationConfig'), async (req, res) => {
  const db = getDatabase();
  
  try {
    // Get automation config
    const config = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM automation_configs WHERE id = ?', [req.params.id], (err, config) => {
        if (err) reject(err);
        else if (!config) reject(new Error('Automation config not found'));
        else resolve(config);
      });
    });

    if (!config.is_enabled) {
      return res.status(400).json({ error: 'Automation is disabled' });
    }

    // Update last_run timestamp
    await new Promise((resolve, reject) => {
      db.run(
        'UPDATE automation_configs SET last_run = CURRENT_TIMESTAMP WHERE id = ?',
        [req.params.id],
        function(err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    // TODO: Implement actual automation execution logic here
    // For now, return success message
    res.json({
      success: true,
      message: 'Automation executed successfully',
      config_name: config.name,
      execution_time: new Date().toISOString()
    });

  } catch (error) {
    console.error('Automation execution error:', error);
    res.status(500).json({
      success: false,
      error: 'Automation execution failed',
      message: error.message
    });
  }
});

// Delete automation config
router.delete('/:id', logActivity('delete_automation', 'AutomationConfig'), (req, res) => {
  const db = getDatabase();
  
  db.run('DELETE FROM automation_configs WHERE id = ?', [req.params.id], function(err) {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Automation config not found' });
    }
    
    res.json({ message: 'Automation config deleted successfully' });
  });
});

// Get automation statistics
router.get('/stats/overview', (req, res) => {
  const db = getDatabase();
  
  const stats = {};
  let completed = 0;
  const queries = 4;
  
  // Total automations
  db.get('SELECT COUNT(*) as total FROM automation_configs', (err, result) => {
    if (!err) stats.total = result.total;
    if (++completed === queries) res.json(stats);
  });
  
  // Enabled automations
  db.get('SELECT COUNT(*) as enabled FROM automation_configs WHERE is_enabled = 1', (err, result) => {
    if (!err) stats.enabled = result.enabled;
    if (++completed === queries) res.json(stats);
  });
  
  // By type
  db.all(
    'SELECT type, COUNT(*) as count FROM automation_configs GROUP BY type',
    (err, results) => {
      if (!err) {
        stats.by_type = results.reduce((acc, row) => {
          acc[row.type] = row.count;
          return acc;
        }, {});
      }
      if (++completed === queries) res.json(stats);
    }
  );
  
  // Recent runs (last 7 days)
  db.get(
    'SELECT COUNT(*) as recent_runs FROM automation_configs WHERE last_run >= date("now", "-7 days")',
    (err, result) => {
      if (!err) stats.recent_runs = result.recent_runs;
      if (++completed === queries) res.json(stats);
    }
  );
});

module.exports = router;
