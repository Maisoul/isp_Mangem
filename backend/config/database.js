const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../data/athilink.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let db;

function getDatabase() {
  if (!db) {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
      } else {
        console.log('Connected to SQLite database');
      }
    });
  }
  return db;
}

async function initDatabase() {
  const db = getDatabase();
  
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Enable foreign keys
      db.run("PRAGMA foreign_keys = ON");
      
      // Create tables
      const tables = [
        // Admins table
        `CREATE TABLE IF NOT EXISTS admins (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL,
          full_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT DEFAULT 'admin',
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_login DATETIME,
          is_active BOOLEAN DEFAULT 1
        )`,
        
        // Bandwidth Plans table
        `CREATE TABLE IF NOT EXISTS bandwidth_plans (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          download_speed INTEGER NOT NULL,
          upload_speed INTEGER NOT NULL,
          monthly_price DECIMAL(10,2) NOT NULL,
          data_limit INTEGER,
          description TEXT,
          is_active BOOLEAN DEFAULT 1,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Customers table
        `CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT,
          phone TEXT,
          address TEXT,
          city TEXT,
          postal_code TEXT,
          service_type TEXT CHECK(service_type IN ('pppoe', 'hotspot', 'static_ip')) DEFAULT 'pppoe',
          pppoe_username TEXT,
          pppoe_password TEXT,
          hotspot_voucher_code TEXT,
          static_ip TEXT,
          bandwidth_plan_id TEXT,
          bandwidth_plan_name TEXT,
          monthly_fee DECIMAL(10,2),
          status TEXT CHECK(status IN ('active', 'suspended', 'pending_activation', 'disconnected')) DEFAULT 'pending_activation',
          activation_date DATE,
          next_billing_date DATE,
          account_balance DECIMAL(10,2) DEFAULT 0,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (bandwidth_plan_id) REFERENCES bandwidth_plans(id)
        )`,
        
        // Routers table
        `CREATE TABLE IF NOT EXISTS routers (
          id TEXT PRIMARY KEY,
          router_name TEXT NOT NULL,
          ip_address TEXT NOT NULL,
          username TEXT NOT NULL,
          password TEXT NOT NULL,
          location TEXT,
          status TEXT CHECK(status IN ('online', 'offline', 'error')) DEFAULT 'offline',
          router_type TEXT DEFAULT 'mikrotik',
          last_seen DATETIME,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Invoices table
        `CREATE TABLE IF NOT EXISTS invoices (
          id TEXT PRIMARY KEY,
          invoice_number TEXT UNIQUE NOT NULL,
          customer_id TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          customer_email TEXT,
          amount DECIMAL(10,2) NOT NULL,
          tax_amount DECIMAL(10,2) DEFAULT 0,
          total_amount DECIMAL(10,2) NOT NULL,
          status TEXT CHECK(status IN ('draft', 'sent', 'paid', 'overdue', 'cancelled')) DEFAULT 'draft',
          issue_date DATE NOT NULL,
          due_date DATE NOT NULL,
          paid_date DATE,
          description TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id)
        )`,
        
        // Payments table
        `CREATE TABLE IF NOT EXISTS payments (
          id TEXT PRIMARY KEY,
          customer_id TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          invoice_id TEXT,
          amount DECIMAL(10,2) NOT NULL,
          payment_method TEXT CHECK(payment_method IN ('cash', 'mpesa', 'bank_transfer', 'card')) DEFAULT 'cash',
          reference_number TEXT,
          status TEXT CHECK(status IN ('pending', 'completed', 'failed', 'refunded')) DEFAULT 'completed',
          payment_date DATE NOT NULL,
          notes TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id),
          FOREIGN KEY (invoice_id) REFERENCES invoices(id)
        )`,
        
        // Sessions table
        `CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          customer_id TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          username TEXT NOT NULL,
          ip_address TEXT,
          mac_address TEXT,
          router_id TEXT,
          session_start DATETIME NOT NULL,
          session_end DATETIME,
          bytes_in INTEGER DEFAULT 0,
          bytes_out INTEGER DEFAULT 0,
          session_status TEXT CHECK(session_status IN ('active', 'terminated', 'expired')) DEFAULT 'active',
          termination_reason TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id),
          FOREIGN KEY (router_id) REFERENCES routers(id)
        )`,
        
        // SMS Logs table
        `CREATE TABLE IF NOT EXISTS sms_logs (
          id TEXT PRIMARY KEY,
          customer_id TEXT,
          customer_name TEXT,
          phone_number TEXT NOT NULL,
          message_type TEXT CHECK(message_type IN ('welcome', 'payment_reminder', 'service_suspended', 'service_restored', 'invoice', 'custom')) NOT NULL,
          message_content TEXT NOT NULL,
          status TEXT CHECK(status IN ('queued', 'sent', 'delivered', 'failed')) DEFAULT 'queued',
          sent_date DATETIME,
          delivery_date DATETIME,
          error_message TEXT,
          cost DECIMAL(10,4),
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id)
        )`,
        
        // Audit Logs table
        `CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT,
          performed_by TEXT NOT NULL,
          ip_address TEXT,
          user_agent TEXT,
          changes TEXT,
          description TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Automation Configs table
        `CREATE TABLE IF NOT EXISTS automation_configs (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          type TEXT CHECK(type IN ('payment_reminder', 'service_suspension', 'invoice_generation', 'session_monitoring')) NOT NULL,
          is_enabled BOOLEAN DEFAULT 1,
          trigger_condition TEXT NOT NULL,
          action_config TEXT NOT NULL,
          schedule_config TEXT,
          last_run DATETIME,
          next_run DATETIME,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Network Nodes table
        `CREATE TABLE IF NOT EXISTS network_nodes (
          id TEXT PRIMARY KEY,
          node_name TEXT NOT NULL,
          node_type TEXT CHECK(node_type IN ('router', 'switch', 'access_point', 'server')) NOT NULL,
          ip_address TEXT NOT NULL,
          location TEXT,
          status TEXT CHECK(status IN ('online', 'offline', 'warning', 'error')) DEFAULT 'offline',
          parent_node_id TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (parent_node_id) REFERENCES network_nodes(id)
        )`,
        
        // Service Plans table
        `CREATE TABLE IF NOT EXISTS service_plans (
          id TEXT PRIMARY KEY,
          plan_name TEXT NOT NULL,
          plan_type TEXT CHECK(plan_type IN ('residential', 'business', 'enterprise')) NOT NULL,
          download_speed INTEGER NOT NULL,
          upload_speed INTEGER NOT NULL,
          monthly_price DECIMAL(10,2) NOT NULL,
          setup_fee DECIMAL(10,2) DEFAULT 0,
          data_limit INTEGER,
          features TEXT,
          is_active BOOLEAN DEFAULT 1,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Tickets table
        `CREATE TABLE IF NOT EXISTS tickets (
          id TEXT PRIMARY KEY,
          ticket_number TEXT UNIQUE NOT NULL,
          customer_id TEXT,
          customer_name TEXT,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          priority TEXT CHECK(priority IN ('low', 'medium', 'high', 'urgent')) DEFAULT 'medium',
          status TEXT CHECK(status IN ('open', 'in_progress', 'resolved', 'closed')) DEFAULT 'open',
          category TEXT CHECK(category IN ('technical', 'billing', 'general', 'complaint')) DEFAULT 'general',
          assigned_to TEXT,
          resolution TEXT,
          created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          resolved_date DATETIME,
          FOREIGN KEY (customer_id) REFERENCES customers(id)
        )`
      ];
      
      let completed = 0;
      const total = tables.length;
      
      tables.forEach((sql, index) => {
        db.run(sql, (err) => {
          if (err) {
            console.error(`Error creating table ${index}:`, err);
            reject(err);
            return;
          }
          
          completed++;
          if (completed === total) {
            console.log('All database tables created successfully');
            resolve();
          }
        });
      });
    });
  });
}

function closeDatabase() {
  if (db) {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database connection closed');
      }
    });
  }
}

module.exports = {
  getDatabase,
  initDatabase,
  closeDatabase
};
