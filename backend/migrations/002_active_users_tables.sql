-- Migration for Active Users functionality
-- This adds columns to existing sessions table and creates related tables

-- Add new columns to existing sessions table
ALTER TABLE sessions ADD COLUMN session_id VARCHAR(255) UNIQUE;
ALTER TABLE sessions ADD COLUMN router_id INTEGER;
ALTER TABLE sessions ADD COLUMN framed_ip_address VARCHAR(45);
ALTER TABLE sessions ADD COLUMN mac_address VARCHAR(17);
ALTER TABLE sessions ADD COLUMN connection_type VARCHAR(20) DEFAULT 'hotspot' CHECK (connection_type IN ('hotspot', 'pppoe', 'static'));
ALTER TABLE sessions ADD COLUMN session_status VARCHAR(20) DEFAULT 'active' CHECK (session_status IN ('active', 'disconnected', 'expired', 'terminated'));
ALTER TABLE sessions ADD COLUMN session_start DATETIME DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE sessions ADD COLUMN session_end DATETIME NULL;
ALTER TABLE sessions ADD COLUMN session_duration INTEGER DEFAULT 0;
ALTER TABLE sessions ADD COLUMN data_used_mb DECIMAL(15,2) DEFAULT 0.00;
ALTER TABLE sessions ADD COLUMN data_upload_mb DECIMAL(15,2) DEFAULT 0.00;
ALTER TABLE sessions ADD COLUMN data_download_mb DECIMAL(15,2) DEFAULT 0.00;
ALTER TABLE sessions ADD COLUMN bandwidth_limit_mbps INTEGER DEFAULT 0;
ALTER TABLE sessions ADD COLUMN time_limit_minutes INTEGER DEFAULT 0;
ALTER TABLE sessions ADD COLUMN nas_ip_address VARCHAR(45);
ALTER TABLE sessions ADD COLUMN nas_port VARCHAR(50);
ALTER TABLE sessions ADD COLUMN calling_station_id VARCHAR(50);
ALTER TABLE sessions ADD COLUMN called_station_id VARCHAR(50);
ALTER TABLE sessions ADD COLUMN acct_session_id VARCHAR(255);
ALTER TABLE sessions ADD COLUMN acct_start_time DATETIME NULL;
ALTER TABLE sessions ADD COLUMN acct_stop_time DATETIME NULL;
ALTER TABLE sessions ADD COLUMN acct_input_octets BIGINT DEFAULT 0;
ALTER TABLE sessions ADD COLUMN acct_output_octets BIGINT DEFAULT 0;
ALTER TABLE sessions ADD COLUMN acct_input_packets BIGINT DEFAULT 0;
ALTER TABLE sessions ADD COLUMN acct_output_packets BIGINT DEFAULT 0;
ALTER TABLE sessions ADD COLUMN terminate_cause VARCHAR(100);
ALTER TABLE sessions ADD COLUMN service_type VARCHAR(50);
ALTER TABLE sessions ADD COLUMN framed_protocol VARCHAR(50);

-- Create indexes separately for SQLite (only for new columns)
CREATE INDEX IF NOT EXISTS idx_sessions_session_status ON sessions(session_status);
CREATE INDEX IF NOT EXISTS idx_sessions_router_id ON sessions(router_id);
CREATE INDEX IF NOT EXISTS idx_sessions_session_start ON sessions(session_start);
CREATE INDEX IF NOT EXISTS idx_sessions_connection_type ON sessions(connection_type);
CREATE INDEX IF NOT EXISTS idx_sessions_framed_ip ON sessions(framed_ip_address);
CREATE INDEX IF NOT EXISTS idx_sessions_acct_session_id ON sessions(acct_session_id);

-- Create session_history table for completed sessions
CREATE TABLE IF NOT EXISTS session_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id VARCHAR(255) NOT NULL,
    username VARCHAR(100) NOT NULL,
    customer_id INTEGER,
    router_id INTEGER,
    framed_ip_address VARCHAR(45),
    mac_address VARCHAR(17),
    connection_type VARCHAR(20) DEFAULT 'hotspot' CHECK (connection_type IN ('hotspot', 'pppoe', 'static')),
    session_start DATETIME NOT NULL,
    session_end DATETIME NOT NULL,
    session_duration INTEGER NOT NULL, -- in seconds
    data_used_mb DECIMAL(15,2) DEFAULT 0.00,
    data_upload_mb DECIMAL(15,2) DEFAULT 0.00,
    data_download_mb DECIMAL(15,2) DEFAULT 0.00,
    terminate_cause VARCHAR(100),
    nas_ip_address VARCHAR(45),
    acct_input_octets BIGINT DEFAULT 0,
    acct_output_octets BIGINT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE SET NULL
);

-- Create indexes for session_history
CREATE INDEX IF NOT EXISTS idx_session_history_username ON session_history(username);
CREATE INDEX IF NOT EXISTS idx_session_history_customer_id ON session_history(customer_id);
CREATE INDEX IF NOT EXISTS idx_session_history_router_id ON session_history(router_id);
CREATE INDEX IF NOT EXISTS idx_session_history_start ON session_history(session_start);
CREATE INDEX IF NOT EXISTS idx_session_history_end ON session_history(session_end);
CREATE INDEX IF NOT EXISTS idx_session_history_connection_type ON session_history(connection_type);
CREATE INDEX IF NOT EXISTS idx_session_history_created_at ON session_history(created_at);

-- Create radius_accounting table for RADIUS accounting data
CREATE TABLE IF NOT EXISTS radius_accounting (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    acct_session_id VARCHAR(255) NOT NULL,
    acct_unique_id VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) NOT NULL,
    realm VARCHAR(100),
    nas_ip_address VARCHAR(45) NOT NULL,
    nas_port_id VARCHAR(50),
    nas_port_type VARCHAR(50),
    acct_start_time DATETIME NULL,
    acct_stop_time DATETIME NULL,
    acct_session_time INTEGER DEFAULT 0,
    acct_authentic VARCHAR(50),
    connect_info VARCHAR(255),
    acct_input_octets BIGINT DEFAULT 0,
    acct_output_octets BIGINT DEFAULT 0,
    acct_input_packets BIGINT DEFAULT 0,
    acct_output_packets BIGINT DEFAULT 0,
    acct_input_gigawords INTEGER DEFAULT 0,
    acct_output_gigawords INTEGER DEFAULT 0,
    framed_ip_address VARCHAR(45),
    framed_protocol VARCHAR(50),
    service_type VARCHAR(50),
    terminate_cause VARCHAR(100),
    acct_start_delay INTEGER DEFAULT 0,
    acct_stop_delay INTEGER DEFAULT 0,
    x_ascend_session_svr_key VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for radius_accounting
CREATE INDEX IF NOT EXISTS idx_radius_acct_session_id ON radius_accounting(acct_session_id);
CREATE INDEX IF NOT EXISTS idx_radius_acct_unique_id ON radius_accounting(acct_unique_id);
CREATE INDEX IF NOT EXISTS idx_radius_username ON radius_accounting(username);
CREATE INDEX IF NOT EXISTS idx_radius_nas_ip_address ON radius_accounting(nas_ip_address);
CREATE INDEX IF NOT EXISTS idx_radius_acct_start_time ON radius_accounting(acct_start_time);
CREATE INDEX IF NOT EXISTS idx_radius_acct_stop_time ON radius_accounting(acct_stop_time);
CREATE INDEX IF NOT EXISTS idx_radius_framed_ip ON radius_accounting(framed_ip_address);

-- Create online_users view for easy querying (SQLite compatible)
CREATE VIEW IF NOT EXISTS online_users AS
SELECT 
    s.id,
    s.session_id,
    s.username,
    s.customer_id,
    s.router_id,
    s.framed_ip_address,
    s.mac_address,
    s.connection_type,
    s.session_start,
    s.session_duration,
    s.data_used_mb,
    c.full_name as customer_name,
    c.email as customer_email,
    c.phone as customer_phone,
    c.account_number,
    c.bandwidth_plan_name,
    r.board_name as router_name,
    r.name as router_display_name,
    r.ip_address as router_ip,
    (strftime('%s', 'now') - strftime('%s', s.session_start)) as current_session_duration
FROM sessions s
LEFT JOIN customers c ON s.customer_id = c.id
LEFT JOIN routers r ON s.router_id = r.id
WHERE s.session_status = 'active';

-- Create session_stats view for dashboard statistics (SQLite compatible)
CREATE VIEW IF NOT EXISTS session_stats AS
SELECT 
    COUNT(*) as total_active_sessions,
    COUNT(CASE WHEN connection_type = 'hotspot' THEN 1 END) as hotspot_sessions,
    COUNT(CASE WHEN connection_type = 'pppoe' THEN 1 END) as pppoe_sessions,
    COUNT(CASE WHEN connection_type = 'static' THEN 1 END) as static_sessions,
    SUM(data_used_mb) as total_data_used_mb,
    AVG(strftime('%s', 'now') - strftime('%s', session_start)) as avg_session_duration_seconds,
    MAX(strftime('%s', 'now') - strftime('%s', session_start)) as max_session_duration_seconds,
    MIN(session_start) as earliest_session_start,
    COUNT(DISTINCT customer_id) as unique_customers_online,
    COUNT(DISTINCT router_id) as routers_with_active_sessions
FROM sessions 
WHERE session_status = 'active';

-- Create trigger for updating timestamps (SQLite equivalent of ON UPDATE CURRENT_TIMESTAMP)
CREATE TRIGGER IF NOT EXISTS update_sessions_timestamp 
    AFTER UPDATE ON sessions
    FOR EACH ROW
BEGIN
    UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_radius_accounting_timestamp 
    AFTER UPDATE ON radius_accounting
    FOR EACH ROW
BEGIN
    UPDATE radius_accounting SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

-- Insert some sample data for testing (optional)
INSERT OR IGNORE INTO sessions (session_id, username, customer_id, router_id, framed_ip_address, connection_type, session_status, data_used_mb) VALUES
('sess_001', 'testuser1', 1, 1, '192.168.1.100', 'hotspot', 'active', 150.50),
('sess_002', 'testuser2', 2, 1, '192.168.1.101', 'pppoe', 'active', 89.25),
('sess_003', 'testuser3', 3, 2, '192.168.1.102', 'hotspot', 'active', 45.75);
