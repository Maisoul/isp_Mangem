-- Migration for Payments system database schema
-- This creates all necessary tables for the payment management system

-- Create payments table (enhanced version)
CREATE TABLE IF NOT EXISTS payments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    receipt_number VARCHAR(100) UNIQUE,
    
    -- Payment details
    amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    payment_method ENUM('cash', 'mpesa', 'bank_transfer', 'card', 'cheque', 'mobile_money') DEFAULT 'cash',
    currency VARCHAR(3) DEFAULT 'KES',
    
    -- Payment status and verification
    status ENUM('pending', 'completed', 'failed', 'cancelled', 'refunded') DEFAULT 'completed',
    checked BOOLEAN DEFAULT FALSE,
    checked_by INT NULL,
    checked_at TIMESTAMP NULL,
    
    -- Transaction details
    transaction_id VARCHAR(255) NULL,
    reference_number VARCHAR(255) NULL,
    gateway_response JSON NULL,
    
    -- Additional information
    notes TEXT NULL,
    invoice_id INT NULL,
    package_id INT NULL,
    
    -- Reconciliation
    reconciled BOOLEAN DEFAULT FALSE,
    reconciled_by INT NULL,
    reconciled_at TIMESTAMP NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_customer_id (customer_id),
    INDEX idx_customer_name (customer_name),
    INDEX idx_phone (phone),
    INDEX idx_receipt_number (receipt_number),
    INDEX idx_amount (amount),
    INDEX idx_payment_method (payment_method),
    INDEX idx_status (status),
    INDEX idx_checked (checked),
    INDEX idx_created_at (created_at),
    INDEX idx_transaction_id (transaction_id),
    INDEX idx_reference_number (reference_number),
    INDEX idx_status_checked (status, checked),
    INDEX idx_customer_status (customer_id, status),
    INDEX idx_date_range (created_at, status),
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (checked_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (reconciled_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL,
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE SET NULL
);

-- Create payment_methods table for configuration
CREATE TABLE IF NOT EXISTS payment_methods (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(255) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    requires_reference BOOLEAN DEFAULT FALSE,
    auto_verify BOOLEAN DEFAULT FALSE,
    gateway_config JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_is_active (is_active)
);

-- Create payment_gateways table for integration settings
CREATE TABLE IF NOT EXISTS payment_gateways (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(255) NOT NULL,
    provider ENUM('mpesa', 'stripe', 'paypal', 'flutterwave', 'paystack', 'custom') NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_sandbox BOOLEAN DEFAULT TRUE,
    
    -- Configuration
    api_key VARCHAR(500) NULL,
    secret_key VARCHAR(500) NULL,
    webhook_url VARCHAR(500) NULL,
    callback_url VARCHAR(500) NULL,
    config JSON NULL,
    
    -- Limits and fees
    min_amount DECIMAL(12,2) DEFAULT 0.00,
    max_amount DECIMAL(12,2) NULL,
    transaction_fee_percentage DECIMAL(5,2) DEFAULT 0.00,
    transaction_fee_fixed DECIMAL(10,2) DEFAULT 0.00,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_provider (provider),
    INDEX idx_is_active (is_active)
);

-- Create payment_reconciliation table for tracking reconciliation
CREATE TABLE IF NOT EXISTS payment_reconciliation (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id INT NOT NULL,
    reconciliation_date DATE NOT NULL,
    bank_statement_reference VARCHAR(255) NULL,
    bank_amount DECIMAL(12,2) NULL,
    variance_amount DECIMAL(12,2) DEFAULT 0.00,
    variance_reason TEXT NULL,
    status ENUM('matched', 'unmatched', 'disputed', 'resolved') DEFAULT 'matched',
    reconciled_by INT NOT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_payment_id (payment_id),
    INDEX idx_reconciliation_date (reconciliation_date),
    INDEX idx_status (status),
    INDEX idx_reconciled_by (reconciled_by),
    
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
    FOREIGN KEY (reconciled_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create payment_refunds table for tracking refunds
CREATE TABLE IF NOT EXISTS payment_refunds (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id INT NOT NULL,
    refund_amount DECIMAL(12,2) NOT NULL,
    refund_reason TEXT NOT NULL,
    refund_method ENUM('original_method', 'cash', 'bank_transfer', 'cheque') DEFAULT 'original_method',
    
    -- Refund status
    status ENUM('pending', 'processing', 'completed', 'failed') DEFAULT 'pending',
    gateway_refund_id VARCHAR(255) NULL,
    gateway_response JSON NULL,
    
    -- Approval workflow
    requested_by INT NOT NULL,
    approved_by INT NULL,
    processed_by INT NULL,
    approved_at TIMESTAMP NULL,
    processed_at TIMESTAMP NULL,
    
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_payment_id (payment_id),
    INDEX idx_status (status),
    INDEX idx_requested_by (requested_by),
    INDEX idx_approved_by (approved_by),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
    FOREIGN KEY (requested_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (approved_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (processed_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create payment_notifications table for tracking notifications
CREATE TABLE IF NOT EXISTS payment_notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id INT NOT NULL,
    notification_type ENUM('payment_received', 'payment_failed', 'refund_processed', 'reconciliation_mismatch') NOT NULL,
    recipient_type ENUM('customer', 'admin', 'system') NOT NULL,
    recipient_id INT NULL,
    
    -- Notification details
    channel ENUM('email', 'sms', 'push', 'webhook') NOT NULL,
    recipient_address VARCHAR(255) NOT NULL, -- email or phone
    subject VARCHAR(500) NULL,
    message TEXT NOT NULL,
    
    -- Delivery status
    status ENUM('pending', 'sent', 'delivered', 'failed', 'bounced') DEFAULT 'pending',
    sent_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    error_message TEXT NULL,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_payment_id (payment_id),
    INDEX idx_notification_type (notification_type),
    INDEX idx_recipient_type (recipient_type),
    INDEX idx_channel (channel),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
);

-- Create views for common queries
CREATE OR REPLACE VIEW payment_summary AS
SELECT 
    p.id,
    p.customer_id,
    p.customer_name,
    p.phone,
    p.receipt_number,
    p.amount,
    p.payment_method,
    p.status,
    p.checked,
    p.created_at,
    c.full_name as customer_full_name,
    c.email as customer_email,
    c.phone as customer_phone_alt,
    pkg.name as package_name,
    inv.invoice_number
FROM payments p
LEFT JOIN customers c ON p.customer_id = c.id
LEFT JOIN packages pkg ON p.package_id = pkg.id
LEFT JOIN invoices inv ON p.invoice_id = inv.id;

CREATE OR REPLACE VIEW daily_payment_stats AS
SELECT 
    DATE(created_at) as payment_date,
    COUNT(*) as total_payments,
    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_payments,
    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_payments,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payments,
    COUNT(CASE WHEN checked = 1 THEN 1 END) as checked_payments,
    SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_amount,
    AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as avg_amount,
    MIN(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as min_amount,
    MAX(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as max_amount
FROM payments
GROUP BY DATE(created_at)
ORDER BY payment_date DESC;

CREATE OR REPLACE VIEW payment_method_stats AS
SELECT 
    payment_method,
    COUNT(*) as total_count,
    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count,
    SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_amount,
    AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as avg_amount,
    (COUNT(CASE WHEN status = 'completed' THEN 1 END) / COUNT(*)) * 100 as success_rate
FROM payments
GROUP BY payment_method
ORDER BY total_amount DESC;

-- Insert default payment methods
INSERT IGNORE INTO payment_methods (name, display_name, description, requires_reference, auto_verify) VALUES
('cash', 'Cash Payment', 'Cash payment received in person', FALSE, TRUE),
('mpesa', 'M-Pesa', 'Mobile money payment via M-Pesa', TRUE, FALSE),
('bank_transfer', 'Bank Transfer', 'Direct bank transfer', TRUE, FALSE),
('card', 'Credit/Debit Card', 'Payment via credit or debit card', FALSE, FALSE),
('cheque', 'Cheque', 'Payment by cheque', TRUE, FALSE),
('mobile_money', 'Mobile Money', 'Other mobile money services', TRUE, FALSE);

-- Insert sample payment gateways
INSERT IGNORE INTO payment_gateways (name, display_name, provider, is_active, is_sandbox, min_amount, max_amount) VALUES
('mpesa_gateway', 'M-Pesa Gateway', 'mpesa', TRUE, TRUE, 1.00, 70000.00),
('stripe_gateway', 'Stripe Gateway', 'stripe', FALSE, TRUE, 1.00, NULL),
('paypal_gateway', 'PayPal Gateway', 'paypal', FALSE, TRUE, 1.00, NULL);

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS GetPaymentStats(IN start_date DATE, IN end_date DATE)
BEGIN
    SELECT 
        COUNT(*) as total_payments,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_payments,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_payments,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payments,
        COUNT(CASE WHEN checked = 1 THEN 1 END) as checked_payments,
        COUNT(CASE WHEN checked = 0 THEN 1 END) as unchecked_payments,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_amount,
        AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as avg_amount,
        SUM(CASE WHEN DATE(created_at) = CURDATE() AND status = 'completed' THEN amount ELSE 0 END) as daily_earnings,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status = 'completed' THEN amount ELSE 0 END) as weekly_earnings,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND status = 'completed' THEN amount ELSE 0 END) as monthly_earnings
    FROM payments
    WHERE (start_date IS NULL OR DATE(created_at) >= start_date)
      AND (end_date IS NULL OR DATE(created_at) <= end_date);
END //

CREATE PROCEDURE IF NOT EXISTS ReconcilePayment(IN payment_id INT, IN reconciled_by_user INT)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    UPDATE payments 
    SET reconciled = TRUE, 
        reconciled_by = reconciled_by_user, 
        reconciled_at = NOW(),
        updated_at = NOW()
    WHERE id = payment_id;
    
    INSERT INTO payment_reconciliation (payment_id, reconciliation_date, status, reconciled_by)
    VALUES (payment_id, CURDATE(), 'matched', reconciled_by_user);
    
    COMMIT;
END //

CREATE PROCEDURE IF NOT EXISTS ProcessRefund(
    IN payment_id INT, 
    IN refund_amount DECIMAL(12,2), 
    IN refund_reason TEXT,
    IN requested_by_user INT
)
BEGIN
    DECLARE payment_amount DECIMAL(12,2);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Get payment amount
    SELECT amount INTO payment_amount FROM payments WHERE id = payment_id;
    
    -- Validate refund amount
    IF refund_amount > payment_amount THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Refund amount cannot exceed payment amount';
    END IF;
    
    -- Create refund record
    INSERT INTO payment_refunds (payment_id, refund_amount, refund_reason, requested_by)
    VALUES (payment_id, refund_amount, refund_reason, requested_by_user);
    
    -- Update payment status if full refund
    IF refund_amount = payment_amount THEN
        UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE id = payment_id;
    END IF;
    
    COMMIT;
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS payments_after_insert
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
    -- Auto-generate receipt number if not provided
    IF NEW.receipt_number IS NULL THEN
        UPDATE payments 
        SET receipt_number = CONCAT('RCP-', YEAR(NEW.created_at), MONTH(NEW.created_at), '-', LPAD(NEW.id, 6, '0'))
        WHERE id = NEW.id;
    END IF;
    
    -- Create notification for completed payments
    IF NEW.status = 'completed' THEN
        INSERT INTO payment_notifications (
            payment_id, notification_type, recipient_type, channel, 
            recipient_address, subject, message
        ) VALUES (
            NEW.id, 'payment_received', 'customer', 'sms',
            NEW.phone, 'Payment Confirmation',
            CONCAT('Payment of KES ', NEW.amount, ' received. Receipt: ', NEW.receipt_number)
        );
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS payments_after_update
AFTER UPDATE ON payments
FOR EACH ROW
BEGIN
    -- Track status changes
    IF OLD.status != NEW.status THEN
        INSERT INTO audit_logs (
            user_id, action, entity_type, entity_id, 
            details, created_at
        ) VALUES (
            NEW.updated_by, 'payment_status_change', 'payment', NEW.id,
            JSON_OBJECT('old_status', OLD.status, 'new_status', NEW.status),
            NOW()
        );
    END IF;
    
    -- Track checked status changes
    IF OLD.checked != NEW.checked THEN
        UPDATE payments 
        SET checked_by = NEW.updated_by, checked_at = NOW()
        WHERE id = NEW.id;
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE payments 
ADD INDEX IF NOT EXISTS idx_amount_status (amount, status),
ADD INDEX IF NOT EXISTS idx_customer_date (customer_id, created_at),
ADD INDEX IF NOT EXISTS idx_method_status (payment_method, status);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payments TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_methods TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_gateways TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_reconciliation TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_refunds TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_notifications TO 'app_user'@'localhost';
-- GRANT SELECT ON payment_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON daily_payment_stats TO 'app_user'@'localhost';
-- GRANT SELECT ON payment_method_stats TO 'app_user'@'localhost';
