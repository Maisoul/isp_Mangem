const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../config/database');
const { authenticateToken, requireAdmin, requireSuperAdmin, logActivity } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
router.use(requireAdmin);

// Get all admins (super admin only)
router.get('/', requireSuperAdmin, (req, res) => {
  const db = getDatabase();
  
  db.all(
    'SELECT id, username, email, full_name, role, created_date, last_login, is_active FROM admins ORDER BY created_date DESC',
    (err, admins) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      res.json(admins);
    }
  );
});

// Get admin by ID
router.get('/:id', requireSuperAdmin, (req, res) => {
  const db = getDatabase();
  
  db.get(
    'SELECT id, username, email, full_name, role, created_date, last_login, is_active FROM admins WHERE id = ?',
    [req.params.id],
    (err, admin) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }
      
      if (!admin) {
        return res.status(404).json({ error: 'Admin not found' });
      }
      
      res.json(admin);
    }
  );
});

// Create new admin (super admin only)
router.post('/', [
  requireSuperAdmin,
  body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters long'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('full_name').notEmpty().withMessage('Full name is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
  body('role').isIn(['admin', 'super_admin']).withMessage('Invalid role')
], logActivity('create_admin', 'Admin'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const adminId = require('crypto').randomBytes(16).toString('hex');
  
  const { username, email, full_name, password, role } = req.body;

  try {
    // Check if username or email already exists
    const existingAdmin = await new Promise((resolve, reject) => {
      db.get(
        'SELECT id FROM admins WHERE username = ? OR email = ?',
        [username, email],
        (err, admin) => {
          if (err) reject(err);
          else resolve(admin);
        }
      );
    });

    if (existingAdmin) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create admin
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO admins (id, username, email, full_name, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [adminId, username, email, full_name, hashedPassword, role],
        function(err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    // Get created admin (without password)
    db.get(
      'SELECT id, username, email, full_name, role, created_date, is_active FROM admins WHERE id = ?',
      [adminId],
      (err, admin) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }

        res.status(201).json(admin);
      }
    );

  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update admin
router.put('/:id', [
  requireSuperAdmin,
  body('username').optional().isLength({ min: 3 }).withMessage('Username must be at least 3 characters long'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('full_name').optional().notEmpty().withMessage('Full name cannot be empty'),
  body('role').optional().isIn(['admin', 'super_admin']).withMessage('Invalid role')
], logActivity('update_admin', 'Admin'), (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const updates = [];
  const values = [];
  
  // Build dynamic update query
  Object.keys(req.body).forEach(key => {
    if (req.body[key] !== undefined && key !== 'password') {
      if (key === 'is_active') {
        updates.push(`${key} = ?`);
        values.push(req.body[key] ? 1 : 0);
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
  
  const sql = `UPDATE admins SET ${updates.join(', ')} WHERE id = ?`;
  
  db.run(sql, values, function(err) {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Admin not found' });
    }
    
    // Get updated admin
    db.get(
      'SELECT id, username, email, full_name, role, created_date, last_login, is_active FROM admins WHERE id = ?',
      [req.params.id],
      (err, admin) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }
        
        res.json(admin);
      }
    );
  });
});

// Reset admin password (super admin only)
router.post('/:id/reset-password', [
  requireSuperAdmin,
  body('new_password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long')
], logActivity('reset_admin_password', 'Admin'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const db = getDatabase();
  const { new_password } = req.body;

  try {
    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(new_password, saltRounds);

    db.run(
      'UPDATE admins SET password_hash = ?, updated_date = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, req.params.id],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Admin not found' });
        }

        res.json({ message: 'Password reset successfully' });
      }
    );

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Deactivate admin (super admin only)
router.post('/:id/deactivate', requireSuperAdmin, logActivity('deactivate_admin', 'Admin'), (req, res) => {
  const db = getDatabase();
  
  // Prevent deactivating the last super admin
  db.get(
    'SELECT COUNT(*) as count FROM admins WHERE role = "super_admin" AND is_active = 1',
    (err, result) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }

      if (result.count <= 1) {
        return res.status(400).json({ error: 'Cannot deactivate the last super admin' });
      }

      db.run(
        'UPDATE admins SET is_active = 0, updated_date = CURRENT_TIMESTAMP WHERE id = ?',
        [req.params.id],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Internal server error' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Admin not found' });
          }

          res.json({ message: 'Admin deactivated successfully' });
        }
      );
    }
  );
});

// Activate admin (super admin only)
router.post('/:id/activate', requireSuperAdmin, logActivity('activate_admin', 'Admin'), (req, res) => {
  const db = getDatabase();
  
  db.run(
    'UPDATE admins SET is_active = 1, updated_date = CURRENT_TIMESTAMP WHERE id = ?',
    [req.params.id],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Admin not found' });
      }

      res.json({ message: 'Admin activated successfully' });
    }
  );
});

// Delete admin (super admin only)
router.delete('/:id', requireSuperAdmin, logActivity('delete_admin', 'Admin'), (req, res) => {
  const db = getDatabase();
  
  // Prevent deleting the last super admin
  db.get(
    'SELECT COUNT(*) as count FROM admins WHERE role = "super_admin"',
    (err, result) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ error: 'Internal server error' });
      }

      if (result.count <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last super admin' });
      }

      db.run('DELETE FROM admins WHERE id = ?', [req.params.id], function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Internal server error' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Admin not found' });
        }

        res.json({ message: 'Admin deleted successfully' });
      });
    }
  );
});

// Get admin statistics
router.get('/stats/overview', requireSuperAdmin, (req, res) => {
  const db = getDatabase();
  
  const stats = {};
  let completed = 0;
  const queries = 4;
  
  // Total admins
  db.get('SELECT COUNT(*) as total FROM admins', (err, result) => {
    if (!err) stats.total = result.total;
    if (++completed === queries) res.json(stats);
  });
  
  // Active admins
  db.get('SELECT COUNT(*) as active FROM admins WHERE is_active = 1', (err, result) => {
    if (!err) stats.active = result.active;
    if (++completed === queries) res.json(stats);
  });
  
  // Super admins
  db.get('SELECT COUNT(*) as super_admins FROM admins WHERE role = "super_admin"', (err, result) => {
    if (!err) stats.super_admins = result.super_admins;
    if (++completed === queries) res.json(stats);
  });
  
  // Recent logins (last 7 days)
  db.get(
    'SELECT COUNT(*) as recent_logins FROM admins WHERE last_login >= date("now", "-7 days")',
    (err, result) => {
      if (!err) stats.recent_logins = result.recent_logins;
      if (++completed === queries) res.json(stats);
    }
  );
});

module.exports = router;
