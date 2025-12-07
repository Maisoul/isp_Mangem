const jwt = require('jsonwebtoken');
const { getDatabase } = require('../config/database');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    
    req.user = user;
    next();
  });
};

const requireAdmin = (req, res, next) => {
  if (!req.user || !['admin', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const requireSuperAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super admin access required' });
  }
  next();
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Required roles: ${roles.join(', ')}` });
    }
    next();
  };
};

const logActivity = (action, entityType = null) => {
  return (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Log the activity after successful response
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const db = getDatabase();
        const logData = {
          id: require('crypto').randomBytes(16).toString('hex'),
          action,
          entity_type: entityType || 'Unknown',
          entity_id: req.params.id || null,
          performed_by: req.user ? req.user.email : 'Anonymous',
          ip_address: req.ip || req.connection.remoteAddress,
          user_agent: req.get('User-Agent') || '',
          changes: JSON.stringify(req.body || {}),
          description: `${action} performed on ${entityType || 'entity'}`
        };
        
        db.run(
          `INSERT INTO audit_logs (id, action, entity_type, entity_id, performed_by, ip_address, user_agent, changes, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [logData.id, logData.action, logData.entity_type, logData.entity_id, 
           logData.performed_by, logData.ip_address, logData.user_agent, 
           logData.changes, logData.description],
          (err) => {
            if (err) {
              console.error('Error logging activity:', err);
            }
          }
        );
      }
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireSuperAdmin,
  requireRole,
  logActivity
};
