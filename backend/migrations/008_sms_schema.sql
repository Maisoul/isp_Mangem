-- Migration for SMS system database schema
-- This creates all necessary tables for the SMS management system

-- Create sms_logs table (main SMS tracking table)
CREATE TABLE IF NOT EXISTS sms_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    customer_id INT NULL,
    template_id INT NULL,
    
    -- Message details
    phone VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    
    -- Delivery tracking
    delivered BOOLEAN DEFAULT FALSE,
    delivery_status ENUM('pending', 'sent', 'delivered', 'failed', 'expired') DEFAULT 'pending',
    delivery_report TEXT NULL,
    gateway_response JSON NULL,
    
    -- Cost and billing
    cost DECIMAL(10,2) DEFAULT 0.00,
    
    -- Retry mechanism
    retry_count INT DEFAULT 0,
    max_retries INT DEFAULT 3,
    
    -- Scheduling
    scheduled_at TIMESTAMP NULL,
    sent_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_user_id (user_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_template_id (template_id),
    INDEX idx_phone (phone),
    INDEX idx_delivered (delivered),
    INDEX idx_delivery_status (delivery_status),
    INDEX idx_created_at (created_at),
    INDEX idx_sent_at (sent_at),
    INDEX idx_scheduled_at (scheduled_at),
    INDEX idx_phone_delivered (phone, delivered),
    INDEX idx_user_delivered (user_id, delivered),
    INDEX idx_status_created (delivery_status, created_at),
    
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (template_id) REFERENCES sms_templates(id) ON DELETE SET NULL
);

-- Create sms_templates table for reusable message templates
CREATE TABLE IF NOT EXISTS sms_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Template content
    subject VARCHAR(255) NULL,
    message TEXT NOT NULL,
    
    -- Template variables (JSON array of variable names)
    variables JSON NULL,
    
    -- Template settings
    is_active BOOLEAN DEFAULT TRUE,
    category VARCHAR(100) NULL,
    
    -- Usage tracking
    usage_count INT DEFAULT 0,
    last_used_at TIMESTAMP NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_category (category),
    INDEX idx_is_active (is_active),
    INDEX idx_created_by (created_by),
    INDEX idx_last_used (last_used_at),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create sms_gateways table for SMS provider configurations
CREATE TABLE IF NOT EXISTS sms_gateways (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    provider VARCHAR(100) NOT NULL, -- 'africastalking', 'twilio', 'nexmo', etc.
    
    -- Gateway configuration
    api_key VARCHAR(500) NULL,
    api_secret VARCHAR(500) NULL,
    sender_id VARCHAR(50) NULL,
    base_url VARCHAR(500) NULL,
    
    -- Settings
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    priority INT DEFAULT 1,
    
    -- Rate limiting
    rate_limit_per_minute INT DEFAULT 100,
    rate_limit_per_hour INT DEFAULT 1000,
    rate_limit_per_day INT DEFAULT 10000,
    
    -- Cost settings
    cost_per_sms DECIMAL(10,4) DEFAULT 1.0000,
    currency VARCHAR(3) DEFAULT 'KES',
    
    -- Status tracking
    last_used_at TIMESTAMP NULL,
    total_sent INT DEFAULT 0,
    total_delivered INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_provider (provider),
    INDEX idx_is_active (is_active),
    INDEX idx_is_default (is_default),
    INDEX idx_priority (priority),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create sms_campaigns table for bulk SMS campaigns
CREATE TABLE IF NOT EXISTS sms_campaigns (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Campaign content
    template_id INT NULL,
    message TEXT NOT NULL,
    
    -- Targeting
    target_type ENUM('all_customers', 'specific_customers', 'customer_group', 'phone_list') DEFAULT 'all_customers',
    target_criteria JSON NULL, -- Store filtering criteria
    
    -- Scheduling
    scheduled_at TIMESTAMP NULL,
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    
    -- Status
    status ENUM('draft', 'scheduled', 'running', 'completed', 'cancelled', 'failed') DEFAULT 'draft',
    
    -- Statistics
    total_recipients INT DEFAULT 0,
    total_sent INT DEFAULT 0,
    total_delivered INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    total_cost DECIMAL(12,2) DEFAULT 0.00,
    
    -- Settings
    gateway_id INT NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_status (status),
    INDEX idx_scheduled_at (scheduled_at),
    INDEX idx_created_by (created_by),
    INDEX idx_target_type (target_type),
    
    FOREIGN KEY (template_id) REFERENCES sms_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (gateway_id) REFERENCES sms_gateways(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create sms_campaign_recipients table for campaign targeting
CREATE TABLE IF NOT EXISTS sms_campaign_recipients (
    id INT PRIMARY KEY AUTO_INCREMENT,
    campaign_id INT NOT NULL,
    customer_id INT NULL,
    phone VARCHAR(20) NOT NULL,
    
    -- Personalization data
    variables JSON NULL,
    
    -- Delivery tracking
    sms_log_id INT NULL,
    status ENUM('pending', 'sent', 'delivered', 'failed') DEFAULT 'pending',
    sent_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    
    -- Error tracking
    error_message TEXT NULL,
    retry_count INT DEFAULT 0,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_campaign_id (campaign_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_phone (phone),
    INDEX idx_status (status),
    INDEX idx_sms_log_id (sms_log_id),
    
    FOREIGN KEY (campaign_id) REFERENCES sms_campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (sms_log_id) REFERENCES sms_logs(id) ON DELETE SET NULL
);

-- Create sms_blacklist table for blocked phone numbers
CREATE TABLE IF NOT EXISTS sms_blacklist (
    id INT PRIMARY KEY AUTO_INCREMENT,
    phone VARCHAR(20) NOT NULL UNIQUE,
    reason ENUM('user_request', 'bounce', 'complaint', 'admin_block') DEFAULT 'user_request',
    notes TEXT NULL,
    
    -- Metadata
    blocked_by INT NULL,
    blocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_phone (phone),
    INDEX idx_reason (reason),
    INDEX idx_blocked_at (blocked_at),
    
    FOREIGN KEY (blocked_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create sms_statistics table for daily/monthly stats
CREATE TABLE IF NOT EXISTS sms_statistics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    stat_date DATE NOT NULL,
    gateway_id INT NULL,
    user_id INT NULL,
    
    -- Daily statistics
    total_sent INT DEFAULT 0,
    total_delivered INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    total_cost DECIMAL(12,2) DEFAULT 0.00,
    
    -- Performance metrics
    delivery_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    avg_delivery_time INT DEFAULT 0, -- seconds
    
    -- Cost analysis
    cost_per_sms DECIMAL(10,4) DEFAULT 0.0000,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_date_gateway_user (stat_date, gateway_id, user_id),
    INDEX idx_stat_date (stat_date),
    INDEX idx_gateway_id (gateway_id),
    INDEX idx_user_id (user_id),
    
    FOREIGN KEY (gateway_id) REFERENCES sms_gateways(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

-- Create views for common queries
CREATE OR REPLACE VIEW sms_summary AS
SELECT 
    s.id,
    s.phone,
    s.message,
    s.delivered,
    s.delivery_status,
    s.cost,
    s.created_at,
    s.sent_at,
    s.delivered_at,
    u.name as user_name,
    c.full_name as customer_name,
    c.email as customer_email,
    t.name as template_name,
    g.name as gateway_name
FROM sms_logs s
LEFT JOIN admin_users u ON s.user_id = u.id
LEFT JOIN customers c ON s.customer_id = c.id
LEFT JOIN sms_templates t ON s.template_id = t.id
LEFT JOIN sms_gateways g ON s.gateway_id = g.id;

CREATE OR REPLACE VIEW daily_sms_stats AS
SELECT 
    DATE(created_at) as sms_date,
    COUNT(*) as total_sent,
    COUNT(CASE WHEN delivered = 1 THEN 1 END) as total_delivered,
    COUNT(CASE WHEN delivered = 0 THEN 1 END) as total_failed,
    SUM(cost) as total_cost,
    ROUND(
        (COUNT(CASE WHEN delivered = 1 THEN 1 END) / COUNT(*)) * 100, 2
    ) as delivery_rate,
    ROUND(AVG(cost), 4) as avg_cost_per_sms
FROM sms_logs
GROUP BY DATE(created_at)
ORDER BY sms_date DESC;

CREATE OR REPLACE VIEW user_sms_stats AS
SELECT 
    u.id as user_id,
    u.name as user_name,
    COUNT(s.id) as total_sms,
    COUNT(CASE WHEN s.delivered = 1 THEN 1 END) as delivered_sms,
    COUNT(CASE WHEN s.delivered = 0 THEN 1 END) as failed_sms,
    SUM(s.cost) as total_cost,
    ROUND(
        (COUNT(CASE WHEN s.delivered = 1 THEN 1 END) / NULLIF(COUNT(s.id), 0)) * 100, 2
    ) as delivery_rate
FROM admin_users u
LEFT JOIN sms_logs s ON u.id = s.user_id
GROUP BY u.id, u.name
ORDER BY total_sms DESC;

-- Insert default SMS templates
INSERT IGNORE INTO sms_templates (name, description, message, category, variables, created_by) VALUES
('Welcome Message', 'Welcome message for new customers', 'Welcome to {{company_name}}! Your account has been created. Username: {{username}}, Password: {{password}}', 'onboarding', JSON_ARRAY('company_name', 'username', 'password'), 1),
('Payment Reminder', 'Reminder for pending payments', 'Dear {{customer_name}}, your payment of KES {{amount}} is due on {{due_date}}. Please pay to avoid service interruption.', 'billing', JSON_ARRAY('customer_name', 'amount', 'due_date'), 1),
('Service Suspension', 'Service suspension notification', 'Dear {{customer_name}}, your internet service has been suspended due to non-payment. Please contact us to restore service.', 'billing', JSON_ARRAY('customer_name'), 1),
('Payment Confirmation', 'Payment received confirmation', 'Thank you {{customer_name}}! We have received your payment of KES {{amount}}. Receipt: {{receipt_number}}', 'billing', JSON_ARRAY('customer_name', 'amount', 'receipt_number'), 1),
('Service Activation', 'Service activation notification', 'Dear {{customer_name}}, your internet service is now active. Package: {{package_name}}, Speed: {{speed}}', 'service', JSON_ARRAY('customer_name', 'package_name', 'speed'), 1);

-- Insert default SMS gateway (simulation)
INSERT IGNORE INTO sms_gateways (name, provider, sender_id, is_active, is_default, cost_per_sms, created_by) VALUES
('Simulation Gateway', 'simulation', 'ATHILINK', 1, 1, 1.0000, 1);

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS SendSMS(
    IN p_user_id INT,
    IN p_phone VARCHAR(20),
    IN p_message TEXT,
    IN p_customer_id INT,
    IN p_template_id INT,
    OUT p_sms_id INT,
    OUT p_result VARCHAR(100)
)
BEGIN
    DECLARE v_cost DECIMAL(10,2) DEFAULT 1.00;
    DECLARE v_gateway_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Get default gateway
    SELECT id INTO v_gateway_id FROM sms_gateways WHERE is_default = 1 AND is_active = 1 LIMIT 1;
    
    -- Insert SMS log
    INSERT INTO sms_logs (user_id, phone, message, customer_id, template_id, cost, gateway_id)
    VALUES (p_user_id, p_phone, p_message, p_customer_id, p_template_id, v_cost, v_gateway_id);
    
    SET p_sms_id = LAST_INSERT_ID();
    
    -- Simulate sending (90% success rate)
    IF RAND() > 0.1 THEN
        UPDATE sms_logs 
        SET delivered = 1, delivery_status = 'delivered', sent_at = NOW(), delivered_at = NOW()
        WHERE id = p_sms_id;
        SET p_result = 'DELIVERED';
    ELSE
        UPDATE sms_logs 
        SET delivered = 0, delivery_status = 'failed', sent_at = NOW()
        WHERE id = p_sms_id;
        SET p_result = 'FAILED';
    END IF;
    
    -- Update template usage count
    IF p_template_id IS NOT NULL THEN
        UPDATE sms_templates 
        SET usage_count = usage_count + 1, last_used_at = NOW()
        WHERE id = p_template_id;
    END IF;
    
    -- Update gateway statistics
    UPDATE sms_gateways 
    SET total_sent = total_sent + 1,
        total_delivered = total_delivered + (CASE WHEN p_result = 'DELIVERED' THEN 1 ELSE 0 END),
        total_failed = total_failed + (CASE WHEN p_result = 'FAILED' THEN 1 ELSE 0 END),
        last_used_at = NOW()
    WHERE id = v_gateway_id;
    
    COMMIT;
END //

CREATE PROCEDURE IF NOT EXISTS GetSMSStats(
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_user_id INT
)
BEGIN
    SELECT 
        COUNT(*) as total_sms,
        COUNT(CASE WHEN delivered = 1 THEN 1 END) as delivered_sms,
        COUNT(CASE WHEN delivered = 0 THEN 1 END) as failed_sms,
        SUM(cost) as total_cost,
        ROUND(AVG(CASE WHEN delivered = 1 THEN TIMESTAMPDIFF(SECOND, created_at, delivered_at) END), 2) as avg_delivery_time_seconds,
        ROUND((COUNT(CASE WHEN delivered = 1 THEN 1 END) / NULLIF(COUNT(*), 0)) * 100, 2) as delivery_rate
    FROM sms_logs
    WHERE (p_start_date IS NULL OR DATE(created_at) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(created_at) <= p_end_date)
      AND (p_user_id IS NULL OR user_id = p_user_id);
END //

CREATE PROCEDURE IF NOT EXISTS ProcessSMSQueue()
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE v_sms_id INT;
    DECLARE v_phone VARCHAR(20);
    DECLARE v_message TEXT;
    DECLARE v_gateway_id INT;
    
    DECLARE sms_cursor CURSOR FOR 
        SELECT id, phone, message, gateway_id
        FROM sms_logs 
        WHERE delivery_status = 'pending' 
          AND (scheduled_at IS NULL OR scheduled_at <= NOW())
          AND retry_count < max_retries
        ORDER BY created_at ASC
        LIMIT 100;
    
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;
    
    OPEN sms_cursor;
    
    read_loop: LOOP
        FETCH sms_cursor INTO v_sms_id, v_phone, v_message, v_gateway_id;
        IF done THEN
            LEAVE read_loop;
        END IF;
        
        -- Simulate sending (85% success rate for queued messages)
        IF RAND() > 0.15 THEN
            UPDATE sms_logs 
            SET delivered = 1, delivery_status = 'delivered', 
                sent_at = NOW(), delivered_at = NOW(), updated_at = NOW()
            WHERE id = v_sms_id;
        ELSE
            UPDATE sms_logs 
            SET delivered = 0, delivery_status = 'failed', 
                sent_at = NOW(), retry_count = retry_count + 1, updated_at = NOW()
            WHERE id = v_sms_id;
        END IF;
        
    END LOOP;
    
    CLOSE sms_cursor;
    
    -- Return processed count
    SELECT ROW_COUNT() as processed_count;
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS sms_logs_after_update
AFTER UPDATE ON sms_logs
FOR EACH ROW
BEGIN
    -- Update daily statistics
    IF OLD.delivery_status != NEW.delivery_status THEN
        INSERT INTO sms_statistics (stat_date, gateway_id, user_id, total_sent, total_delivered, total_failed, total_cost)
        VALUES (CURDATE(), NEW.gateway_id, NEW.user_id, 
                CASE WHEN NEW.delivery_status != 'pending' THEN 1 ELSE 0 END,
                CASE WHEN NEW.delivered = 1 THEN 1 ELSE 0 END,
                CASE WHEN NEW.delivered = 0 AND NEW.delivery_status != 'pending' THEN 1 ELSE 0 END,
                NEW.cost)
        ON DUPLICATE KEY UPDATE
            total_sent = total_sent + CASE WHEN NEW.delivery_status != 'pending' AND OLD.delivery_status = 'pending' THEN 1 ELSE 0 END,
            total_delivered = total_delivered + CASE WHEN NEW.delivered = 1 AND OLD.delivered = 0 THEN 1 ELSE 0 END,
            total_failed = total_failed + CASE WHEN NEW.delivered = 0 AND OLD.delivered = 1 THEN 1 ELSE 0 END;
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS sms_blacklist_check
BEFORE INSERT ON sms_logs
FOR EACH ROW
BEGIN
    DECLARE blacklisted_count INT DEFAULT 0;
    
    -- Check if phone number is blacklisted
    SELECT COUNT(*) INTO blacklisted_count
    FROM sms_blacklist
    WHERE phone = NEW.phone;
    
    IF blacklisted_count > 0 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Phone number is blacklisted';
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE sms_logs 
ADD INDEX IF NOT EXISTS idx_delivery_created (delivery_status, created_at),
ADD INDEX IF NOT EXISTS idx_user_date (user_id, created_at),
ADD INDEX IF NOT EXISTS idx_gateway_date (gateway_id, created_at);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_logs TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_templates TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_gateways TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_campaigns TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_campaign_recipients TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_blacklist TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sms_statistics TO 'app_user'@'localhost';
-- GRANT SELECT ON sms_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON daily_sms_stats TO 'app_user'@'localhost';
-- GRANT SELECT ON user_sms_stats TO 'app_user'@'localhost';
