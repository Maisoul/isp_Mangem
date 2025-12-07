-- Migration for Users/Customers table schema update
-- This adds all necessary fields for the Filament-style Users page

-- First, let's ensure the customers table exists with all required fields
CREATE TABLE IF NOT EXISTS customers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255),
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    address TEXT,
    connection_type ENUM('hotspot', 'pppoe', 'static') DEFAULT 'hotspot',
    status ENUM('active', 'suspended', 'pending_activation', 'disconnected', 'expired') DEFAULT 'active',
    account_number VARCHAR(50) UNIQUE,
    package_id INT,
    bandwidth_plan_name VARCHAR(100),
    expiry_date DATETIME NULL,
    last_online DATETIME NULL,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,
    notes TEXT,
    
    -- Billing related fields
    billing_cycle ENUM('monthly', 'quarterly', 'semi_annual', 'annual') DEFAULT 'monthly',
    billing_day INT DEFAULT 1,
    credit_limit DECIMAL(10,2) DEFAULT 0.00,
    current_balance DECIMAL(10,2) DEFAULT 0.00,
    
    -- Technical fields
    static_ip VARCHAR(45),
    mac_address VARCHAR(17),
    router_id INT,
    nas_port VARCHAR(50),
    
    -- Profile fields
    date_of_birth DATE,
    id_number VARCHAR(50),
    emergency_contact VARCHAR(255),
    emergency_phone VARCHAR(20),
    
    -- Service fields
    service_start_date DATE,
    service_end_date DATE,
    installation_date DATE,
    installation_address TEXT,
    
    -- Flags
    is_vip BOOLEAN DEFAULT FALSE,
    auto_renew BOOLEAN DEFAULT TRUE,
    send_notifications BOOLEAN DEFAULT TRUE,
    send_sms BOOLEAN DEFAULT TRUE,
    send_email BOOLEAN DEFAULT TRUE,
    
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_phone (phone),
    INDEX idx_status (status),
    INDEX idx_connection_type (connection_type),
    INDEX idx_account_number (account_number),
    INDEX idx_package_id (package_id),
    INDEX idx_expiry_date (expiry_date),
    INDEX idx_last_online (last_online),
    INDEX idx_created_date (created_date),
    INDEX idx_router_id (router_id),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE SET NULL,
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Add missing columns to existing customers table if they don't exist
ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS connection_type ENUM('hotspot', 'pppoe', 'static') DEFAULT 'hotspot' AFTER phone,
ADD COLUMN IF NOT EXISTS account_number VARCHAR(50) UNIQUE AFTER status,
ADD COLUMN IF NOT EXISTS package_id INT AFTER account_number,
ADD COLUMN IF NOT EXISTS bandwidth_plan_name VARCHAR(100) AFTER package_id,
ADD COLUMN IF NOT EXISTS expiry_date DATETIME NULL AFTER bandwidth_plan_name,
ADD COLUMN IF NOT EXISTS last_online DATETIME NULL AFTER expiry_date,
ADD COLUMN IF NOT EXISTS created_by INT AFTER updated_date,
ADD COLUMN IF NOT EXISTS notes TEXT AFTER created_by,
ADD COLUMN IF NOT EXISTS billing_cycle ENUM('monthly', 'quarterly', 'semi_annual', 'annual') DEFAULT 'monthly' AFTER notes,
ADD COLUMN IF NOT EXISTS billing_day INT DEFAULT 1 AFTER billing_cycle,
ADD COLUMN IF NOT EXISTS credit_limit DECIMAL(10,2) DEFAULT 0.00 AFTER billing_day,
ADD COLUMN IF NOT EXISTS current_balance DECIMAL(10,2) DEFAULT 0.00 AFTER credit_limit,
ADD COLUMN IF NOT EXISTS static_ip VARCHAR(45) AFTER current_balance,
ADD COLUMN IF NOT EXISTS mac_address VARCHAR(17) AFTER static_ip,
ADD COLUMN IF NOT EXISTS router_id INT AFTER mac_address,
ADD COLUMN IF NOT EXISTS nas_port VARCHAR(50) AFTER router_id,
ADD COLUMN IF NOT EXISTS date_of_birth DATE AFTER nas_port,
ADD COLUMN IF NOT EXISTS id_number VARCHAR(50) AFTER date_of_birth,
ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(255) AFTER id_number,
ADD COLUMN IF NOT EXISTS emergency_phone VARCHAR(20) AFTER emergency_contact,
ADD COLUMN IF NOT EXISTS service_start_date DATE AFTER emergency_phone,
ADD COLUMN IF NOT EXISTS service_end_date DATE AFTER service_start_date,
ADD COLUMN IF NOT EXISTS installation_date DATE AFTER service_end_date,
ADD COLUMN IF NOT EXISTS installation_address TEXT AFTER installation_date,
ADD COLUMN IF NOT EXISTS is_vip BOOLEAN DEFAULT FALSE AFTER installation_address,
ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN DEFAULT TRUE AFTER is_vip,
ADD COLUMN IF NOT EXISTS send_notifications BOOLEAN DEFAULT TRUE AFTER auto_renew,
ADD COLUMN IF NOT EXISTS send_sms BOOLEAN DEFAULT TRUE AFTER send_notifications,
ADD COLUMN IF NOT EXISTS send_email BOOLEAN DEFAULT TRUE AFTER send_sms;

-- Create packages table if it doesn't exist
CREATE TABLE IF NOT EXISTS packages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    bandwidth_up INT NOT NULL, -- in Mbps
    bandwidth_down INT NOT NULL, -- in Mbps
    data_limit_gb INT DEFAULT NULL, -- NULL for unlimited
    validity_days INT DEFAULT 30,
    connection_type ENUM('hotspot', 'pppoe', 'static') DEFAULT 'hotspot',
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_connection_type (connection_type),
    INDEX idx_status (status)
);

-- Create user_sessions table for tracking login sessions (different from network sessions)
CREATE TABLE IF NOT EXISTS user_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    login_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    logout_time TIMESTAMP NULL,
    is_active BOOLEAN DEFAULT TRUE,
    
    INDEX idx_customer_id (customer_id),
    INDEX idx_session_token (session_token),
    INDEX idx_login_time (login_time),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Create user_preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL UNIQUE,
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'UTC',
    date_format VARCHAR(20) DEFAULT 'Y-m-d',
    time_format VARCHAR(10) DEFAULT '24h',
    notifications_email BOOLEAN DEFAULT TRUE,
    notifications_sms BOOLEAN DEFAULT TRUE,
    notifications_push BOOLEAN DEFAULT TRUE,
    theme VARCHAR(20) DEFAULT 'light',
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Create user_groups table for organizing users
CREATE TABLE IF NOT EXISTS user_groups (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    color VARCHAR(7) DEFAULT '#3B82F6', -- Hex color code
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    
    INDEX idx_name (name),
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create user_group_members table for many-to-many relationship
CREATE TABLE IF NOT EXISTS user_group_members (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    group_id INT NOT NULL,
    added_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    added_by INT,
    
    UNIQUE KEY unique_member (customer_id, group_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_group_id (group_id),
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (group_id) REFERENCES user_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (added_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create user_tags table for flexible tagging system
CREATE TABLE IF NOT EXISTS user_tags (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#6B7280',
    description TEXT,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_name (name)
);

-- Create user_tag_assignments table
CREATE TABLE IF NOT EXISTS user_tag_assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    tag_id INT NOT NULL,
    assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    assigned_by INT,
    
    UNIQUE KEY unique_assignment (customer_id, tag_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_tag_id (tag_id),
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES user_tags(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Add foreign key constraints if they don't exist
ALTER TABLE customers 
ADD CONSTRAINT IF NOT EXISTS fk_customers_package 
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE SET NULL,
ADD CONSTRAINT IF NOT EXISTS fk_customers_router 
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE SET NULL,
ADD CONSTRAINT IF NOT EXISTS fk_customers_created_by 
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL;

-- Add indexes for better performance
ALTER TABLE customers 
ADD INDEX IF NOT EXISTS idx_connection_type (connection_type),
ADD INDEX IF NOT EXISTS idx_package_id (package_id),
ADD INDEX IF NOT EXISTS idx_expiry_date (expiry_date),
ADD INDEX IF NOT EXISTS idx_last_online (last_online),
ADD INDEX IF NOT EXISTS idx_router_id (router_id),
ADD INDEX IF NOT EXISTS idx_account_number (account_number),
ADD INDEX IF NOT EXISTS idx_status_connection (status, connection_type),
ADD INDEX IF NOT EXISTS idx_expiry_status (expiry_date, status);

-- Create views for common queries
CREATE OR REPLACE VIEW active_users AS
SELECT 
    c.*,
    p.name as package_name,
    p.price as package_price,
    p.bandwidth_up,
    p.bandwidth_down,
    r.board_name as router_name,
    CASE 
        WHEN c.expiry_date IS NOT NULL AND c.expiry_date < NOW() THEN 1
        ELSE 0
    END as is_expired,
    CASE 
        WHEN c.last_online IS NULL OR c.last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE) THEN 1
        ELSE 0
    END as is_offline,
    DATEDIFF(c.expiry_date, NOW()) as days_until_expiry
FROM customers c
LEFT JOIN packages p ON c.package_id = p.id
LEFT JOIN routers r ON c.router_id = r.id
WHERE c.status = 'active';

CREATE OR REPLACE VIEW user_statistics AS
SELECT 
    COUNT(*) as total_users,
    COUNT(CASE WHEN status = 'active' THEN 1 END) as active_users,
    COUNT(CASE WHEN status = 'suspended' THEN 1 END) as suspended_users,
    COUNT(CASE WHEN status = 'pending_activation' THEN 1 END) as pending_users,
    COUNT(CASE WHEN status = 'disconnected' THEN 1 END) as disconnected_users,
    COUNT(CASE WHEN connection_type = 'hotspot' THEN 1 END) as hotspot_users,
    COUNT(CASE WHEN connection_type = 'pppoe' THEN 1 END) as pppoe_users,
    COUNT(CASE WHEN connection_type = 'static' THEN 1 END) as static_users,
    COUNT(CASE WHEN expiry_date IS NOT NULL AND expiry_date < NOW() THEN 1 END) as expired_users,
    COUNT(CASE WHEN last_online IS NULL OR last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE) THEN 1 END) as offline_users,
    COUNT(CASE WHEN expiry_date IS NOT NULL THEN 1 END) as users_with_expiry,
    AVG(current_balance) as avg_balance,
    SUM(current_balance) as total_balance
FROM customers;

-- Insert some default packages if they don't exist
INSERT IGNORE INTO packages (name, description, price, bandwidth_up, bandwidth_down, connection_type) VALUES
('Basic Hotspot', 'Basic internet package for hotspot users', 500.00, 2, 5, 'hotspot'),
('Premium Hotspot', 'Premium internet package for hotspot users', 1000.00, 5, 10, 'hotspot'),
('Basic PPPoE', 'Basic internet package for PPPoE users', 750.00, 3, 7, 'pppoe'),
('Premium PPPoE', 'Premium internet package for PPPoE users', 1500.00, 10, 20, 'pppoe'),
('Enterprise Static', 'Enterprise package with static IP', 2500.00, 20, 50, 'static');

-- Insert some default user groups
INSERT IGNORE INTO user_groups (name, description, color) VALUES
('VIP Customers', 'High-value customers with priority support', '#F59E0B'),
('New Customers', 'Recently registered customers', '#10B981'),
('Overdue Payments', 'Customers with overdue payments', '#EF4444'),
('Technical Issues', 'Customers experiencing technical problems', '#8B5CF6'),
('Corporate Clients', 'Business and corporate customers', '#3B82F6');

-- Insert some default tags
INSERT IGNORE INTO user_tags (name, color, description) VALUES
('VIP', '#F59E0B', 'VIP customer'),
('New', '#10B981', 'New customer'),
('Overdue', '#EF4444', 'Overdue payment'),
('Support', '#8B5CF6', 'Requires support'),
('Corporate', '#3B82F6', 'Corporate client'),
('Loyal', '#EC4899', 'Long-term loyal customer'),
('High-Usage', '#F97316', 'High bandwidth usage'),
('Low-Usage', '#6B7280', 'Low bandwidth usage');

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS GetUsersByConnectionType(IN conn_type VARCHAR(20))
BEGIN
    SELECT * FROM customers 
    WHERE connection_type = conn_type 
    ORDER BY created_date DESC;
END //

CREATE PROCEDURE IF NOT EXISTS GetExpiredUsers()
BEGIN
    SELECT * FROM customers 
    WHERE expiry_date IS NOT NULL 
    AND expiry_date < NOW() 
    AND status = 'active'
    ORDER BY expiry_date ASC;
END //

CREATE PROCEDURE IF NOT EXISTS GetOfflineUsers()
BEGIN
    SELECT * FROM customers 
    WHERE (last_online IS NULL OR last_online < DATE_SUB(NOW(), INTERVAL 30 MINUTE))
    AND status = 'active'
    ORDER BY last_online ASC;
END //

CREATE PROCEDURE IF NOT EXISTS UpdateUserLastOnline(IN user_id INT)
BEGIN
    UPDATE customers 
    SET last_online = NOW() 
    WHERE id = user_id;
END //

DELIMITER ;

-- Create triggers for audit logging
DELIMITER //

CREATE TRIGGER IF NOT EXISTS customers_after_insert
AFTER INSERT ON customers
FOR EACH ROW
BEGIN
    INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id, 
        details, created_at
    ) VALUES (
        NEW.created_by, 'create', 'customer', NEW.id,
        JSON_OBJECT(
            'username', NEW.username,
            'full_name', NEW.full_name,
            'connection_type', NEW.connection_type,
            'status', NEW.status
        ),
        NOW()
    );
END //

CREATE TRIGGER IF NOT EXISTS customers_after_update
AFTER UPDATE ON customers
FOR EACH ROW
BEGIN
    INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id,
        details, created_at
    ) VALUES (
        NEW.created_by, 'update', 'customer', NEW.id,
        JSON_OBJECT(
            'old_status', OLD.status,
            'new_status', NEW.status,
            'old_package_id', OLD.package_id,
            'new_package_id', NEW.package_id
        ),
        NOW()
    );
END //

CREATE TRIGGER IF NOT EXISTS customers_after_delete
AFTER DELETE ON customers
FOR EACH ROW
BEGIN
    INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id,
        details, created_at
    ) VALUES (
        OLD.created_by, 'delete', 'customer', OLD.id,
        JSON_OBJECT(
            'username', OLD.username,
            'full_name', OLD.full_name
        ),
        NOW()
    );
END //

DELIMITER ;

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON customers TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON packages TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_sessions TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_preferences TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_groups TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_group_members TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_tags TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON user_tag_assignments TO 'app_user'@'localhost';
-- GRANT SELECT ON active_users TO 'app_user'@'localhost';
-- GRANT SELECT ON user_statistics TO 'app_user'@'localhost';
