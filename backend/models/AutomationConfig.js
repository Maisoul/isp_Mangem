const { getDatabase } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * AutomationConfig Model
 * Based on AutomationConfig.json entity schema
 */
class AutomationConfig {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.config_name = data.config_name;
    this.config_type = data.config_type; // billing, sms_reminder, suspension, payment_gateway, router_sync
    this.enabled = data.enabled !== undefined ? data.enabled : true;
    this.settings = data.settings || {};
    this.last_run = data.last_run;
    this.created_date = data.created_date;
    this.updated_date = data.updated_date;
  }

  /**
   * Validate automation config data according to schema requirements
   */
  validate() {
    const errors = [];
    
    if (!this.config_name) errors.push('Config name is required');
    if (!this.config_type) errors.push('Config type is required');
    
    // Validate config type
    const validConfigTypes = ['billing', 'sms_reminder', 'suspension', 'payment_gateway', 'router_sync'];
    if (this.config_type && !validConfigTypes.includes(this.config_type)) {
      errors.push('Invalid config type');
    }
    
    return errors;
  }

  /**
   * Save automation config to database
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
    this.updated_date = now;

    return new Promise((resolve, reject) => {
      const sql = `
        INSERT OR REPLACE INTO automation_configs (
          id, config_name, config_type, enabled, settings, last_run,
          created_date, updated_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const params = [
        this.id, this.config_name, this.config_type, this.enabled,
        JSON.stringify(this.settings), this.last_run,
        this.created_date, this.updated_date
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
   * Find automation config by ID
   */
  static async findById(id) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM automation_configs WHERE id = ?';
      
      db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          const config = new AutomationConfig(row);
          if (row.settings) {
            try {
              config.settings = JSON.parse(row.settings);
            } catch (e) {
              config.settings = {};
            }
          }
          resolve(config);
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find automation config by name and type
   */
  static async findByNameAndType(configName, configType) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM automation_configs WHERE config_name = ? AND config_type = ?';
      
      db.get(sql, [configName, configType], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          const config = new AutomationConfig(row);
          if (row.settings) {
            try {
              config.settings = JSON.parse(row.settings);
            } catch (e) {
              config.settings = {};
            }
          }
          resolve(config);
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find all automation configs with optional filters
   */
  static async findAll(filters = {}) {
    const db = getDatabase();
    let sql = 'SELECT * FROM automation_configs';
    const params = [];
    const conditions = [];

    if (filters.config_type) {
      conditions.push('config_type = ?');
      params.push(filters.config_type);
    }

    if (filters.enabled !== undefined) {
      conditions.push('enabled = ?');
      params.push(filters.enabled);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY config_name ASC';

    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const configs = rows.map(row => {
            const config = new AutomationConfig(row);
            if (row.settings) {
              try {
                config.settings = JSON.parse(row.settings);
              } catch (e) {
                config.settings = {};
              }
            }
            return config;
          });
          resolve(configs);
        }
      });
    });
  }

  /**
   * Delete automation config by ID
   */
  static async deleteById(id) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'DELETE FROM automation_configs WHERE id = ?';
      
      db.run(sql, [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.changes > 0);
        }
      });
    });
  }

  /**
   * Enable/disable automation config
   */
  async setEnabled(enabled) {
    this.enabled = enabled;
    return this.save();
  }

  /**
   * Update last run timestamp
   */
  async updateLastRun(timestamp = null) {
    this.last_run = timestamp || new Date().toISOString();
    return this.save();
  }

  /**
   * Get setting value by key
   */
  getSetting(key, defaultValue = null) {
    return this.settings[key] !== undefined ? this.settings[key] : defaultValue;
  }

  /**
   * Set setting value
   */
  setSetting(key, value) {
    this.settings[key] = value;
  }

  /**
   * Update multiple settings
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
  }

  /**
   * Get billing automation settings
   */
  getBillingSettings() {
    if (this.config_type !== 'billing') return null;
    
    return {
      invoice_generation_days_before: this.getSetting('invoice_generation_days_before', 7),
      auto_send_invoices: this.getSetting('auto_send_invoices', true),
      grace_period_days: this.getSetting('grace_period_days', 3),
      late_fee_amount: this.getSetting('late_fee_amount', 0),
      late_fee_percentage: this.getSetting('late_fee_percentage', 0)
    };
  }

  /**
   * Get SMS reminder settings
   */
  getSMSReminderSettings() {
    if (this.config_type !== 'sms_reminder') return null;
    
    return {
      reminder_schedule_days: this.getSetting('reminder_schedule_days', [7, 3, 1]),
      max_reminders_per_invoice: this.getSetting('max_reminders_per_invoice', 3),
      sms_rate_limit_per_hour: this.getSetting('sms_rate_limit_per_hour', 100),
      reminder_template_id: this.getSetting('reminder_template_id', null)
    };
  }

  /**
   * Get suspension automation settings
   */
  getSuspensionSettings() {
    if (this.config_type !== 'suspension') return null;
    
    return {
      auto_suspend_enabled: this.getSetting('auto_suspend_enabled', true),
      grace_period_days: this.getSetting('grace_period_days', 3),
      auto_reinstate_on_payment: this.getSetting('auto_reinstate_on_payment', true),
      suspension_notification: this.getSetting('suspension_notification', true)
    };
  }

  /**
   * Get payment gateway settings
   */
  getPaymentGatewaySettings() {
    if (this.config_type !== 'payment_gateway') return null;
    
    return {
      payment_webhook_url: this.getSetting('payment_webhook_url', ''),
      payment_webhook_secret: this.getSetting('payment_webhook_secret', ''),
      auto_reconcile_payments: this.getSetting('auto_reconcile_payments', true),
      webhook_timeout_seconds: this.getSetting('webhook_timeout_seconds', 30)
    };
  }

  /**
   * Get router sync settings
   */
  getRouterSyncSettings() {
    if (this.config_type !== 'router_sync') return null;
    
    return {
      router_sync_interval_minutes: this.getSetting('router_sync_interval_minutes', 15),
      auto_create_queues: this.getSetting('auto_create_queues', true),
      auto_update_customer_status: this.getSetting('auto_update_customer_status', true),
      sync_statistics: this.getSetting('sync_statistics', true)
    };
  }

  /**
   * Check if automation should run based on schedule
   */
  shouldRun(intervalMinutes = 60) {
    if (!this.enabled) return false;
    
    if (!this.last_run) return true;
    
    const lastRunTime = new Date(this.last_run);
    const now = new Date();
    const diffMinutes = (now - lastRunTime) / (1000 * 60);
    
    return diffMinutes >= intervalMinutes;
  }

  /**
   * Convert to JSON representation
   */
  toJSON() {
    return {
      id: this.id,
      config_name: this.config_name,
      config_type: this.config_type,
      enabled: this.enabled,
      settings: this.settings,
      last_run: this.last_run,
      created_date: this.created_date,
      updated_date: this.updated_date
    };
  }
}

module.exports = AutomationConfig;
