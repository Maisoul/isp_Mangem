const { getDatabase } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * Payment Model
 * Based on Payment.json entity schema
 */
class Payment {
  constructor(data = {}) {
    this.id = data.id || uuidv4();
    this.payment_id = data.payment_id || this.id;
    this.customer_id = data.customer_id;
    this.customer_name = data.customer_name;
    this.invoice_id = data.invoice_id;
    this.invoice_number = data.invoice_number;
    this.amount = data.amount;
    this.payment_date = data.payment_date;
    this.payment_method = data.payment_method; // bank_transfer, mobile_money, credit_card, cash, check
    this.gateway_transaction_id = data.gateway_transaction_id;
    this.status = data.status || 'pending'; // pending, completed, failed, refunded
    this.gateway_response = data.gateway_response;
    this.reconciled = data.reconciled || false;
    this.reconciled_date = data.reconciled_date;
    this.notes = data.notes;
    this.created_date = data.created_date;
    this.updated_date = data.updated_date;
  }

  /**
   * Validate payment data according to schema requirements
   */
  validate() {
    const errors = [];
    
    if (!this.customer_id) errors.push('Customer ID is required');
    if (!this.amount) errors.push('Amount is required');
    if (!this.payment_method) errors.push('Payment method is required');
    
    // Validate payment method
    if (this.payment_method && !['bank_transfer', 'mobile_money', 'credit_card', 'cash', 'check'].includes(this.payment_method)) {
      errors.push('Invalid payment method');
    }
    
    // Validate status
    if (this.status && !['pending', 'completed', 'failed', 'refunded'].includes(this.status)) {
      errors.push('Invalid status');
    }
    
    // Validate numeric values
    if (this.amount && this.amount <= 0) {
      errors.push('Amount must be positive');
    }
    
    return errors;
  }

  /**
   * Generate unique payment ID
   */
  generatePaymentId() {
    if (!this.payment_id || this.payment_id === this.id) {
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const timestamp = Date.now().toString().slice(-6);
      this.payment_id = `PAY-${year}${month}-${timestamp}`;
    }
  }

  /**
   * Save payment to database
   */
  async save() {
    const errors = this.validate();
    if (errors.length > 0) {
      throw new Error(`Validation errors: ${errors.join(', ')}`);
    }

    this.generatePaymentId();

    const db = getDatabase();
    const now = new Date().toISOString();
    
    if (!this.created_date) {
      this.created_date = now;
    }
    this.updated_date = now;

    // Set payment_date if not provided and status is completed
    if (!this.payment_date && this.status === 'completed') {
      this.payment_date = now;
    }

    return new Promise((resolve, reject) => {
      const sql = `
        INSERT OR REPLACE INTO payments (
          id, payment_id, customer_id, customer_name, invoice_id, invoice_number,
          amount, payment_date, payment_method, gateway_transaction_id, status,
          gateway_response, reconciled, reconciled_date, notes, created_date, updated_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const params = [
        this.id, this.payment_id, this.customer_id, this.customer_name,
        this.invoice_id, this.invoice_number, this.amount, this.payment_date,
        this.payment_method, this.gateway_transaction_id, this.status,
        this.gateway_response, this.reconciled, this.reconciled_date,
        this.notes, this.created_date, this.updated_date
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
   * Find payment by ID
   */
  static async findById(id) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM payments WHERE id = ?';
      
      db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve(new Payment(row));
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find payment by payment ID
   */
  static async findByPaymentId(paymentId) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM payments WHERE payment_id = ?';
      
      db.get(sql, [paymentId], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve(new Payment(row));
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find payment by gateway transaction ID
   */
  static async findByGatewayTransactionId(gatewayTransactionId) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM payments WHERE gateway_transaction_id = ?';
      
      db.get(sql, [gatewayTransactionId], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve(new Payment(row));
        } else {
          resolve(null);
        }
      });
    });
  }

  /**
   * Find all payments with optional filters
   */
  static async findAll(filters = {}) {
    const db = getDatabase();
    let sql = 'SELECT * FROM payments';
    const params = [];
    const conditions = [];

    if (filters.customer_id) {
      conditions.push('customer_id = ?');
      params.push(filters.customer_id);
    }

    if (filters.invoice_id) {
      conditions.push('invoice_id = ?');
      params.push(filters.invoice_id);
    }

    if (filters.status) {
      conditions.push('status = ?');
      params.push(filters.status);
    }

    if (filters.payment_method) {
      conditions.push('payment_method = ?');
      params.push(filters.payment_method);
    }

    if (filters.from_date) {
      conditions.push('payment_date >= ?');
      params.push(filters.from_date);
    }

    if (filters.to_date) {
      conditions.push('payment_date <= ?');
      params.push(filters.to_date);
    }

    if (filters.reconciled !== undefined) {
      conditions.push('reconciled = ?');
      params.push(filters.reconciled);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY payment_date DESC';

    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => new Payment(row)));
        }
      });
    });
  }

  /**
   * Delete payment by ID
   */
  static async deleteById(id) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = 'DELETE FROM payments WHERE id = ?';
      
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
   * Mark payment as completed
   */
  async markAsCompleted(gatewayResponse = null) {
    this.status = 'completed';
    this.payment_date = new Date().toISOString();
    if (gatewayResponse) {
      this.gateway_response = typeof gatewayResponse === 'string' 
        ? gatewayResponse 
        : JSON.stringify(gatewayResponse);
    }
    
    return this.save();
  }

  /**
   * Mark payment as failed
   */
  async markAsFailed(errorMessage = null) {
    this.status = 'failed';
    if (errorMessage) {
      this.gateway_response = typeof errorMessage === 'string' 
        ? errorMessage 
        : JSON.stringify(errorMessage);
    }
    
    return this.save();
  }

  /**
   * Mark payment as refunded
   */
  async markAsRefunded(refundReason = null) {
    this.status = 'refunded';
    if (refundReason) {
      this.notes = this.notes 
        ? `${this.notes}. Refund reason: ${refundReason}` 
        : `Refund reason: ${refundReason}`;
    }
    
    return this.save();
  }

  /**
   * Mark payment as reconciled
   */
  async markAsReconciled() {
    this.reconciled = true;
    this.reconciled_date = new Date().toISOString();
    
    return this.save();
  }

  /**
   * Get payment summary for customer
   */
  static async getCustomerPaymentSummary(customerId) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_payments,
          SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_paid,
          SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) as total_pending,
          SUM(CASE WHEN status = 'failed' THEN amount ELSE 0 END) as total_failed,
          MAX(payment_date) as last_payment_date
        FROM payments 
        WHERE customer_id = ?
      `;
      
      db.get(sql, [customerId], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get payment statistics for date range
   */
  static async getPaymentStatistics(fromDate, toDate) {
    const db = getDatabase();
    
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          payment_method,
          status,
          COUNT(*) as count,
          SUM(amount) as total_amount
        FROM payments 
        WHERE payment_date BETWEEN ? AND ?
        GROUP BY payment_method, status
        ORDER BY payment_method, status
      `;
      
      db.all(sql, [fromDate, toDate], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Convert to JSON representation
   */
  toJSON() {
    return {
      id: this.id,
      payment_id: this.payment_id,
      customer_id: this.customer_id,
      customer_name: this.customer_name,
      invoice_id: this.invoice_id,
      invoice_number: this.invoice_number,
      amount: this.amount,
      payment_date: this.payment_date,
      payment_method: this.payment_method,
      gateway_transaction_id: this.gateway_transaction_id,
      status: this.status,
      gateway_response: this.gateway_response,
      reconciled: this.reconciled,
      reconciled_date: this.reconciled_date,
      notes: this.notes,
      created_date: this.created_date,
      updated_date: this.updated_date
    };
  }
}

module.exports = Payment;
