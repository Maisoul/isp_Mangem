-- Migration for Vouchers system database schema
-- This creates all necessary tables for the voucher management system

-- Create vouchers table
CREATE TABLE IF NOT EXISTS vouchers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(50) NOT NULL UNIQUE,
    package_id INT NOT NULL,
    
    -- Usage tracking
    is_used BOOLEAN DEFAULT FALSE,
    used_by INT NULL,
    used_at TIMESTAMP NULL,
    
    -- Expiration
    expires_at TIMESTAMP NULL,
    
    -- Additional information
    notes TEXT NULL,
    batch_id VARCHAR(100) NULL, -- For grouping vouchers created together
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_code (code),
    INDEX idx_package_id (package_id),
    INDEX idx_is_used (is_used),
    INDEX idx_used_by (used_by),
    INDEX idx_used_at (used_at),
    INDEX idx_expires_at (expires_at),
    INDEX idx_created_at (created_at),
    INDEX idx_batch_id (batch_id),
    INDEX idx_package_used (package_id, is_used),
    INDEX idx_expiry_status (expires_at, is_used),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE RESTRICT,
    FOREIGN KEY (used_by) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create voucher_batches table for batch management
CREATE TABLE IF NOT EXISTS voucher_batches (
    id INT PRIMARY KEY AUTO_INCREMENT,
    batch_id VARCHAR(100) NOT NULL UNIQUE,
    package_id INT NOT NULL,
    quantity INT NOT NULL,
    description TEXT NULL,
    
    -- Batch settings
    expires_at TIMESTAMP NULL,
    prefix VARCHAR(20) NULL,
    code_length INT DEFAULT 12,
    
    -- Status tracking
    vouchers_created INT DEFAULT 0,
    vouchers_used INT DEFAULT 0,
    
    -- Metadata
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_batch_id (batch_id),
    INDEX idx_package_id (package_id),
    INDEX idx_created_by (created_by),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create voucher_usage_history table for tracking usage patterns
CREATE TABLE IF NOT EXISTS voucher_usage_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    voucher_id INT NOT NULL,
    customer_id INT NOT NULL,
    
    -- Usage details
    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    location VARCHAR(255) NULL,
    
    -- Session information
    session_id VARCHAR(255) NULL,
    device_info JSON NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_voucher_id (voucher_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_redeemed_at (redeemed_at),
    INDEX idx_session_id (session_id),
    
    FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Create voucher_templates table for predefined voucher configurations
CREATE TABLE IF NOT EXISTS voucher_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Template settings
    package_id INT NOT NULL,
    code_prefix VARCHAR(20) NULL,
    code_length INT DEFAULT 12,
    default_quantity INT DEFAULT 1,
    default_expiry_days INT NULL,
    
    -- Template configuration
    auto_generate BOOLEAN DEFAULT FALSE,
    generation_schedule VARCHAR(100) NULL, -- cron expression
    max_active_vouchers INT NULL,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_package_id (package_id),
    INDEX idx_is_active (is_active),
    INDEX idx_auto_generate (auto_generate),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create voucher_redemption_logs table for detailed redemption tracking
CREATE TABLE IF NOT EXISTS voucher_redemption_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    voucher_id INT NOT NULL,
    customer_id INT NOT NULL,
    
    -- Redemption details
    redemption_method ENUM('web', 'api', 'admin', 'mobile_app') DEFAULT 'web',
    redemption_source VARCHAR(255) NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    
    -- Result
    status ENUM('success', 'failed', 'expired', 'already_used', 'invalid') NOT NULL,
    error_message TEXT NULL,
    
    -- Additional data
    metadata JSON NULL,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_voucher_id (voucher_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_status (status),
    INDEX idx_redemption_method (redemption_method),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Create voucher_statistics table for performance tracking
CREATE TABLE IF NOT EXISTS voucher_statistics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    stat_date DATE NOT NULL,
    package_id INT NULL,
    
    -- Daily statistics
    vouchers_created INT DEFAULT 0,
    vouchers_used INT DEFAULT 0,
    vouchers_expired INT DEFAULT 0,
    
    -- Usage patterns
    unique_users INT DEFAULT 0,
    redemption_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    avg_time_to_redeem INT DEFAULT 0, -- hours
    
    -- Revenue impact (if applicable)
    estimated_value DECIMAL(12,2) DEFAULT 0.00,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_date_package (stat_date, package_id),
    INDEX idx_stat_date (stat_date),
    INDEX idx_package_id (package_id),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create views for common queries
CREATE OR REPLACE VIEW voucher_summary AS
SELECT 
    v.id,
    v.code,
    v.package_id,
    v.is_used,
    v.used_by,
    v.used_at,
    v.expires_at,
    v.created_at,
    p.name as package_name,
    p.price as package_price,
    p.description as package_description,
    c.full_name as used_by_name,
    c.phone as used_by_phone,
    c.email as used_by_email,
    CASE 
        WHEN v.is_used = 1 THEN 'Used'
        WHEN v.expires_at IS NOT NULL AND v.expires_at < NOW() THEN 'Expired'
        ELSE 'Available'
    END as status
FROM vouchers v
LEFT JOIN packages p ON v.package_id = p.id
LEFT JOIN customers c ON v.used_by = c.id;

CREATE OR REPLACE VIEW daily_voucher_stats AS
SELECT 
    DATE(created_at) as voucher_date,
    COUNT(*) as total_created,
    COUNT(CASE WHEN is_used = 1 THEN 1 END) as total_used,
    COUNT(CASE WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 1 END) as total_expired,
    COUNT(CASE WHEN is_used = 0 AND (expires_at IS NULL OR expires_at > NOW()) THEN 1 END) as total_available,
    ROUND(
        (COUNT(CASE WHEN is_used = 1 THEN 1 END) / COUNT(*)) * 100, 2
    ) as usage_rate
FROM vouchers
GROUP BY DATE(created_at)
ORDER BY voucher_date DESC;

CREATE OR REPLACE VIEW package_voucher_stats AS
SELECT 
    p.id as package_id,
    p.name as package_name,
    COUNT(v.id) as total_vouchers,
    COUNT(CASE WHEN v.is_used = 1 THEN 1 END) as used_vouchers,
    COUNT(CASE WHEN v.is_used = 0 THEN 1 END) as unused_vouchers,
    COUNT(CASE WHEN v.expires_at IS NOT NULL AND v.expires_at < NOW() THEN 1 END) as expired_vouchers,
    ROUND(
        (COUNT(CASE WHEN v.is_used = 1 THEN 1 END) / NULLIF(COUNT(v.id), 0)) * 100, 2
    ) as redemption_rate
FROM packages p
LEFT JOIN vouchers v ON p.id = v.package_id
GROUP BY p.id, p.name
ORDER BY total_vouchers DESC;

-- Insert sample voucher templates
INSERT IGNORE INTO voucher_templates (name, description, package_id, code_prefix, code_length, default_quantity, default_expiry_days, created_by) 
SELECT 
    CONCAT(p.name, ' - Standard Template') as name,
    CONCAT('Standard voucher template for ', p.name, ' package') as description,
    p.id as package_id,
    UPPER(LEFT(REPLACE(p.name, ' ', ''), 3)) as code_prefix,
    12 as code_length,
    1 as default_quantity,
    30 as default_expiry_days,
    1 as created_by
FROM packages p 
WHERE p.is_active = 1
LIMIT 5;

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS GenerateVoucherBatch(
    IN p_package_id INT,
    IN p_quantity INT,
    IN p_expires_at TIMESTAMP,
    IN p_created_by INT,
    IN p_prefix VARCHAR(20),
    OUT p_batch_id VARCHAR(100)
)
BEGIN
    DECLARE v_code VARCHAR(50);
    DECLARE v_counter INT DEFAULT 0;
    DECLARE v_batch_uuid VARCHAR(100);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Generate unique batch ID
    SET v_batch_uuid = CONCAT('BATCH_', UNIX_TIMESTAMP(), '_', p_created_by);
    SET p_batch_id = v_batch_uuid;
    
    -- Create batch record
    INSERT INTO voucher_batches (batch_id, package_id, quantity, expires_at, prefix, created_by)
    VALUES (v_batch_uuid, p_package_id, p_quantity, p_expires_at, p_prefix, p_created_by);
    
    -- Generate vouchers
    WHILE v_counter < p_quantity DO
        -- Generate unique code
        SET v_code = CONCAT(
            IFNULL(p_prefix, 'VCH'),
            LPAD(FLOOR(RAND() * 999999999999), 9, '0')
        );
        
        -- Insert voucher
        INSERT INTO vouchers (code, package_id, expires_at, batch_id, created_by)
        VALUES (v_code, p_package_id, p_expires_at, v_batch_uuid, p_created_by);
        
        SET v_counter = v_counter + 1;
    END WHILE;
    
    -- Update batch with created count
    UPDATE voucher_batches 
    SET vouchers_created = p_quantity 
    WHERE batch_id = v_batch_uuid;
    
    COMMIT;
END //

CREATE PROCEDURE IF NOT EXISTS RedeemVoucher(
    IN p_code VARCHAR(50),
    IN p_customer_id INT,
    IN p_ip_address VARCHAR(45),
    IN p_user_agent TEXT,
    OUT p_result VARCHAR(100),
    OUT p_package_name VARCHAR(255)
)
BEGIN
    DECLARE v_voucher_id INT;
    DECLARE v_is_used BOOLEAN;
    DECLARE v_expires_at TIMESTAMP;
    DECLARE v_package_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Get voucher details
    SELECT id, is_used, expires_at, package_id
    INTO v_voucher_id, v_is_used, v_expires_at, v_package_id
    FROM vouchers 
    WHERE code = p_code;
    
    -- Check if voucher exists
    IF v_voucher_id IS NULL THEN
        SET p_result = 'INVALID_CODE';
        ROLLBACK;
    -- Check if already used
    ELSEIF v_is_used = 1 THEN
        SET p_result = 'ALREADY_USED';
        ROLLBACK;
    -- Check if expired
    ELSEIF v_expires_at IS NOT NULL AND v_expires_at < NOW() THEN
        SET p_result = 'EXPIRED';
        ROLLBACK;
    ELSE
        -- Redeem voucher
        UPDATE vouchers 
        SET is_used = 1, used_by = p_customer_id, used_at = NOW()
        WHERE id = v_voucher_id;
        
        -- Log redemption
        INSERT INTO voucher_redemption_logs (voucher_id, customer_id, status, ip_address, user_agent)
        VALUES (v_voucher_id, p_customer_id, 'success', p_ip_address, p_user_agent);
        
        -- Get package name
        SELECT name INTO p_package_name FROM packages WHERE id = v_package_id;
        
        SET p_result = 'SUCCESS';
        COMMIT;
    END IF;
END //

CREATE PROCEDURE IF NOT EXISTS GetVoucherStats(
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_package_id INT
)
BEGIN
    SELECT 
        COUNT(*) as total_vouchers,
        COUNT(CASE WHEN is_used = 1 THEN 1 END) as used_vouchers,
        COUNT(CASE WHEN is_used = 0 THEN 1 END) as unused_vouchers,
        COUNT(CASE WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 1 END) as expired_vouchers,
        ROUND(AVG(CASE WHEN is_used = 1 THEN TIMESTAMPDIFF(HOUR, created_at, used_at) END), 2) as avg_redemption_time_hours,
        ROUND((COUNT(CASE WHEN is_used = 1 THEN 1 END) / NULLIF(COUNT(*), 0)) * 100, 2) as redemption_rate
    FROM vouchers
    WHERE (p_start_date IS NULL OR DATE(created_at) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(created_at) <= p_end_date)
      AND (p_package_id IS NULL OR package_id = p_package_id);
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS vouchers_after_update
AFTER UPDATE ON vouchers
FOR EACH ROW
BEGIN
    -- Update batch statistics when voucher is used
    IF OLD.is_used = 0 AND NEW.is_used = 1 THEN
        UPDATE voucher_batches 
        SET vouchers_used = vouchers_used + 1
        WHERE batch_id = NEW.batch_id;
        
        -- Log usage in history table
        INSERT INTO voucher_usage_history (voucher_id, customer_id, redeemed_at)
        VALUES (NEW.id, NEW.used_by, NEW.used_at);
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS vouchers_after_insert
AFTER INSERT ON vouchers
FOR EACH ROW
BEGIN
    -- Update batch statistics when voucher is created
    IF NEW.batch_id IS NOT NULL THEN
        UPDATE voucher_batches 
        SET vouchers_created = vouchers_created + 1
        WHERE batch_id = NEW.batch_id;
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE vouchers 
ADD INDEX IF NOT EXISTS idx_code_package (code, package_id),
ADD INDEX IF NOT EXISTS idx_usage_date (is_used, used_at),
ADD INDEX IF NOT EXISTS idx_expiry_usage (expires_at, is_used);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON vouchers TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voucher_batches TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voucher_usage_history TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voucher_templates TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voucher_redemption_logs TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voucher_statistics TO 'app_user'@'localhost';
-- GRANT SELECT ON voucher_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON daily_voucher_stats TO 'app_user'@'localhost';
-- GRANT SELECT ON package_voucher_stats TO 'app_user'@'localhost';
