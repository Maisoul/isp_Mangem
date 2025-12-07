-- Migration for MikroTik Router Management system database schema
-- This creates all necessary tables for the MikroTik router management system

-- Create routers table (main router management table)
CREATE TABLE IF NOT EXISTS routers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    
    -- Basic router information
    name VARCHAR(255) NOT NULL,
    board_name VARCHAR(255) NULL,
    ip_address VARCHAR(45) NOT NULL,
    username VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL, -- Should be encrypted in production
    port INT DEFAULT 8728,
    
    -- Location and description
    location VARCHAR(255) NULL,
    description TEXT NULL,
    
    -- Router specifications
    model VARCHAR(255) NULL,
    version VARCHAR(100) NULL,
    architecture VARCHAR(50) NULL,
    cpu VARCHAR(255) NULL,
    
    -- Status and monitoring
    status ENUM('online', 'offline', 'maintenance', 'error') DEFAULT 'offline',
    provisioning_status ENUM('pending', 'provisioning', 'completed', 'failed') DEFAULT 'pending',
    
    -- Performance metrics
    cpu_load DECIMAL(5,2) DEFAULT 0.00,
    memory_usage DECIMAL(10,2) DEFAULT 0.00,
    total_memory BIGINT DEFAULT 0,
    free_memory BIGINT DEFAULT 0,
    uptime VARCHAR(100) NULL,
    
    -- Network information
    mac_address VARCHAR(17) NULL,
    serial_number VARCHAR(100) NULL,
    license_level VARCHAR(50) NULL,
    
    -- Remote access
    remote_winbox_port INT NULL,
    ssh_port INT DEFAULT 22,
    web_port INT DEFAULT 80,
    api_port INT DEFAULT 8728,
    
    -- Monitoring and health
    last_seen TIMESTAMP NULL,
    last_backup TIMESTAMP NULL,
    backup_status ENUM('none', 'success', 'failed') DEFAULT 'none',
    
    -- Configuration
    auto_backup BOOLEAN DEFAULT FALSE,
    backup_schedule VARCHAR(50) NULL, -- cron format
    monitoring_enabled BOOLEAN DEFAULT TRUE,
    snmp_enabled BOOLEAN DEFAULT FALSE,
    snmp_community VARCHAR(100) NULL,
    
    -- Zabbix integration
    zabbix_host_id INT NULL,
    zabbix_status ENUM('monitored', 'not_monitored', 'disabled') DEFAULT 'not_monitored',
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT NULL,
    
    -- Indexes for performance
    INDEX idx_ip_address (ip_address),
    INDEX idx_status (status),
    INDEX idx_provisioning_status (provisioning_status),
    INDEX idx_location (location),
    INDEX idx_model (model),
    INDEX idx_created_at (created_at),
    INDEX idx_last_seen (last_seen),
    INDEX idx_name (name),
    INDEX idx_board_name (board_name),
    INDEX idx_status_location (status, location),
    INDEX idx_provisioning_location (provisioning_status, location),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    
    UNIQUE KEY unique_ip_port (ip_address, port)
);

-- Create router_interfaces table for network interface management
CREATE TABLE IF NOT EXISTS router_interfaces (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    
    -- Interface details
    name VARCHAR(100) NOT NULL,
    type ENUM('ethernet', 'wireless', 'bridge', 'vlan', 'pppoe', 'vpn', 'other') DEFAULT 'ethernet',
    mac_address VARCHAR(17) NULL,
    
    -- Network configuration
    ip_address VARCHAR(45) NULL,
    netmask VARCHAR(45) NULL,
    gateway VARCHAR(45) NULL,
    
    -- Status and metrics
    status ENUM('up', 'down', 'disabled') DEFAULT 'down',
    speed VARCHAR(20) NULL, -- e.g., "1Gbps", "100Mbps"
    duplex ENUM('full', 'half', 'auto') DEFAULT 'auto',
    
    -- Traffic statistics
    rx_bytes BIGINT DEFAULT 0,
    tx_bytes BIGINT DEFAULT 0,
    rx_packets BIGINT DEFAULT 0,
    tx_packets BIGINT DEFAULT 0,
    rx_errors INT DEFAULT 0,
    tx_errors INT DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_router_id (router_id),
    INDEX idx_name (name),
    INDEX idx_type (type),
    INDEX idx_status (status),
    INDEX idx_ip_address (ip_address),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE
);

-- Create router_backups table for backup management
CREATE TABLE IF NOT EXISTS router_backups (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    
    -- Backup details
    backup_name VARCHAR(255) NOT NULL,
    backup_type ENUM('manual', 'scheduled', 'automatic') DEFAULT 'manual',
    file_path VARCHAR(500) NULL,
    file_size BIGINT NULL,
    
    -- Backup status
    status ENUM('pending', 'in_progress', 'completed', 'failed') DEFAULT 'pending',
    error_message TEXT NULL,
    
    -- Backup content
    includes_config BOOLEAN DEFAULT TRUE,
    includes_certificates BOOLEAN DEFAULT FALSE,
    includes_user_manager BOOLEAN DEFAULT FALSE,
    
    -- Metadata
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    
    INDEX idx_router_id (router_id),
    INDEX idx_backup_name (backup_name),
    INDEX idx_status (status),
    INDEX idx_backup_type (backup_type),
    INDEX idx_created_at (created_at),
    INDEX idx_router_status (router_id, status),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create router_monitoring table for monitoring history
CREATE TABLE IF NOT EXISTS router_monitoring (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    
    -- Monitoring timestamp
    monitored_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- System metrics
    cpu_load DECIMAL(5,2) DEFAULT 0.00,
    memory_usage DECIMAL(10,2) DEFAULT 0.00,
    memory_total BIGINT DEFAULT 0,
    memory_free BIGINT DEFAULT 0,
    disk_usage DECIMAL(10,2) DEFAULT 0.00,
    disk_total BIGINT DEFAULT 0,
    disk_free BIGINT DEFAULT 0,
    
    -- Network metrics
    total_interfaces INT DEFAULT 0,
    active_interfaces INT DEFAULT 0,
    total_rx_bytes BIGINT DEFAULT 0,
    total_tx_bytes BIGINT DEFAULT 0,
    
    -- Connection metrics
    active_connections INT DEFAULT 0,
    pppoe_sessions INT DEFAULT 0,
    hotspot_sessions INT DEFAULT 0,
    
    -- System status
    uptime VARCHAR(100) NULL,
    temperature DECIMAL(5,2) NULL,
    voltage DECIMAL(5,2) NULL,
    
    -- Response times
    ping_response_time DECIMAL(8,3) NULL, -- milliseconds
    api_response_time DECIMAL(8,3) NULL, -- milliseconds
    
    INDEX idx_router_id (router_id),
    INDEX idx_monitored_at (monitored_at),
    INDEX idx_router_date (router_id, monitored_at),
    INDEX idx_cpu_load (cpu_load),
    INDEX idx_memory_usage (memory_usage),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE
);

-- Create router_alerts table for alert management
CREATE TABLE IF NOT EXISTS router_alerts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    
    -- Alert details
    alert_type ENUM('cpu_high', 'memory_high', 'disk_full', 'interface_down', 'connection_lost', 'backup_failed', 'custom') NOT NULL,
    severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    
    -- Alert status
    status ENUM('active', 'acknowledged', 'resolved', 'suppressed') DEFAULT 'active',
    acknowledged_by INT NULL,
    acknowledged_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    
    -- Alert conditions
    threshold_value DECIMAL(10,2) NULL,
    current_value DECIMAL(10,2) NULL,
    
    -- Notification
    notification_sent BOOLEAN DEFAULT FALSE,
    notification_count INT DEFAULT 0,
    last_notification TIMESTAMP NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_router_id (router_id),
    INDEX idx_alert_type (alert_type),
    INDEX idx_severity (severity),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    INDEX idx_router_status (router_id, status),
    INDEX idx_router_type (router_id, alert_type),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE,
    FOREIGN KEY (acknowledged_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create router_configurations table for configuration management
CREATE TABLE IF NOT EXISTS router_configurations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    
    -- Configuration details
    config_name VARCHAR(255) NOT NULL,
    config_type ENUM('backup', 'template', 'custom') DEFAULT 'backup',
    description TEXT NULL,
    
    -- Configuration content
    config_data LONGTEXT NOT NULL, -- RouterOS configuration export
    config_hash VARCHAR(64) NULL, -- SHA-256 hash for change detection
    
    -- Version control
    version VARCHAR(50) NULL,
    is_current BOOLEAN DEFAULT FALSE,
    parent_config_id INT NULL,
    
    -- Application status
    applied_at TIMESTAMP NULL,
    applied_by INT NULL,
    application_status ENUM('pending', 'applying', 'applied', 'failed') DEFAULT 'pending',
    application_error TEXT NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_router_id (router_id),
    INDEX idx_config_name (config_name),
    INDEX idx_config_type (config_type),
    INDEX idx_is_current (is_current),
    INDEX idx_created_at (created_at),
    INDEX idx_router_current (router_id, is_current),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (applied_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (parent_config_id) REFERENCES router_configurations(id) ON DELETE SET NULL
);

-- Create router_scripts table for script management
CREATE TABLE IF NOT EXISTS router_scripts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    
    -- Script details
    name VARCHAR(255) NOT NULL,
    description TEXT NULL,
    category VARCHAR(100) NULL,
    
    -- Script content
    script_content LONGTEXT NOT NULL,
    script_type ENUM('routeros', 'bash', 'python', 'other') DEFAULT 'routeros',
    
    -- Execution settings
    timeout_seconds INT DEFAULT 30,
    requires_reboot BOOLEAN DEFAULT FALSE,
    
    -- Version and status
    version VARCHAR(50) NULL,
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Usage tracking
    execution_count INT DEFAULT 0,
    last_executed TIMESTAMP NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_category (category),
    INDEX idx_script_type (script_type),
    INDEX idx_is_active (is_active),
    INDEX idx_created_by (created_by),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create router_script_executions table for execution history
CREATE TABLE IF NOT EXISTS router_script_executions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    router_id INT NOT NULL,
    script_id INT NOT NULL,
    
    -- Execution details
    execution_status ENUM('pending', 'running', 'completed', 'failed', 'timeout') DEFAULT 'pending',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    duration_seconds INT NULL,
    
    -- Results
    output_log LONGTEXT NULL,
    error_log LONGTEXT NULL,
    exit_code INT NULL,
    
    -- Metadata
    executed_by INT NOT NULL,
    
    INDEX idx_router_id (router_id),
    INDEX idx_script_id (script_id),
    INDEX idx_execution_status (execution_status),
    INDEX idx_started_at (started_at),
    INDEX idx_executed_by (executed_by),
    INDEX idx_router_script (router_id, script_id),
    
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE,
    FOREIGN KEY (script_id) REFERENCES router_scripts(id) ON DELETE CASCADE,
    FOREIGN KEY (executed_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create views for common queries
CREATE OR REPLACE VIEW router_summary AS
SELECT 
    r.id,
    r.name,
    r.board_name,
    r.ip_address,
    r.location,
    r.model,
    r.version,
    r.status,
    r.provisioning_status,
    r.cpu_load,
    r.memory_usage,
    r.uptime,
    r.last_seen,
    r.remote_winbox_port,
    r.created_at,
    COUNT(DISTINCT ri.id) as interface_count,
    COUNT(DISTINCT rb.id) as backup_count,
    COUNT(DISTINCT ra.id) as active_alerts,
    CASE 
        WHEN r.last_seen >= DATE_SUB(NOW(), INTERVAL 5 MINUTE) THEN 'online'
        WHEN r.last_seen >= DATE_SUB(NOW(), INTERVAL 1 HOUR) THEN 'recently_online'
        ELSE 'offline'
    END as connection_status
FROM routers r
LEFT JOIN router_interfaces ri ON r.id = ri.router_id
LEFT JOIN router_backups rb ON r.id = rb.router_id AND rb.status = 'completed'
LEFT JOIN router_alerts ra ON r.id = ra.router_id AND ra.status = 'active'
GROUP BY r.id;

CREATE OR REPLACE VIEW router_performance AS
SELECT 
    r.id,
    r.name,
    r.ip_address,
    rm.monitored_at,
    rm.cpu_load,
    rm.memory_usage,
    rm.active_connections,
    rm.ping_response_time,
    rm.api_response_time,
    CASE 
        WHEN rm.cpu_load > 80 THEN 'high'
        WHEN rm.cpu_load > 60 THEN 'medium'
        ELSE 'low'
    END as cpu_status,
    CASE 
        WHEN rm.memory_usage > 80 THEN 'high'
        WHEN rm.memory_usage > 60 THEN 'medium'
        ELSE 'low'
    END as memory_status
FROM routers r
LEFT JOIN router_monitoring rm ON r.id = rm.router_id
WHERE rm.monitored_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR)
ORDER BY rm.monitored_at DESC;

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS CreateRouter(
    IN p_name VARCHAR(255),
    IN p_ip_address VARCHAR(45),
    IN p_username VARCHAR(100),
    IN p_password VARCHAR(255),
    IN p_port INT,
    IN p_location VARCHAR(255),
    IN p_created_by INT,
    OUT p_router_id INT,
    OUT p_result VARCHAR(100)
)
BEGIN
    DECLARE v_existing_count INT DEFAULT 0;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Check for existing router with same IP and port
    SELECT COUNT(*) INTO v_existing_count
    FROM routers 
    WHERE ip_address = p_ip_address AND port = p_port;
    
    IF v_existing_count > 0 THEN
        SET p_result = 'DUPLICATE_IP_PORT';
        ROLLBACK;
    ELSE
        -- Insert router record
        INSERT INTO routers (name, ip_address, username, password, port, location, created_by)
        VALUES (p_name, p_ip_address, p_username, p_password, p_port, p_location, p_created_by);
        
        SET p_router_id = LAST_INSERT_ID();
        SET p_result = 'SUCCESS';
        COMMIT;
    END IF;
END //

CREATE PROCEDURE IF NOT EXISTS UpdateRouterStatus(
    IN p_router_id INT,
    IN p_status VARCHAR(20),
    IN p_cpu_load DECIMAL(5,2),
    IN p_memory_usage DECIMAL(10,2),
    IN p_active_connections INT
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Update router status
    UPDATE routers 
    SET status = p_status,
        cpu_load = p_cpu_load,
        memory_usage = p_memory_usage,
        last_seen = NOW(),
        updated_at = NOW()
    WHERE id = p_router_id;
    
    -- Insert monitoring record
    INSERT INTO router_monitoring (
        router_id, cpu_load, memory_usage, active_connections
    ) VALUES (
        p_router_id, p_cpu_load, p_memory_usage, p_active_connections
    );
    
    COMMIT;
END //

CREATE PROCEDURE IF NOT EXISTS GetRouterStats(
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_location VARCHAR(255)
)
BEGIN
    SELECT 
        COUNT(*) as total_routers,
        COUNT(CASE WHEN status = 'online' THEN 1 END) as online_routers,
        COUNT(CASE WHEN status = 'offline' THEN 1 END) as offline_routers,
        COUNT(CASE WHEN provisioning_status = 'pending' THEN 1 END) as pending_provision,
        AVG(cpu_load) as avg_cpu_load,
        AVG(memory_usage) as avg_memory_usage,
        COUNT(CASE WHEN last_seen >= DATE_SUB(NOW(), INTERVAL 1 HOUR) THEN 1 END) as recently_active
    FROM routers
    WHERE (p_start_date IS NULL OR DATE(created_at) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(created_at) <= p_end_date)
      AND (p_location IS NULL OR location = p_location);
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS router_monitoring_after_insert
AFTER INSERT ON router_monitoring
FOR EACH ROW
BEGIN
    -- Update router with latest monitoring data
    UPDATE routers 
    SET cpu_load = NEW.cpu_load,
        memory_usage = NEW.memory_usage,
        last_seen = NEW.monitored_at,
        updated_at = NOW()
    WHERE id = NEW.router_id;
    
    -- Check for alerts
    IF NEW.cpu_load > 80 THEN
        INSERT INTO router_alerts (router_id, alert_type, severity, title, message, threshold_value, current_value)
        VALUES (NEW.router_id, 'cpu_high', 'high', 'High CPU Usage', 
                CONCAT('CPU usage is ', NEW.cpu_load, '%'), 80, NEW.cpu_load)
        ON DUPLICATE KEY UPDATE 
            current_value = NEW.cpu_load,
            updated_at = NOW();
    END IF;
    
    IF NEW.memory_usage > 80 THEN
        INSERT INTO router_alerts (router_id, alert_type, severity, title, message, threshold_value, current_value)
        VALUES (NEW.router_id, 'memory_high', 'high', 'High Memory Usage', 
                CONCAT('Memory usage is ', NEW.memory_usage, '%'), 80, NEW.memory_usage)
        ON DUPLICATE KEY UPDATE 
            current_value = NEW.memory_usage,
            updated_at = NOW();
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS router_backup_after_insert
AFTER INSERT ON router_backups
FOR EACH ROW
BEGIN
    -- Update router backup status
    IF NEW.status = 'completed' THEN
        UPDATE routers 
        SET last_backup = NEW.completed_at,
            backup_status = 'success',
            updated_at = NOW()
        WHERE id = NEW.router_id;
    ELSEIF NEW.status = 'failed' THEN
        UPDATE routers 
        SET backup_status = 'failed',
            updated_at = NOW()
        WHERE id = NEW.router_id;
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE routers 
ADD INDEX IF NOT EXISTS idx_status_provisioning (status, provisioning_status),
ADD INDEX IF NOT EXISTS idx_location_status (location, status),
ADD INDEX IF NOT EXISTS idx_model_version (model, version);

ALTER TABLE router_monitoring
ADD INDEX IF NOT EXISTS idx_router_date_cpu (router_id, monitored_at, cpu_load),
ADD INDEX IF NOT EXISTS idx_router_date_memory (router_id, monitored_at, memory_usage);

-- Insert default router scripts
INSERT IGNORE INTO router_scripts (name, description, category, script_content, created_by) VALUES
('System Info', 'Get basic system information', 'diagnostics', 
'/system resource print
/system identity print
/system clock print', 1),

('Interface Status', 'Check all interface status', 'diagnostics',
'/interface print stats', 1),

('Active Sessions', 'List all active user sessions', 'monitoring',
'/ppp active print
/ip hotspot active print', 1),

('Backup Configuration', 'Create system backup', 'maintenance',
'/system backup save name=backup-$(date)', 1),

('Reboot System', 'Safely reboot the router', 'maintenance',
'/system reboot', 1);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON routers TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_interfaces TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_backups TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_monitoring TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_alerts TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_configurations TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_scripts TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON router_script_executions TO 'app_user'@'localhost';
-- GRANT SELECT ON router_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON router_performance TO 'app_user'@'localhost';
