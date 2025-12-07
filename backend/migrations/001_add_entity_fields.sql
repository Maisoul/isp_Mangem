-- Migration: Add missing fields from entity schemas
-- This migration adds fields that were defined in the JSON entities but missing from the database schema

-- Add missing fields to customers table
ALTER TABLE customers ADD COLUMN phone_verified BOOLEAN DEFAULT 0;
ALTER TABLE customers ADD COLUMN id_proof_type TEXT CHECK(id_proof_type IN ('passport', 'national_id', 'drivers_license'));
ALTER TABLE customers ADD COLUMN id_proof_number TEXT;
ALTER TABLE customers ADD COLUMN id_proof_file_url TEXT;
ALTER TABLE customers ADD COLUMN assigned_router_id TEXT;
ALTER TABLE customers ADD COLUMN assigned_ip_address TEXT;
ALTER TABLE customers ADD COLUMN mac_address TEXT;
ALTER TABLE customers ADD COLUMN grace_period_days INTEGER DEFAULT 3;
ALTER TABLE customers ADD COLUMN sms_opt_in BOOLEAN DEFAULT 1;
ALTER TABLE customers ADD COLUMN payment_method TEXT CHECK(payment_method IN ('bank_transfer', 'mobile_money', 'credit_card', 'cash'));
ALTER TABLE customers ADD COLUMN notes TEXT;

-- Add missing fields to bandwidth_plans table
ALTER TABLE bandwidth_plans ADD COLUMN plan_code TEXT;
ALTER TABLE bandwidth_plans ADD COLUMN download_burst_mbps DECIMAL(10,2);
ALTER TABLE bandwidth_plans ADD COLUMN upload_burst_mbps DECIMAL(10,2);
ALTER TABLE bandwidth_plans ADD COLUMN burst_threshold_mbps DECIMAL(10,2);
ALTER TABLE bandwidth_plans ADD COLUMN burst_time_seconds INTEGER DEFAULT 10;
ALTER TABLE bandwidth_plans ADD COLUMN setup_fee DECIMAL(10,2) DEFAULT 0;
ALTER TABLE bandwidth_plans ADD COLUMN billing_cycle TEXT CHECK(billing_cycle IN ('monthly', 'quarterly', 'annually')) DEFAULT 'monthly';
ALTER TABLE bandwidth_plans ADD COLUMN mikrotik_queue_type TEXT CHECK(mikrotik_queue_type IN ('simple_queue', 'queue_tree', 'pcq')) DEFAULT 'simple_queue';
ALTER TABLE bandwidth_plans ADD COLUMN priority INTEGER DEFAULT 8;
ALTER TABLE bandwidth_plans ADD COLUMN features TEXT; -- JSON array

-- Rename bandwidth_plans columns to match entity schema
-- Note: SQLite doesn't support column rename, so we'll handle this in the model

-- Add missing fields to invoices table
ALTER TABLE invoices ADD COLUMN customer_phone TEXT;
ALTER TABLE invoices ADD COLUMN billing_period_start DATE;
ALTER TABLE invoices ADD COLUMN billing_period_end DATE;
ALTER TABLE invoices ADD COLUMN payment_method TEXT;
ALTER TABLE invoices ADD COLUMN payment_reference TEXT;
ALTER TABLE invoices ADD COLUMN line_items TEXT; -- JSON array
ALTER TABLE invoices ADD COLUMN is_prorated BOOLEAN DEFAULT 0;
ALTER TABLE invoices ADD COLUMN proration_days INTEGER;
ALTER TABLE invoices ADD COLUMN reminder_sent_count INTEGER DEFAULT 0;
ALTER TABLE invoices ADD COLUMN last_reminder_date DATE;

-- Add missing fields to payments table
ALTER TABLE payments ADD COLUMN payment_id TEXT;
ALTER TABLE payments ADD COLUMN invoice_number TEXT;
ALTER TABLE payments ADD COLUMN gateway_transaction_id TEXT;
ALTER TABLE payments ADD COLUMN gateway_response TEXT;
ALTER TABLE payments ADD COLUMN reconciled BOOLEAN DEFAULT 0;
ALTER TABLE payments ADD COLUMN reconciled_date DATETIME;

-- Add missing fields to routers table
ALTER TABLE routers ADD COLUMN api_port INTEGER DEFAULT 8728;
ALTER TABLE routers ADD COLUMN upstream_source TEXT CHECK(upstream_source IN ('starlink', 'fiber', 'lte', 'other')) DEFAULT 'starlink';
ALTER TABLE routers ADD COLUMN starlink_ip TEXT;
ALTER TABLE routers ADD COLUMN last_sync DATETIME;
ALTER TABLE routers ADD COLUMN connected_clients INTEGER DEFAULT 0;
ALTER TABLE routers ADD COLUMN total_bandwidth_down_mbps DECIMAL(10,2);
ALTER TABLE routers ADD COLUMN total_bandwidth_up_mbps DECIMAL(10,2);
ALTER TABLE routers ADD COLUMN cpu_load_percent DECIMAL(5,2);
ALTER TABLE routers ADD COLUMN uptime_hours DECIMAL(10,2);

-- Add missing fields to sessions table
ALTER TABLE sessions ADD COLUMN session_id TEXT;
ALTER TABLE sessions ADD COLUMN router_id TEXT;
ALTER TABLE sessions ADD COLUMN service_type TEXT CHECK(service_type IN ('pppoe', 'hotspot'));
ALTER TABLE sessions ADD COLUMN ip_address TEXT;
ALTER TABLE sessions ADD COLUMN mac_address TEXT;
ALTER TABLE sessions ADD COLUMN session_end DATETIME;
ALTER TABLE sessions ADD COLUMN duration_seconds INTEGER;
ALTER TABLE sessions ADD COLUMN bytes_uploaded INTEGER DEFAULT 0;
ALTER TABLE sessions ADD COLUMN bytes_downloaded INTEGER DEFAULT 0;
ALTER TABLE sessions ADD COLUMN total_data_mb DECIMAL(10,2);
ALTER TABLE sessions ADD COLUMN session_status TEXT CHECK(session_status IN ('active', 'terminated', 'expired')) DEFAULT 'active';
ALTER TABLE sessions ADD COLUMN disconnect_reason TEXT;
ALTER TABLE sessions ADD COLUMN bandwidth_plan TEXT;

-- Create SMS Templates table (missing from original schema)
CREATE TABLE IF NOT EXISTS sms_templates (
  id TEXT PRIMARY KEY,
  template_name TEXT NOT NULL,
  template_type TEXT CHECK(template_type IN ('reminder_7days', 'reminder_3days', 'due_date', 'overdue', 'payment_confirm', 'service_suspended', 'service_restored', 'welcome', 'otp', 'custom')) NOT NULL,
  message_template TEXT NOT NULL,
  is_active BOOLEAN DEFAULT 1,
  language TEXT DEFAULT 'en',
  created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Add missing fields to sms_logs table
ALTER TABLE sms_logs ADD COLUMN message_id TEXT;
ALTER TABLE sms_logs ADD COLUMN template_used TEXT;
ALTER TABLE sms_logs ADD COLUMN gateway_response TEXT;
ALTER TABLE sms_logs ADD COLUMN gateway_message_id TEXT;
ALTER TABLE sms_logs ADD COLUMN delivery_status TEXT;
ALTER TABLE sms_logs ADD COLUMN delivery_timestamp DATETIME;
ALTER TABLE sms_logs ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE sms_logs ADD COLUMN max_retries INTEGER DEFAULT 3;
ALTER TABLE sms_logs ADD COLUMN related_invoice_id TEXT;

-- Update audit_logs table structure to match entity schema
ALTER TABLE audit_logs ADD COLUMN timestamp DATETIME DEFAULT CURRENT_TIMESTAMP;

-- Update automation_configs table structure to match entity schema
ALTER TABLE automation_configs ADD COLUMN config_name TEXT;
ALTER TABLE automation_configs ADD COLUMN config_type TEXT CHECK(config_type IN ('billing', 'sms_reminder', 'suspension', 'payment_gateway', 'router_sync'));
ALTER TABLE automation_configs ADD COLUMN enabled BOOLEAN DEFAULT 1;
ALTER TABLE automation_configs ADD COLUMN settings TEXT; -- JSON object
ALTER TABLE automation_configs ADD COLUMN last_run DATETIME;

-- Create NetworkNode table (referenced in entities but missing)
CREATE TABLE IF NOT EXISTS network_nodes (
  id TEXT PRIMARY KEY,
  node_name TEXT NOT NULL,
  node_type TEXT CHECK(node_type IN ('router', 'switch', 'access_point', 'tower', 'fiber_node')) DEFAULT 'router',
  location TEXT,
  ip_address TEXT,
  status TEXT CHECK(status IN ('online', 'offline', 'maintenance', 'warning')) DEFAULT 'online',
  connected_customers INTEGER DEFAULT 0,
  uptime_percentage DECIMAL(5,2) DEFAULT 100,
  last_check DATETIME,
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create ServicePlan table (referenced in entities but missing)
CREATE TABLE IF NOT EXISTS service_plans (
  id TEXT PRIMARY KEY,
  plan_name TEXT NOT NULL,
  download_speed INTEGER NOT NULL,
  upload_speed INTEGER NOT NULL,
  monthly_price DECIMAL(10,2) NOT NULL,
  setup_fee DECIMAL(10,2) DEFAULT 0,
  data_limit TEXT,
  features TEXT, -- JSON array
  status TEXT CHECK(status IN ('active', 'discontinued')) DEFAULT 'active',
  description TEXT,
  created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create Ticket table (referenced in entities but missing)
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT UNIQUE NOT NULL,
  customer_id TEXT,
  customer_name TEXT,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT CHECK(priority IN ('low', 'medium', 'high', 'critical')) DEFAULT 'medium',
  status TEXT CHECK(status IN ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')) DEFAULT 'open',
  category TEXT CHECK(category IN ('technical', 'billing', 'sales', 'general')) DEFAULT 'technical',
  assigned_to TEXT,
  created_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);
