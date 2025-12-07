-- Migration for Equipment Management system database schema
-- This creates all necessary tables for the equipment management system

-- Create equipment table (main equipment management table)
CREATE TABLE IF NOT EXISTS equipment (
    id INT PRIMARY KEY AUTO_INCREMENT,
    
    -- Basic equipment information
    name VARCHAR(255) NULL,
    equipment_name VARCHAR(255) NULL,
    type VARCHAR(100) NOT NULL, -- router, switch, server, etc.
    category VARCHAR(100) NULL, -- networking, power, cabling, wireless, security
    
    -- Equipment specifications
    model VARCHAR(255) NULL,
    brand VARCHAR(100) NULL,
    manufacturer VARCHAR(100) NULL,
    serial_number VARCHAR(255) NULL,
    asset_tag VARCHAR(100) NULL,
    
    -- Status and condition
    status ENUM('available', 'assigned', 'maintenance', 'retired', 'lost', 'damaged') DEFAULT 'available',
    condition_status ENUM('excellent', 'good', 'fair', 'poor', 'damaged') DEFAULT 'good',
    
    -- Location and assignment
    location VARCHAR(255) NULL,
    building VARCHAR(100) NULL,
    room VARCHAR(100) NULL,
    rack VARCHAR(50) NULL,
    position VARCHAR(50) NULL,
    
    -- Financial information
    price DECIMAL(10,2) NULL,
    equipment_price DECIMAL(10,2) NULL,
    purchase_cost DECIMAL(10,2) NULL,
    current_value DECIMAL(10,2) NULL,
    depreciation_rate DECIMAL(5,2) DEFAULT 0.00,
    
    -- Payment tracking
    paid_amount DECIMAL(10,2) DEFAULT 0.00,
    amount_paid DECIMAL(10,2) DEFAULT 0.00,
    outstanding_amount DECIMAL(10,2) DEFAULT 0.00,
    payment_status ENUM('unpaid', 'partial', 'paid', 'overpaid') DEFAULT 'unpaid',
    
    -- Purchase and warranty information
    purchase_date DATE NULL,
    purchase_order VARCHAR(100) NULL,
    supplier VARCHAR(255) NULL,
    warranty_start DATE NULL,
    warranty_expires DATE NULL,
    warranty_type VARCHAR(100) NULL,
    support_contract VARCHAR(255) NULL,
    
    -- Assignment information
    user_id INT NULL,
    assigned_to INT NULL,
    assigned_date DATE NULL,
    assignment_type ENUM('rental', 'lease', 'loan', 'permanent') DEFAULT 'rental',
    rental_rate DECIMAL(10,2) NULL,
    rental_period VARCHAR(50) NULL, -- monthly, yearly, etc.
    
    -- Technical specifications
    specifications JSON NULL,
    ports_count INT NULL,
    power_consumption VARCHAR(50) NULL,
    dimensions VARCHAR(100) NULL,
    weight VARCHAR(50) NULL,
    
    -- Network information (for network equipment)
    ip_address VARCHAR(45) NULL,
    mac_address VARCHAR(17) NULL,
    network_segment VARCHAR(100) NULL,
    vlan_id INT NULL,
    
    -- Maintenance information
    last_maintenance DATE NULL,
    next_maintenance DATE NULL,
    maintenance_schedule VARCHAR(100) NULL,
    maintenance_notes TEXT NULL,
    
    -- Documentation
    notes TEXT NULL,
    description TEXT NULL,
    documentation_url VARCHAR(500) NULL,
    manual_url VARCHAR(500) NULL,
    
    -- Images and attachments
    image_url VARCHAR(500) NULL,
    qr_code VARCHAR(255) NULL,
    barcode VARCHAR(255) NULL,
    
    -- Lifecycle management
    installation_date DATE NULL,
    commissioning_date DATE NULL,
    decommission_date DATE NULL,
    disposal_date DATE NULL,
    disposal_method VARCHAR(100) NULL,
    
    -- Compliance and certifications
    compliance_status VARCHAR(100) NULL,
    certifications JSON NULL,
    regulatory_info TEXT NULL,
    
    -- Custom fields
    custom_field_1 VARCHAR(255) NULL,
    custom_field_2 VARCHAR(255) NULL,
    custom_field_3 TEXT NULL,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT NULL,
    updated_by INT NULL,
    
    -- Indexes for performance
    INDEX idx_name (name),
    INDEX idx_equipment_name (equipment_name),
    INDEX idx_type (type),
    INDEX idx_category (category),
    INDEX idx_status (status),
    INDEX idx_condition_status (condition_status),
    INDEX idx_serial_number (serial_number),
    INDEX idx_asset_tag (asset_tag),
    INDEX idx_location (location),
    INDEX idx_user_id (user_id),
    INDEX idx_assigned_to (assigned_to),
    INDEX idx_purchase_date (purchase_date),
    INDEX idx_warranty_expires (warranty_expires),
    INDEX idx_created_at (created_at),
    INDEX idx_type_status (type, status),
    INDEX idx_category_status (category, status),
    INDEX idx_location_status (location, status),
    INDEX idx_assignment_status (assigned_to, status),
    
    FOREIGN KEY (user_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    
    UNIQUE KEY unique_serial_number (serial_number),
    UNIQUE KEY unique_asset_tag (asset_tag)
);

-- Create equipment_history table for tracking changes
CREATE TABLE IF NOT EXISTS equipment_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    equipment_id INT NOT NULL,
    
    -- Change tracking
    action ENUM('created', 'updated', 'assigned', 'unassigned', 'maintenance', 'moved', 'status_change') NOT NULL,
    field_name VARCHAR(100) NULL,
    old_value TEXT NULL,
    new_value TEXT NULL,
    
    -- Assignment tracking
    previous_user_id INT NULL,
    new_user_id INT NULL,
    previous_location VARCHAR(255) NULL,
    new_location VARCHAR(255) NULL,
    
    -- Status tracking
    previous_status VARCHAR(50) NULL,
    new_status VARCHAR(50) NULL,
    
    -- Change details
    reason TEXT NULL,
    notes TEXT NULL,
    
    -- Metadata
    changed_by INT NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45) NULL,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_action (action),
    INDEX idx_changed_by (changed_by),
    INDEX idx_changed_at (changed_at),
    INDEX idx_equipment_action (equipment_id, action),
    
    FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    FOREIGN KEY (previous_user_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (new_user_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (changed_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create equipment_maintenance table for maintenance tracking
CREATE TABLE IF NOT EXISTS equipment_maintenance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    equipment_id INT NOT NULL,
    
    -- Maintenance details
    maintenance_type ENUM('preventive', 'corrective', 'emergency', 'upgrade', 'inspection') NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    
    -- Scheduling
    scheduled_date DATE NULL,
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    
    -- Status and priority
    status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'postponed') DEFAULT 'scheduled',
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    
    -- Personnel
    assigned_technician VARCHAR(255) NULL,
    performed_by VARCHAR(255) NULL,
    supervisor VARCHAR(255) NULL,
    
    -- Cost tracking
    estimated_cost DECIMAL(10,2) NULL,
    actual_cost DECIMAL(10,2) NULL,
    labor_hours DECIMAL(5,2) NULL,
    
    -- Parts and materials
    parts_used JSON NULL,
    materials_cost DECIMAL(10,2) NULL,
    
    -- Results
    work_performed TEXT NULL,
    issues_found TEXT NULL,
    recommendations TEXT NULL,
    next_maintenance_date DATE NULL,
    
    -- Documentation
    before_images JSON NULL,
    after_images JSON NULL,
    documentation JSON NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_maintenance_type (maintenance_type),
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_scheduled_date (scheduled_date),
    INDEX idx_created_at (created_at),
    INDEX idx_equipment_status (equipment_id, status),
    
    FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create equipment_rentals table for rental tracking
CREATE TABLE IF NOT EXISTS equipment_rentals (
    id INT PRIMARY KEY AUTO_INCREMENT,
    equipment_id INT NOT NULL,
    customer_id INT NOT NULL,
    
    -- Rental details
    rental_agreement VARCHAR(100) NULL,
    rental_type ENUM('daily', 'weekly', 'monthly', 'yearly', 'custom') DEFAULT 'monthly',
    
    -- Dates
    start_date DATE NOT NULL,
    end_date DATE NULL,
    actual_return_date DATE NULL,
    
    -- Pricing
    rental_rate DECIMAL(10,2) NOT NULL,
    security_deposit DECIMAL(10,2) DEFAULT 0.00,
    total_amount DECIMAL(10,2) NULL,
    
    -- Payment tracking
    amount_paid DECIMAL(10,2) DEFAULT 0.00,
    outstanding_amount DECIMAL(10,2) DEFAULT 0.00,
    payment_status ENUM('pending', 'partial', 'paid', 'overdue') DEFAULT 'pending',
    
    -- Status
    status ENUM('active', 'completed', 'cancelled', 'overdue', 'returned') DEFAULT 'active',
    
    -- Conditions
    condition_at_rental VARCHAR(50) NULL,
    condition_at_return VARCHAR(50) NULL,
    damage_notes TEXT NULL,
    damage_charges DECIMAL(10,2) DEFAULT 0.00,
    
    -- Terms and conditions
    terms_accepted BOOLEAN DEFAULT FALSE,
    late_fee_rate DECIMAL(5,2) DEFAULT 0.00,
    damage_policy TEXT NULL,
    
    -- Notes
    rental_notes TEXT NULL,
    return_notes TEXT NULL,
    
    -- Metadata
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_status (status),
    INDEX idx_start_date (start_date),
    INDEX idx_end_date (end_date),
    INDEX idx_payment_status (payment_status),
    INDEX idx_equipment_status (equipment_id, status),
    INDEX idx_customer_status (customer_id, status),
    
    FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create equipment_categories table for category management
CREATE TABLE IF NOT EXISTS equipment_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    
    -- Category details
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT NULL,
    
    -- Hierarchy
    parent_id INT NULL,
    level INT DEFAULT 0,
    sort_order INT DEFAULT 0,
    
    -- Configuration
    default_rental_rate DECIMAL(10,2) NULL,
    default_depreciation_rate DECIMAL(5,2) NULL,
    maintenance_schedule VARCHAR(100) NULL,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_name (name),
    INDEX idx_slug (slug),
    INDEX idx_parent_id (parent_id),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (parent_id) REFERENCES equipment_categories(id) ON DELETE SET NULL,
    
    UNIQUE KEY unique_slug (slug)
);

-- Create equipment_attachments table for file attachments
CREATE TABLE IF NOT EXISTS equipment_attachments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    equipment_id INT NOT NULL,
    
    -- File details
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT NULL,
    mime_type VARCHAR(100) NULL,
    
    -- Attachment type
    attachment_type ENUM('image', 'document', 'manual', 'certificate', 'invoice', 'other') DEFAULT 'other',
    title VARCHAR(255) NULL,
    description TEXT NULL,
    
    -- Metadata
    uploaded_by INT NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_attachment_type (attachment_type),
    INDEX idx_uploaded_by (uploaded_by),
    INDEX idx_uploaded_at (uploaded_at),
    
    FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create views for common queries
CREATE OR REPLACE VIEW equipment_summary AS
SELECT 
    e.id,
    e.name,
    e.equipment_name,
    e.type,
    e.category,
    e.model,
    e.serial_number,
    e.status,
    e.condition_status,
    e.location,
    e.price,
    e.equipment_price,
    e.purchase_cost,
    e.paid_amount,
    e.amount_paid,
    e.user_id,
    e.assigned_to,
    e.created_at,
    u.name as user_name,
    u.full_name as assigned_user_name,
    CASE 
        WHEN e.warranty_expires < NOW() THEN 'expired'
        WHEN e.warranty_expires BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY) THEN 'expiring'
        ELSE 'valid'
    END as warranty_status,
    DATEDIFF(e.warranty_expires, NOW()) as warranty_days_remaining,
    COUNT(DISTINCT em.id) as maintenance_count,
    MAX(em.completed_at) as last_maintenance_date
FROM equipment e
LEFT JOIN customers u ON e.user_id = u.id OR e.assigned_to = u.id
LEFT JOIN equipment_maintenance em ON e.id = em.equipment_id AND em.status = 'completed'
GROUP BY e.id;

CREATE OR REPLACE VIEW equipment_rental_summary AS
SELECT 
    e.id as equipment_id,
    e.name as equipment_name,
    e.type,
    e.status as equipment_status,
    er.id as rental_id,
    er.customer_id,
    c.name as customer_name,
    c.full_name as customer_full_name,
    er.start_date,
    er.end_date,
    er.rental_rate,
    er.amount_paid,
    er.outstanding_amount,
    er.status as rental_status,
    DATEDIFF(COALESCE(er.end_date, NOW()), er.start_date) as rental_days,
    CASE 
        WHEN er.end_date < NOW() AND er.status = 'active' THEN 'overdue'
        WHEN er.end_date BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY) THEN 'expiring_soon'
        ELSE er.status
    END as rental_status_computed
FROM equipment e
LEFT JOIN equipment_rentals er ON e.id = er.equipment_id AND er.status IN ('active', 'overdue')
LEFT JOIN customers c ON er.customer_id = c.id;

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS AssignEquipment(
    IN p_equipment_id INT,
    IN p_customer_id INT,
    IN p_rental_rate DECIMAL(10,2),
    IN p_rental_type VARCHAR(20),
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_assigned_by INT,
    OUT p_rental_id INT,
    OUT p_result VARCHAR(100)
)
BEGIN
    DECLARE v_equipment_status VARCHAR(20);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Check equipment availability
    SELECT status INTO v_equipment_status
    FROM equipment 
    WHERE id = p_equipment_id;
    
    IF v_equipment_status != 'available' THEN
        SET p_result = 'EQUIPMENT_NOT_AVAILABLE';
        ROLLBACK;
    ELSE
        -- Update equipment status
        UPDATE equipment 
        SET status = 'assigned',
            assigned_to = p_customer_id,
            assigned_date = p_start_date,
            updated_at = NOW()
        WHERE id = p_equipment_id;
        
        -- Create rental record
        INSERT INTO equipment_rentals (
            equipment_id, customer_id, rental_rate, rental_type,
            start_date, end_date, status, created_by
        ) VALUES (
            p_equipment_id, p_customer_id, p_rental_rate, p_rental_type,
            p_start_date, p_end_date, 'active', p_assigned_by
        );
        
        SET p_rental_id = LAST_INSERT_ID();
        
        -- Log the assignment
        INSERT INTO equipment_history (
            equipment_id, action, new_user_id, new_status,
            reason, changed_by
        ) VALUES (
            p_equipment_id, 'assigned', p_customer_id, 'assigned',
            'Equipment assigned to customer', p_assigned_by
        );
        
        SET p_result = 'SUCCESS';
        COMMIT;
    END IF;
END //

CREATE PROCEDURE IF NOT EXISTS ReturnEquipment(
    IN p_rental_id INT,
    IN p_return_date DATE,
    IN p_condition VARCHAR(50),
    IN p_damage_charges DECIMAL(10,2),
    IN p_notes TEXT,
    IN p_returned_by INT,
    OUT p_result VARCHAR(100)
)
BEGIN
    DECLARE v_equipment_id INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'ERROR';
        RESIGNAL;
    END;
    
    START TRANSACTION;
    
    -- Get equipment ID from rental
    SELECT equipment_id INTO v_equipment_id
    FROM equipment_rentals
    WHERE id = p_rental_id AND status = 'active';
    
    IF v_equipment_id IS NULL THEN
        SET p_result = 'RENTAL_NOT_FOUND';
        ROLLBACK;
    ELSE
        -- Update rental record
        UPDATE equipment_rentals
        SET status = 'returned',
            actual_return_date = p_return_date,
            condition_at_return = p_condition,
            damage_charges = p_damage_charges,
            return_notes = p_notes,
            updated_at = NOW()
        WHERE id = p_rental_id;
        
        -- Update equipment status
        UPDATE equipment
        SET status = 'available',
            assigned_to = NULL,
            assigned_date = NULL,
            condition_status = p_condition,
            updated_at = NOW()
        WHERE id = v_equipment_id;
        
        -- Log the return
        INSERT INTO equipment_history (
            equipment_id, action, previous_user_id, new_status,
            reason, notes, changed_by
        ) VALUES (
            v_equipment_id, 'unassigned', 
            (SELECT customer_id FROM equipment_rentals WHERE id = p_rental_id),
            'available', 'Equipment returned by customer', p_notes, p_returned_by
        );
        
        SET p_result = 'SUCCESS';
        COMMIT;
    END IF;
END //

CREATE PROCEDURE IF NOT EXISTS GetEquipmentStats(
    IN p_start_date DATE,
    IN p_end_date DATE,
    IN p_category VARCHAR(100)
)
BEGIN
    SELECT 
        COUNT(*) as total_equipment,
        COUNT(CASE WHEN status = 'available' THEN 1 END) as available_equipment,
        COUNT(CASE WHEN status = 'assigned' THEN 1 END) as assigned_equipment,
        COUNT(CASE WHEN status = 'maintenance' THEN 1 END) as maintenance_equipment,
        COUNT(CASE WHEN status = 'retired' THEN 1 END) as retired_equipment,
        SUM(COALESCE(price, equipment_price, purchase_cost)) as total_value,
        AVG(COALESCE(price, equipment_price, purchase_cost)) as avg_equipment_value,
        COUNT(CASE WHEN warranty_expires < NOW() THEN 1 END) as expired_warranties,
        COUNT(CASE WHEN warranty_expires BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY) THEN 1 END) as expiring_warranties
    FROM equipment
    WHERE (p_start_date IS NULL OR DATE(created_at) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(created_at) <= p_end_date)
      AND (p_category IS NULL OR category = p_category);
END //

DELIMITER ;

-- Create triggers for automatic updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS equipment_history_after_update
AFTER UPDATE ON equipment
FOR EACH ROW
BEGIN
    -- Log status changes
    IF OLD.status != NEW.status THEN
        INSERT INTO equipment_history (
            equipment_id, action, previous_status, new_status,
            reason, changed_by, changed_at
        ) VALUES (
            NEW.id, 'status_change', OLD.status, NEW.status,
            'Status changed', COALESCE(NEW.updated_by, 1), NOW()
        );
    END IF;
    
    -- Log assignment changes
    IF COALESCE(OLD.assigned_to, 0) != COALESCE(NEW.assigned_to, 0) THEN
        INSERT INTO equipment_history (
            equipment_id, action, previous_user_id, new_user_id,
            reason, changed_by, changed_at
        ) VALUES (
            NEW.id, 
            CASE WHEN NEW.assigned_to IS NULL THEN 'unassigned' ELSE 'assigned' END,
            OLD.assigned_to, NEW.assigned_to,
            'Assignment changed', COALESCE(NEW.updated_by, 1), NOW()
        );
    END IF;
    
    -- Log location changes
    IF COALESCE(OLD.location, '') != COALESCE(NEW.location, '') THEN
        INSERT INTO equipment_history (
            equipment_id, action, previous_location, new_location,
            reason, changed_by, changed_at
        ) VALUES (
            NEW.id, 'moved', OLD.location, NEW.location,
            'Location changed', COALESCE(NEW.updated_by, 1), NOW()
        );
    END IF;
END //

CREATE TRIGGER IF NOT EXISTS equipment_rental_after_insert
AFTER INSERT ON equipment_rentals
FOR EACH ROW
BEGIN
    -- Update equipment assignment
    UPDATE equipment 
    SET status = 'assigned',
        assigned_to = NEW.customer_id,
        assigned_date = NEW.start_date,
        updated_at = NOW()
    WHERE id = NEW.equipment_id;
END //

DELIMITER ;

-- Insert default equipment categories
INSERT IGNORE INTO equipment_categories (name, slug, description, default_depreciation_rate) VALUES
('Networking', 'networking', 'Network equipment including routers, switches, and access points', 15.00),
('Servers', 'servers', 'Server hardware and computing equipment', 20.00),
('Storage', 'storage', 'Data storage devices and systems', 20.00),
('Power', 'power', 'Power management and backup systems', 10.00),
('Cabling', 'cabling', 'Network cables and infrastructure', 5.00),
('Wireless', 'wireless', 'Wireless networking equipment', 25.00),
('Security', 'security', 'Security cameras and access control systems', 15.00),
('Telecommunications', 'telecommunications', 'Phone systems and communication equipment', 20.00),
('Monitoring', 'monitoring', 'Network monitoring and management tools', 25.00),
('Other', 'other', 'Miscellaneous equipment', 10.00);

-- Create indexes for better performance
ALTER TABLE equipment 
ADD INDEX IF NOT EXISTS idx_warranty_status (warranty_expires, status),
ADD INDEX IF NOT EXISTS idx_rental_assignment (assigned_to, assignment_type),
ADD INDEX IF NOT EXISTS idx_financial_tracking (payment_status, outstanding_amount);

ALTER TABLE equipment_history
ADD INDEX IF NOT EXISTS idx_equipment_date_action (equipment_id, changed_at, action);

ALTER TABLE equipment_maintenance
ADD INDEX IF NOT EXISTS idx_equipment_maintenance_schedule (equipment_id, scheduled_date, status);

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment_history TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment_maintenance TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment_rentals TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment_categories TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON equipment_attachments TO 'app_user'@'localhost';
-- GRANT SELECT ON equipment_summary TO 'app_user'@'localhost';
-- GRANT SELECT ON equipment_rental_summary TO 'app_user'@'localhost';
