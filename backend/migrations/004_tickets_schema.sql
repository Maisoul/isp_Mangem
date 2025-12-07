-- Migration for Tickets system database schema
-- This creates all necessary tables for the ticket management system

-- Create tickets table
CREATE TABLE IF NOT EXISTS tickets (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_number VARCHAR(50) UNIQUE NOT NULL,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status ENUM('open', 'in_progress', 'waiting_customer', 'resolved', 'closed') DEFAULT 'open',
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    category VARCHAR(100) DEFAULT 'general',
    customer_id INT NOT NULL,
    assigned_to INT NULL,
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    closed_at TIMESTAMP NULL,
    
    -- Additional fields for enhanced functionality
    due_date DATETIME NULL,
    estimated_hours DECIMAL(5,2) NULL,
    actual_hours DECIMAL(5,2) NULL,
    tags JSON NULL,
    custom_fields JSON NULL,
    
    INDEX idx_ticket_number (ticket_number),
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_customer_id (customer_id),
    INDEX idx_assigned_to (assigned_to),
    INDEX idx_created_by (created_by),
    INDEX idx_created_at (created_at),
    INDEX idx_status_priority (status, priority),
    INDEX idx_customer_status (customer_id, status),
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create ticket_comments table for ticket replies and internal notes
CREATE TABLE IF NOT EXISTS ticket_comments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_id INT NOT NULL,
    content TEXT NOT NULL,
    author_id INT NOT NULL,
    is_internal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_ticket_id (ticket_id),
    INDEX idx_author_id (author_id),
    INDEX idx_created_at (created_at),
    INDEX idx_is_internal (is_internal),
    
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

-- Create ticket_attachments table for file uploads
CREATE TABLE IF NOT EXISTS ticket_attachments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_id INT NOT NULL,
    comment_id INT NULL,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_ticket_id (ticket_id),
    INDEX idx_comment_id (comment_id),
    INDEX idx_uploaded_by (uploaded_by),
    
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (comment_id) REFERENCES ticket_comments(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES admin_users(id) ON DELETE CASCADE
);

-- Create ticket_history table for tracking all changes
CREATE TABLE IF NOT EXISTS ticket_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_id INT NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    old_value TEXT NULL,
    new_value TEXT NULL,
    changed_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_ticket_id (ticket_id),
    INDEX idx_field_name (field_name),
    INDEX idx_changed_by (changed_by),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by) REFERENCES admin_users(id) ON DELETE CASCADE
);

-- Create ticket_categories table for managing categories
CREATE TABLE IF NOT EXISTS ticket_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT NULL,
    color VARCHAR(7) DEFAULT '#3B82F6', -- Hex color code
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    
    INDEX idx_name (name),
    INDEX idx_is_active (is_active),
    INDEX idx_sort_order (sort_order),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create ticket_templates table for common ticket templates
CREATE TABLE IF NOT EXISTS ticket_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    subject_template VARCHAR(255) NOT NULL,
    description_template TEXT NOT NULL,
    default_priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    default_category VARCHAR(100) DEFAULT 'general',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    
    INDEX idx_name (name),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create ticket_watchers table for users watching tickets
CREATE TABLE IF NOT EXISTS ticket_watchers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    ticket_id INT NOT NULL,
    user_id INT NOT NULL,
    added_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_watcher (ticket_id, user_id),
    INDEX idx_ticket_id (ticket_id),
    INDEX idx_user_id (user_id),
    
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE,
    FOREIGN KEY (added_by) REFERENCES admin_users(id) ON DELETE CASCADE
);

-- Create ticket_sla_rules table for SLA management
CREATE TABLE IF NOT EXISTS ticket_sla_rules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    priority ENUM('low', 'medium', 'high', 'critical') NOT NULL,
    response_time_hours INT NOT NULL,
    resolution_time_hours INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_priority (priority),
    INDEX idx_is_active (is_active)
);

-- Create views for common queries
CREATE OR REPLACE VIEW open_tickets AS
SELECT 
    t.*,
    c.full_name as customer_name,
    c.email as customer_email,
    c.phone as customer_phone,
    a.username as assigned_user,
    TIMESTAMPDIFF(HOUR, t.created_at, NOW()) as age_hours,
    CASE 
        WHEN t.priority = 'critical' AND TIMESTAMPDIFF(HOUR, t.created_at, NOW()) > 4 THEN 1
        WHEN t.priority = 'high' AND TIMESTAMPDIFF(HOUR, t.created_at, NOW()) > 8 THEN 1
        WHEN t.priority = 'medium' AND TIMESTAMPDIFF(HOUR, t.created_at, NOW()) > 24 THEN 1
        WHEN t.priority = 'low' AND TIMESTAMPDIFF(HOUR, t.created_at, NOW()) > 72 THEN 1
        ELSE 0
    END as is_overdue
FROM tickets t
LEFT JOIN customers c ON t.customer_id = c.id
LEFT JOIN admin_users a ON t.assigned_to = a.id
WHERE t.status IN ('open', 'in_progress', 'waiting_customer');

CREATE OR REPLACE VIEW ticket_statistics AS
SELECT 
    COUNT(*) as total_tickets,
    COUNT(CASE WHEN status = 'open' THEN 1 END) as open_tickets,
    COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_tickets,
    COUNT(CASE WHEN status = 'waiting_customer' THEN 1 END) as waiting_customer_tickets,
    COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_tickets,
    COUNT(CASE WHEN status = 'closed' THEN 1 END) as closed_tickets,
    COUNT(CASE WHEN priority = 'critical' THEN 1 END) as critical_tickets,
    COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_tickets,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 END) as tickets_today,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as tickets_this_week,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as tickets_this_month,
    AVG(CASE WHEN resolved_at IS NOT NULL THEN TIMESTAMPDIFF(HOUR, created_at, resolved_at) END) as avg_resolution_time_hours,
    AVG(CASE WHEN status IN ('open', 'in_progress', 'waiting_customer') THEN TIMESTAMPDIFF(HOUR, created_at, NOW()) END) as avg_open_ticket_age_hours
FROM tickets;

-- Insert default ticket categories
INSERT IGNORE INTO ticket_categories (name, description, color, sort_order) VALUES
('General', 'General support requests', '#3B82F6', 1),
('Technical', 'Technical issues and problems', '#EF4444', 2),
('Billing', 'Billing and payment related issues', '#F59E0B', 3),
('Network', 'Network connectivity problems', '#8B5CF6', 4),
('Hardware', 'Hardware related issues', '#10B981', 5),
('Account', 'Account management requests', '#EC4899', 6),
('Feature Request', 'New feature requests', '#6B7280', 7),
('Bug Report', 'Software bug reports', '#F97316', 8);

-- Insert default SLA rules
INSERT IGNORE INTO ticket_sla_rules (name, priority, response_time_hours, resolution_time_hours) VALUES
('Critical Priority SLA', 'critical', 1, 4),
('High Priority SLA', 'high', 2, 8),
('Medium Priority SLA', 'medium', 4, 24),
('Low Priority SLA', 'low', 8, 72);

-- Insert default ticket templates
INSERT IGNORE INTO ticket_templates (name, subject_template, description_template, default_priority, default_category) VALUES
('Network Connectivity Issue', 'Network Connection Problem - {customer_name}', 'Customer is experiencing network connectivity issues.\n\nDetails:\n- Connection type: \n- Error messages: \n- When did the issue start: \n- Troubleshooting steps taken: ', 'high', 'Network'),
('Billing Inquiry', 'Billing Question - {customer_name}', 'Customer has a question about their billing.\n\nDetails:\n- Invoice number: \n- Billing period: \n- Specific question: ', 'medium', 'Billing'),
('Password Reset Request', 'Password Reset - {customer_name}', 'Customer is requesting a password reset for their account.\n\nAccount details verified:\n- Customer name: \n- Phone number: \n- Email address: ', 'low', 'Account'),
('Service Upgrade Request', 'Service Upgrade Request - {customer_name}', 'Customer is requesting to upgrade their service plan.\n\nCurrent plan: \nRequested plan: \nReason for upgrade: ', 'medium', 'General');

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS GetTicketsByStatus(IN ticket_status VARCHAR(50))
BEGIN
    SELECT * FROM open_tickets 
    WHERE status = ticket_status 
    ORDER BY priority DESC, created_at ASC;
END //

CREATE PROCEDURE IF NOT EXISTS GetOverdueTickets()
BEGIN
    SELECT * FROM open_tickets 
    WHERE is_overdue = 1 
    ORDER BY priority DESC, age_hours DESC;
END //

CREATE PROCEDURE IF NOT EXISTS AssignTicket(IN ticket_id INT, IN user_id INT, IN assigned_by INT)
BEGIN
    DECLARE old_assigned_to INT;
    
    SELECT assigned_to INTO old_assigned_to FROM tickets WHERE id = ticket_id;
    
    UPDATE tickets 
    SET assigned_to = user_id, updated_at = NOW(), updated_by = assigned_by
    WHERE id = ticket_id;
    
    INSERT INTO ticket_history (ticket_id, field_name, old_value, new_value, changed_by)
    VALUES (ticket_id, 'assigned_to', old_assigned_to, user_id, assigned_by);
END //

CREATE PROCEDURE IF NOT EXISTS UpdateTicketStatus(IN ticket_id INT, IN new_status VARCHAR(50), IN updated_by INT)
BEGIN
    DECLARE old_status VARCHAR(50);
    
    SELECT status INTO old_status FROM tickets WHERE id = ticket_id;
    
    UPDATE tickets 
    SET status = new_status, 
        updated_at = NOW(), 
        updated_by = updated_by,
        resolved_at = CASE WHEN new_status = 'resolved' AND old_status != 'resolved' THEN NOW() ELSE resolved_at END,
        closed_at = CASE WHEN new_status = 'closed' AND old_status != 'closed' THEN NOW() ELSE closed_at END
    WHERE id = ticket_id;
    
    INSERT INTO ticket_history (ticket_id, field_name, old_value, new_value, changed_by)
    VALUES (ticket_id, 'status', old_status, new_status, updated_by);
END //

DELIMITER ;

-- Create triggers for automatic history tracking
DELIMITER //

CREATE TRIGGER IF NOT EXISTS tickets_after_update
AFTER UPDATE ON tickets
FOR EACH ROW
BEGIN
    -- Track priority changes
    IF OLD.priority != NEW.priority THEN
        INSERT INTO ticket_history (ticket_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.id, 'priority', OLD.priority, NEW.priority, NEW.updated_by);
    END IF;
    
    -- Track assignment changes
    IF OLD.assigned_to != NEW.assigned_to THEN
        INSERT INTO ticket_history (ticket_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.id, 'assigned_to', OLD.assigned_to, NEW.assigned_to, NEW.updated_by);
    END IF;
    
    -- Track category changes
    IF OLD.category != NEW.category THEN
        INSERT INTO ticket_history (ticket_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.id, 'category', OLD.category, NEW.category, NEW.updated_by);
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE tickets 
ADD INDEX IF NOT EXISTS idx_status_created (status, created_at),
ADD INDEX IF NOT EXISTS idx_priority_created (priority, created_at),
ADD INDEX IF NOT EXISTS idx_customer_created (customer_id, created_at),
ADD INDEX IF NOT EXISTS idx_assigned_status (assigned_to, status);

ALTER TABLE ticket_comments
ADD INDEX IF NOT EXISTS idx_ticket_created (ticket_id, created_at);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON tickets TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_comments TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_attachments TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_history TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_categories TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_templates TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_watchers TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_sla_rules TO 'app_user'@'localhost';
-- GRANT SELECT ON open_tickets TO 'app_user'@'localhost';
-- GRANT SELECT ON ticket_statistics TO 'app_user'@'localhost';
