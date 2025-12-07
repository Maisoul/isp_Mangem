const { getDatabase } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * AuditLog Model
 * Based on AuditLog.json entity schema
 */
class AuditLog {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.action = data.action;
    this.entity_type = data.entity_type;
    this.entity_id = data.entity_id;
    this.performed_by = data.performed_by;
    this.timestamp = data.timestamp || new Date().toISOString();
    this.changes = data.changes;
    this.ip_address = data.ip_address;
    this.user_agent = data.user_agent;
    this.created_date = data.created_date;
  }

  /**
   * Validate audit log data according to schema requirements
   */
  validate() {
    const errors = [];
    
    if (!this.action) errors.push('Action is required');
    if (!this.entity_type) errors.push('Entity type is required');
    if (!this.performed_by) errors.push('Performed by is required');
    
    return errors;
  }

  /**
   * Save audit log to database
   */
  async save() {
    const errors = this.validate();
    if (errors.length > 0) {
      throw new Error(`Validation errors: ${errors.join(', ')}`);
    }

    const db = getDatabase();
    const now = new Date().toISOString();
    
    if (!this.created_date) {
      this.created_date = now;
    }

    return new Promise((resolve, reject) => {
      const sql = `
        INSERT INTO audit_logs (
          id, action, entity_type, entity_id, performed_by, timestamp,
          changes, ip_address, user_agent, created_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const params = [
        this.id, this.action, this.entity_type, this.entity_id,
        this.performed_by, this.timestamp, this.changes,
        this.ip_address, this.user_agent, this.created_date
      ];
      
      db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this);
        }
      });
    });
  }

  /**
   * Find audit log by ID
   */
  static async findById(id) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM audit_logs WHERE id = ?';
      
      db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve(new AuditLog(row));
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find all audit logs with optional filters
   */
  static async findAll(filters = {}) {
    const db = getDatabase();
    let sql = 'SELECT * FROM audit_logs';
    const params = [];
    const conditions = [];

    if (filters.entity_type) {
      conditions.push('entity_type = ?');
      params.push(filters.entity_type);
    }

    if (filters.entity_id) {
      conditions.push('entity_id = ?');
      params.push(filters.entity_id);
    }

    if (filters.performed_by) {
      conditions.push('performed_by = ?');
      params.push(filters.performed_by);
    }

    if (filters.action) {
      conditions.push('action = ?');
      params.push(filters.action);
    }

    if (filters.from_date) {
      conditions.push('timestamp >= ?');
      params.push(filters.from_date);
    }

    if (filters.to_date) {
      conditions.push('timestamp <= ?');
      params.push(filters.to_date);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY timestamp DESC';

    if (filters.limit) {
      sql += ` LIMIT ${parseInt(filters.limit)}`;
    }

    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => new AuditLog(row)));
        }
      });
    });
  }

  /**
   * Log a create action
   */
  static async logCreate(entityType, entityId, performedBy, newData, req = null) {
    const auditLog = new AuditLog({
      action: 'CREATE',
      entity_type: entityType,
      entity_id: entityId,
      performed_by: performedBy,
      changes: JSON.stringify({ new: newData }),
      ip_address: req?.ip || req?.connection?.remoteAddress,
      user_agent: req?.get('User-Agent')
    });
    
    return auditLog.save();
  }

  /**
   * Log an update action
   */
  static async logUpdate(entityType, entityId, performedBy, oldData, newData, req = null) {
    const changes = {
      old: oldData,
      new: newData,
      modified_fields: []
    };

    // Identify modified fields
    for (const key in newData) {
      if (oldData[key] !== newData[key]) {
        changes.modified_fields.push(key);
      }
    }

    const auditLog = new AuditLog({
      action: 'UPDATE',
      entity_type: entityType,
      entity_id: entityId,
      performed_by: performedBy,
      changes: JSON.stringify(changes),
      ip_address: req?.ip || req?.connection?.remoteAddress,
      user_agent: req?.get('User-Agent')
    });
    
    return auditLog.save();
  }

  /**
   * Log a delete action
   */
  static async logDelete(entityType, entityId, performedBy, deletedData, req = null) {
    const auditLog = new AuditLog({
      action: 'DELETE',
      entity_type: entityType,
      entity_id: entityId,
      performed_by: performedBy,
      changes: JSON.stringify({ deleted: deletedData }),
      ip_address: req?.ip || req?.connection?.remoteAddress,
      user_agent: req?.get('User-Agent')
    });
    
    return auditLog.save();
  }

  /**
   * Log a custom action
   */
  static async logAction(action, entityType, entityId, performedBy, details, req = null) {
    const auditLog = new AuditLog({
      action: action.toUpperCase(),
      entity_type: entityType,
      entity_id: entityId,
      performed_by: performedBy,
      changes: typeof details === 'string' ? details : JSON.stringify(details),
      ip_address: req?.ip || req?.connection?.remoteAddress,
      user_agent: req?.get('User-Agent')
    });
    
    return auditLog.save();
  }

  /**
   * Get audit statistics for entity type
   */
  static async getEntityStatistics(entityType, fromDate = null, toDate = null) {
    const db = getDatabase();
    let sql = `
      SELECT 
        action,
        COUNT(*) as count,
        COUNT(DISTINCT performed_by) as unique_users
      FROM audit_logs 
      WHERE entity_type = ?
    `;
    
    const params = [entityType];
    
    if (fromDate) {
      sql += ' AND timestamp >= ?';
      params.push(fromDate);
    }
    
    if (toDate) {
      sql += ' AND timestamp <= ?';
      params.push(toDate);
    }
    
    sql += ' GROUP BY action ORDER BY count DESC';
    
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Get user activity statistics
   */
  static async getUserActivityStatistics(performedBy, fromDate = null, toDate = null) {
    const db = getDatabase();
    let sql = `
      SELECT 
        entity_type,
        action,
        COUNT(*) as count
      FROM audit_logs 
      WHERE performed_by = ?
    `;
    
    const params = [performedBy];
    
    if (fromDate) {
      sql += ' AND timestamp >= ?';
      params.push(fromDate);
    }
    
    if (toDate) {
      sql += ' AND timestamp <= ?';
      params.push(toDate);
    }
    
    sql += ' GROUP BY entity_type, action ORDER BY count DESC';
    
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Get recent activity for entity
   */
  static async getEntityHistory(entityType, entityId, limit = 50) {
    const db = getDatabase();
    const sql = `
      SELECT * FROM audit_logs 
      WHERE entity_type = ? AND entity_id = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `;
    
    return new Promise((resolve, reject) => {
      db.all(sql, [entityType, entityId, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => new AuditLog(row)));
        }
      });
    });
  }

  /**
   * Clean up old audit logs
   */
  static async cleanup(olderThanDays = 365) {
    const db = getDatabase();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    
    return new Promise((resolve, reject) => {
      const sql = 'DELETE FROM audit_logs WHERE timestamp < ?';
      
      db.run(sql, [cutoffDate.toISOString()], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes);
        }
      });
    });
  }

  /**
   * Get parsed changes object
   */
  getParsedChanges() {
    if (!this.changes) return null;
    
    try {
      return JSON.parse(this.changes);
    } catch (e) {
      return { raw: this.changes };
    }
  }

  /**
   * Convert to JSON representation
   */
  toJSON() {
    return {
      id: this.id,
      action: this.action,
      entity_type: this.entity_type,
      entity_id: this.entity_id,
      performed_by: this.performed_by,
      timestamp: this.timestamp,
      changes: this.getParsedChanges(),
      ip_address: this.ip_address,
      user_agent: this.user_agent,
      created_date: this.created_date
    };
  }
}

module.exports = AuditLog;
