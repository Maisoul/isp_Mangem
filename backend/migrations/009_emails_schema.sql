-- Migration for Email system database schema
-- This creates all necessary tables for the email management system

-- Create emails table (main email tracking table)
CREATE TABLE IF NOT EXISTS emails (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    customer_id INT NULL,
    template_id INT NULL,
    
    -- Email details
    to_email VARCHAR(255) NOT NULL,
    from_email VARCHAR(255) NOT NULL,
    reply_to_email VARCHAR(255) NULL,
    cc_emails TEXT NULL,
    bcc_emails TEXT NULL,
    
    -- Content
    subject VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    html_body LONGTEXT NULL,
    
    -- Delivery tracking
    status ENUM('pending', 'sent', 'delivered', 'failed', 'bounced', 'rejected') DEFAULT 'pending',
    priority ENUM('low', 'normal', 'high', 'urgent') DEFAULT 'normal',
    
    -- Timestamps
    sent_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    opened_at TIMESTAMP NULL,
    clicked_at TIMESTAMP NULL,
    bounced_at TIMESTAMP NULL,
    
    -- Technical details
    message_id VARCHAR(255) NULL,
    error_message TEXT NULL,
    retry_count INT DEFAULT 0,
    max_retries INT DEFAULT 3,
    
    -- Scheduling
    scheduled_at TIMESTAMP NULL,
    
    -- Attachments
    has_attachments BOOLEAN DEFAULT FALSE,
    attachment_count INT DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_user_id (user_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_template_id (template_id),
    INDEX idx_to_email (to_email),
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_created_at (created_at),
    INDEX idx_sent_at (sent_at),
    INDEX idx_delivered_at (delivered_at),
    INDEX idx_scheduled_at (scheduled_at),
    INDEX idx_message_id (message_id),
    INDEX idx_status_created (status, created_at),
    INDEX idx_user_status (user_id, status),
    INDEX idx_customer_status (customer_id, status),
    
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (template_id) REFERENCES email_templates(id) ON DELETE SET NULL
);

-- Create email_templates table for reusable email templates
CREATE TABLE IF NOT EXISTS email_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) NULL,
    
    -- Template content
    subject VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    html_body LONGTEXT NULL,
    
    -- Template variables (JSON array of variable names)
    variables JSON NULL,
    
    -- Template settings
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    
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
    INDEX idx_is_default (is_default),
    INDEX idx_created_by (created_by),
    INDEX idx_last_used (last_used_at),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create email_attachments table for email attachments
CREATE TABLE IF NOT EXISTS email_attachments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_id INT NOT NULL,
    
    -- File details
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_email_id (email_id),
    INDEX idx_filename (filename),
    
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE
);

-- Create email_campaigns table for bulk email campaigns
CREATE TABLE IF NOT EXISTS email_campaigns (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Campaign content
    template_id INT NULL,
    subject VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    html_body LONGTEXT NULL,
    
    -- Targeting
    target_type ENUM('all_customers', 'specific_customers', 'customer_group', 'email_list') DEFAULT 'all_customers',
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
    total_opened INT DEFAULT 0,
    total_clicked INT DEFAULT 0,
    total_bounced INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    
    -- Settings
    send_rate_limit INT DEFAULT 100, -- emails per minute
    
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
    
    FOREIGN KEY (template_id) REFERENCES email_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create email_campaign_recipients table for campaign targeting
CREATE TABLE IF NOT EXISTS email_campaign_recipients (
    id INT PRIMARY KEY AUTO_INCREMENT,
    campaign_id INT NOT NULL,
    customer_id INT NULL,
    email_address VARCHAR(255) NOT NULL,
    
    -- Personalization data
    variables JSON NULL,
    
    -- Delivery tracking
    email_id INT NULL,
    status ENUM('pending', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed') DEFAULT 'pending',
    sent_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    opened_at TIMESTAMP NULL,
    clicked_at TIMESTAMP NULL,
    bounced_at TIMESTAMP NULL,
    
    -- Error tracking
    error_message TEXT NULL,
    retry_count INT DEFAULT 0,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_campaign_id (campaign_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_email_address (email_address),
    INDEX idx_status (status),
    INDEX idx_email_id (email_id),
    
    FOREIGN KEY (campaign_id) REFERENCES email_campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE SET NULL
);

-- Create email_blacklist table for blocked email addresses
CREATE TABLE IF NOT EXISTS email_blacklist (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_address VARCHAR(255) NOT NULL UNIQUE,
    reason ENUM('user_request', 'bounce', 'complaint', 'admin_block', 'spam') DEFAULT 'user_request',
    notes TEXT NULL,
    
    -- Metadata
    blocked_by INT NULL,
    blocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_email_address (email_address),
    INDEX idx_reason (reason),
    INDEX idx_blocked_at (blocked_at),
    
    FOREIGN KEY (blocked_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create email_statistics table for daily/monthly stats
CREATE TABLE IF NOT EXISTS email_statistics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    stat_date DATE NOT NULL,
    user_id INT NULL,
    template_id INT NULL,
    
    -- Daily statistics
    total_sent INT DEFAULT 0,
    total_delivered INT DEFAULT 0,
    total_opened INT DEFAULT 0,
    total_clicked INT DEFAULT 0,
    total_bounced INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    
    -- Performance metrics
    delivery_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    open_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    click_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    bounce_rate DECIMAL(5,2) DEFAULT 0.00, -- percentage
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_date_user_template (stat_date, user_id, template_id),
    INDEX idx_stat_date (stat_date),
    INDEX idx_user_id (user_id),
    INDEX idx_template_id (template_id),
    
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES email_templates(id) ON DELETE CASCADE
);

-- Create email_bounces table for detailed bounce tracking
CREATE TABLE IF NOT EXISTS email_bounces (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_id INT NOT NULL,
    
    -- Bounce details
    bounce_type ENUM('hard', 'soft', 'complaint') NOT NULL,
    bounce_subtype VARCHAR(100) NULL,
    bounce_reason TEXT NULL,
    
    -- Technical details
    diagnostic_code TEXT NULL,
    action VARCHAR(50) NULL,
    status VARCHAR(10) NULL,
    
    -- Metadata
    bounced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_email_id (email_id),
    INDEX idx_bounce_type (bounce_type),
    INDEX idx_bounced_at (bounced_at),
    
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE
);

-- Create views for common queries
CREATE OR REPLACE VIEW email_summary AS
SELECT 
    e.id,
    e.to_email,
    e.from_email,
    e.subject,
    e.body,
    e.status,
    e.priority,
    e.sent_at,
    e.delivered_at,
    e.opened_at,
    e.clicked_at,
    e.created_at,
    u.name as user_name,
    c.full_name as customer_name,
    c.email as customer_email,
    t.name as template_name,
    CASE 
        WHEN e.opened_at IS NOT NULL THEN 'opened'
        WHEN e.clicked_at IS NOT NULL THEN 'clicked'
        WHEN e.delivered_at IS NOT NULL THEN 'delivered'
        WHEN e.sent_at IS NOT NULL THEN 'sent'
        ELSE e.status
    END as engagement_status
FROM emails e
LEFT JOIN admin_users u ON e.user_id = u.id
LEFT JOIN customers c ON e.customer_id = c.id
LEFT JOIN email_templates t ON e.template_id = t.id;

CREATE OR REPLACE VIEW daily_email_stats AS
SELECT 
    DATE(created_at) as email_date,
    COUNT(*) as total_sent,
    COUNT(CASE WHEN status = 'delivered' THEN 1 END) as total_delivered,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as total_failed,
    COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) as total_opened,
    COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) as total_clicked,
    ROUND(
        (COUNT(CASE WHEN status = 'delivered' THEN 1 END) / NULLIF(COUNT(*), 0)) * 100, 2
    ) as delivery_rate,
    ROUND(
        (COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN status = 'delivered' THEN 1 END), 0)) * 100, 2
    ) as open_rate,
    ROUND(
        (COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END), 0)) * 100, 2
    ) as click_rate
FROM emails
GROUP BY DATE(created_at)
ORDER BY email_date DESC;

CREATE OR REPLACE VIEW template_performance AS
SELECT 
    t.id as template_id,
    t.name as template_name,
    t.category,
    COUNT(e.id) as total_emails,
    COUNT(CASE WHEN e.status = 'delivered' THEN 1 END) as delivered_emails,
    COUNT(CASE WHEN e.opened_at IS NOT NULL THEN 1 END) as opened_emails,
    COUNT(CASE WHEN e.clicked_at IS NOT NULL THEN 1 END) as clicked_emails,
    ROUND(
        (COUNT(CASE WHEN e.status = 'delivered' THEN 1 END) / NULLIF(COUNT(e.id), 0)) * 100, 2
    ) as delivery_rate,
    ROUND(
        (COUNT(CASE WHEN e.opened_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN e.status = 'delivered' THEN 1 END), 0)) * 100, 2
    ) as open_rate,
    ROUND(
        (COUNT(CASE WHEN e.clicked_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN e.opened_at IS NOT NULL THEN 1 END), 0)) * 100, 2
    ) as click_rate
FROM email_templates t
LEFT JOIN emails e ON t.id = e.template_id
GROUP BY t.id, t.name, t.category
ORDER BY total_emails DESC;

-- Insert default email templates
INSERT IGNORE INTO email_templates (name, description, subject, body, html_body, category, variables, created_by) VALUES
('Welcome Email', 'Welcome message for new customers', 'Welcome to {{company_name}}!', 
'Dear {{customer_name}},\n\nWelcome to {{company_name}}! We are excited to have you as our customer.\n\nYour account details:\nUsername: {{username}}\nPackage: {{package_name}}\n\nIf you have any questions, please contact our support team.\n\nBest regards,\nThe {{company_name}} Team', 
'<h2>Welcome to {{company_name}}!</h2><p>Dear {{customer_name}},</p><p>Welcome to {{company_name}}! We are excited to have you as our customer.</p><h3>Your account details:</h3><ul><li>Username: {{username}}</li><li>Package: {{package_name}}</li></ul><p>If you have any questions, please contact our support team.</p><p>Best regards,<br>The {{company_name}} Team</p>', 
'onboarding', JSON_ARRAY('company_name', 'customer_name', 'username', 'package_name'), 1),

('Invoice Notification', 'Monthly invoice notification', 'Your Invoice #{{invoice_number}} is Ready', 
'Dear {{customer_name}},\n\nYour monthly invoice is now available.\n\nInvoice Details:\nInvoice Number: {{invoice_number}}\nAmount Due: KES {{amount}}\nDue Date: {{due_date}}\n\nPlease pay by the due date to avoid service interruption.\n\nView Invoice: {{invoice_link}}\n\nThank you for your business!', 
'<h2>Your Invoice #{{invoice_number}} is Ready</h2><p>Dear {{customer_name}},</p><p>Your monthly invoice is now available.</p><h3>Invoice Details:</h3><ul><li>Invoice Number: {{invoice_number}}</li><li>Amount Due: KES {{amount}}</li><li>Due Date: {{due_date}}</li></ul><p>Please pay by the due date to avoid service interruption.</p><p><a href="{{invoice_link}}">View Invoice</a></p><p>Thank you for your business!</p>', 
'billing', JSON_ARRAY('customer_name', 'invoice_number', 'amount', 'due_date', 'invoice_link'), 1),

('Payment Confirmation', 'Payment received confirmation', 'Payment Received - Thank You!', 
'Dear {{customer_name}},\n\nWe have successfully received your payment.\n\nPayment Details:\nAmount: KES {{amount}}\nPayment Method: {{payment_method}}\nTransaction ID: {{transaction_id}}\nDate: {{payment_date}}\n\nThank you for your prompt payment!\n\nBest regards,\nAccounts Team', 
'<h2>Payment Received - Thank You!</h2><p>Dear {{customer_name}},</p><p>We have successfully received your payment.</p><h3>Payment Details:</h3><ul><li>Amount: KES {{amount}}</li><li>Payment Method: {{payment_method}}</li><li>Transaction ID: {{transaction_id}}</li><li>Date: {{payment_date}}</li></ul><p>Thank you for your prompt payment!</p><p>Best regards,<br>Accounts Team</p>', 
'billing', JSON_ARRAY('customer_name', 'amount', 'payment_method', 'transaction_id', 'payment_date'), 1),

('Service Suspension', 'Service suspension notification', 'Important: Service Suspended', 
'Dear {{customer_name}},\n\nYour internet service has been temporarily suspended due to outstanding payment.\n\nOutstanding Amount: KES {{outstanding_amount}}\nDays Overdue: {{days_overdue}}\n\nTo restore your service immediately, please make payment through:\n- M-Pesa: {{mpesa_number}}\n- Bank Transfer: {{bank_details}}\n- Online: {{payment_link}}\n\nContact us if you need assistance.\n\nCustomer Service Team', 
'<h2 style="color: #d32f2f;">Important: Service Suspended</h2><p>Dear {{customer_name}},</p><p>Your internet service has been temporarily suspended due to outstanding payment.</p><ul><li>Outstanding Amount: KES {{outstanding_amount}}</li><li>Days Overdue: {{days_overdue}}</li></ul><h3>To restore your service immediately, please make payment through:</h3><ul><li>M-Pesa: {{mpesa_number}}</li><li>Bank Transfer: {{bank_details}}</li><li>Online: <a href="{{payment_link}}">Pay Now</a></li></ul><p>Contact us if you need assistance.</p><p>Customer Service Team</p>', 
'service', JSON_ARRAY('customer_name', 'outstanding_amount', 'days_overdue', 'mpesa_number', 'bank_details', 'payment_link'), 1),

('Maintenance Notification', 'Scheduled maintenance notification', 'Scheduled Maintenance - {{maintenance_date}}', 
'Dear Valued Customer,\n\nWe will be performing scheduled maintenance on our network infrastructure.\n\nMaintenance Details:\nDate: {{maintenance_date}}\nTime: {{maintenance_time}}\nDuration: {{estimated_duration}}\nAffected Areas: {{affected_areas}}\n\nDuring this time, you may experience temporary service interruptions. We apologize for any inconvenience.\n\nFor updates, visit: {{status_page}}\n\nTechnical Team', 
'<h2>Scheduled Maintenance - {{maintenance_date}}</h2><p>Dear Valued Customer,</p><p>We will be performing scheduled maintenance on our network infrastructure.</p><h3>Maintenance Details:</h3><ul><li>Date: {{maintenance_date}}</li><li>Time: {{maintenance_time}}</li><li>Duration: {{estimated_duration}}</li><li>Affected Areas: {{affected_areas}}</li></ul><p>During this time, you may experience temporary service interruptions. We apologize for any inconvenience.</p><p>For updates, visit: <a href="{{status_page}}">{{status_page}}</a></p><p>Technical Team</p>', 
'notification', JSON_ARRAY('maintenance_date', 'maintenance_time', 'estimated_duration', 'affected_areas', 'status_page'), 1);

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS SendEmail(
    IN p_user_id INT,
    IN p_to_email VARCHAR(255),
    IN p_subject VARCHAR(500),
    IN p_body TEXT,
    IN p_html_body LONGTEXT,
    IN p_customer_id INT,
    IN p_template_id INT,
    OUT p_email_id INT,
    OUT p_result VARCHAR(100)
)
BEGIN
    DECLARE v_from_email VARCHAR(255) DEFAULT 'noreply@athilink.com';
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Insert email record
    INSERT INTO emails (user_id, customer_id, template_id, to_email, from_email, subject, body, html_body, status)
    VALUES (p_user_id, p_customer_id, p_template_id, p_to_email, v_from_email, p_subject, p_body, p_html_body, 'pending');
    
    SET p_email_id = LAST_INSERT_ID();
    
    -- Update template usage count
    IF p_template_id IS NOT NULL THEN
        UPDATE email_templates 
        SET usage_count = usage_count + 1, last_used_at = NOW()
        WHERE id = p_template_id;
    END IF;
    
    SET p_result = 'QUEUED';
    COMMIT;
END //

CREATE PROCEDURE IF NOT EXISTS GetEmailStats(
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_user_id INT
)
BEGIN
    SELECT 
        COUNT(*) as total_emails,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_emails,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered_emails,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_emails,
        COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) as opened_emails,
        COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) as clicked_emails,
        ROUND((COUNT(CASE WHEN status = 'delivered' THEN 1 END) / NULLIF(COUNT(*), 0)) * 100, 2) as delivery_rate,
        ROUND((COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN status = 'delivered' THEN 1 END), 0)) * 100, 2) as open_rate,
        ROUND((COUNT(CASE WHEN clicked_at IS NOT NULL THEN 1 END) / NULLIF(COUNT(CASE WHEN opened_at IS NOT NULL THEN 1 END), 0)) * 100, 2) as click_rate
    FROM emails
    WHERE (p_start_date IS NULL OR DATE(created_at) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(created_at) <= p_end_date)
      AND (p_user_id IS NULL OR user_id = p_user_id);
END //

CREATE PROCEDURE IF NOT EXISTS ProcessEmailQueue()
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE v_email_id INT;
    DECLARE v_to_email VARCHAR(255);
    DECLARE v_subject VARCHAR(500);
    DECLARE v_body TEXT;
    
    DECLARE email_cursor CURSOR FOR 
        SELECT id, to_email, subject, body
        FROM emails 
        WHERE status = 'pending' 
          AND (scheduled_at IS NULL OR scheduled_at <= NOW())
          AND retry_count < max_retries
        ORDER BY priority DESC, created_at ASC
        LIMIT 100;
    
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;
    
    OPEN email_cursor;
    
    read_loop: LOOP
        FETCH email_cursor INTO v_email_id, v_to_email, v_subject, v_body;
        IF done THEN
            LEAVE read_loop;
        END IF;
        
        -- Update status to sent (actual sending would be handled by application)
        UPDATE emails 
        SET status = 'sent', sent_at = NOW(), updated_at = NOW()
        WHERE id = v_email_id;
        
    END LOOP;
    
    CLOSE email_cursor;
    
    -- Return processed count
    SELECT ROW_COUNT() as processed_count;
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS emails_after_update
AFTER UPDATE ON emails
FOR EACH ROW
BEGIN
    -- Update daily statistics
    IF OLD.status != NEW.status OR (OLD.opened_at IS NULL AND NEW.opened_at IS NOT NULL) OR (OLD.clicked_at IS NULL AND NEW.clicked_at IS NOT NULL) THEN
        INSERT INTO email_statistics (stat_date, user_id, template_id, total_sent, total_delivered, total_opened, total_clicked, total_failed)
        VALUES (CURDATE(), NEW.user_id, NEW.template_id, 
                CASE WHEN NEW.status IN ('sent', 'delivered') AND OLD.status = 'pending' THEN 1 ELSE 0 END,
                CASE WHEN NEW.status = 'delivered' AND OLD.status != 'delivered' THEN 1 ELSE 0 END,
                CASE WHEN NEW.opened_at IS NOT NULL AND OLD.opened_at IS NULL THEN 1 ELSE 0 END,
                CASE WHEN NEW.clicked_at IS NOT NULL AND OLD.clicked_at IS NULL THEN 1 ELSE 0 END,
                CASE WHEN NEW.status = 'failed' AND OLD.status != 'failed' THEN 1 ELSE 0 END)
        ON DUPLICATE KEY UPDATE
            total_sent = total_sent + CASE WHEN NEW.status IN ('sent', 'delivered') AND OLD.status = 'pending' THEN 1 ELSE 0 END,
            total_delivered = total_delivered + CASE WHEN NEW.status = 'delivered' AND OLD.status != 'delivered' THEN 1 ELSE 0 END,
            total_opened = total_opened + CASE WHEN NEW.opened_at IS NOT NULL AND OLD.opened_at IS NULL THEN 1 ELSE 0 END,
            total_clicked = total_clicked + CASE WHEN NEW.clicked_at IS NOT NULL AND OLD.clicked_at IS NULL THEN 1 ELSE 0 END,
            total_failed = total_failed + CASE WHEN NEW.status = 'failed' AND OLD.status != 'failed' THEN 1 ELSE 0 END,
            delivery_rate = ROUND((total_delivered / NULLIF(total_sent, 0)) * 100, 2),
            open_rate = ROUND((total_opened / NULLIF(total_delivered, 0)) * 100, 2),
            click_rate = ROUND((total_clicked / NULLIF(total_opened, 0)) * 100, 2);
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS email_blacklist_check
BEFORE INSERT ON emails
FOR EACH ROW
BEGIN
    DECLARE blacklisted_count INT DEFAULT 0;
    
    -- Check if email address is blacklisted
    SELECT COUNT(*) INTO blacklisted_count
    FROM email_blacklist
    WHERE email_address = NEW.to_email;
    
    IF blacklisted_count > 0 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Email address is blacklisted';
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE emails 
ADD INDEX IF NOT EXISTS idx_status_priority (status, priority),
ADD INDEX IF NOT EXISTS idx_user_date (user_id, created_at),
ADD INDEX IF NOT EXISTS idx_template_date (template_id, created_at),
ADD INDEX IF NOT EXISTS idx_customer_date (customer_id, created_at);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON emails TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_templates TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_attachments TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_campaigns TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_campaign_recipients TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_blacklist TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON email_statistics TO 'app_user'@'localhost';
-- GRANT SELECT ON email_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON daily_email_stats TO 'app_user'@'localhost';
-- GRANT SELECT ON template_performance TO 'app_user'@'localhost';
