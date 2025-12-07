-- Migration for Packages system database schema
-- This creates all necessary tables for the package management system

-- Create packages table
CREATE TABLE IF NOT EXISTS packages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    
    -- Speed configurations
    download_speed INT NOT NULL, -- in Mbps
    upload_speed INT NOT NULL, -- in Mbps
    burst_speed INT NULL, -- in Mbps
    burst_threshold INT NULL, -- in Mbps
    burst_time INT NULL, -- in seconds
    
    -- Limits and restrictions
    data_limit BIGINT NULL, -- in MB, NULL for unlimited
    time_limit INT NULL, -- in seconds, NULL for unlimited
    device_limit INT DEFAULT 1, -- max concurrent devices
    
    -- Package classification
    type ENUM('hotspot', 'pppoe', 'data_plan', 'static_ip') DEFAULT 'hotspot',
    is_trial BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    
    -- MikroTik queue configuration
    priority INT DEFAULT 8, -- 1-8, lower is higher priority
    pool_name VARCHAR(100) NULL,
    queue_type ENUM('simple', 'tree', 'pcq') DEFAULT 'simple',
    parent_queue VARCHAR(100) NULL,
    max_limit VARCHAR(50) NULL, -- e.g., "100M/100M"
    
    -- Additional settings
    grace_period INT DEFAULT 0, -- days before suspension
    auto_renew BOOLEAN DEFAULT TRUE,
    proration BOOLEAN DEFAULT TRUE,
    
    -- Metadata
    created_by INT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_name (name),
    INDEX idx_type (type),
    INDEX idx_is_active (is_active),
    INDEX idx_is_trial (is_trial),
    INDEX idx_price (price),
    INDEX idx_speed (download_speed, upload_speed),
    INDEX idx_created_at (created_at),
    INDEX idx_type_active (type, is_active),
    INDEX idx_price_range (price, is_active),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create package_addons table for additional services
CREATE TABLE IF NOT EXISTS package_addons (
    id INT PRIMARY KEY AUTO_INCREMENT,
    package_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    addon_type ENUM('static_ip', 'extra_speed', 'extra_data', 'priority_support', 'custom') DEFAULT 'custom',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_package_id (package_id),
    INDEX idx_addon_type (addon_type),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create package_pricing_tiers table for volume discounts
CREATE TABLE IF NOT EXISTS package_pricing_tiers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    package_id INT NOT NULL,
    min_months INT NOT NULL,
    max_months INT NULL,
    discount_percentage DECIMAL(5,2) DEFAULT 0.00,
    discount_amount DECIMAL(10,2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_package_id (package_id),
    INDEX idx_months_range (min_months, max_months),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create package_locations table for location-based packages
CREATE TABLE IF NOT EXISTS package_locations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    package_id INT NOT NULL,
    location_name VARCHAR(255) NOT NULL,
    location_type ENUM('city', 'region', 'building', 'area') DEFAULT 'area',
    coordinates JSON NULL, -- Store lat/lng if needed
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_package_id (package_id),
    INDEX idx_location_type (location_type),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create package_templates table for predefined package templates
CREATE TABLE IF NOT EXISTS package_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    template_name VARCHAR(255) NOT NULL,
    template_category ENUM('residential', 'business', 'student', 'trial', 'custom') DEFAULT 'residential',
    description TEXT,
    default_settings JSON NOT NULL, -- Store package configuration as JSON
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_template_name (template_name),
    INDEX idx_category (template_category),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE RESTRICT
);

-- Create package_usage_policies table for fair usage policies
CREATE TABLE IF NOT EXISTS package_usage_policies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    package_id INT NOT NULL,
    policy_name VARCHAR(255) NOT NULL,
    policy_type ENUM('data_cap', 'speed_throttle', 'time_restriction', 'content_filter') NOT NULL,
    threshold_value BIGINT NULL, -- e.g., data limit in MB
    action_type ENUM('throttle', 'suspend', 'charge_extra', 'notify') DEFAULT 'throttle',
    action_value VARCHAR(255) NULL, -- e.g., reduced speed "5M/2M"
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_package_id (package_id),
    INDEX idx_policy_type (policy_type),
    INDEX idx_is_active (is_active),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create package_statistics table for tracking package performance
CREATE TABLE IF NOT EXISTS package_statistics (
    id INT PRIMARY KEY AUTO_INCREMENT,
    package_id INT NOT NULL,
    stat_date DATE NOT NULL,
    active_subscribers INT DEFAULT 0,
    new_subscribers INT DEFAULT 0,
    churned_subscribers INT DEFAULT 0,
    total_revenue DECIMAL(12,2) DEFAULT 0.00,
    avg_usage_mb BIGINT DEFAULT 0,
    support_tickets INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_package_date (package_id, stat_date),
    INDEX idx_package_id (package_id),
    INDEX idx_stat_date (stat_date),
    INDEX idx_created_at (created_at),
    
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
);

-- Create views for common queries
CREATE OR REPLACE VIEW active_packages AS
SELECT 
    p.*,
    COUNT(c.id) as subscriber_count,
    SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue,
    AVG(CASE WHEN c.status = 'active' THEN p.price ELSE NULL END) as avg_revenue_per_user,
    MIN(p.price) OVER() as min_price,
    MAX(p.price) OVER() as max_price
FROM packages p
LEFT JOIN customers c ON p.id = c.package_id
WHERE p.is_active = 1
GROUP BY p.id;

CREATE OR REPLACE VIEW package_performance AS
SELECT 
    p.id,
    p.name,
    p.type,
    p.price,
    COUNT(c.id) as total_subscribers,
    COUNT(CASE WHEN c.status = 'active' THEN 1 END) as active_subscribers,
    COUNT(CASE WHEN c.status = 'suspended' THEN 1 END) as suspended_subscribers,
    COUNT(CASE WHEN c.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as new_subscribers_30d,
    SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue,
    AVG(CASE WHEN c.status = 'active' THEN p.price ELSE NULL END) as arpu,
    (COUNT(CASE WHEN c.status = 'active' THEN 1 END) / NULLIF(COUNT(c.id), 0)) * 100 as retention_rate
FROM packages p
LEFT JOIN customers c ON p.id = c.package_id
GROUP BY p.id, p.name, p.type, p.price;

CREATE OR REPLACE VIEW package_summary AS
SELECT 
    COUNT(*) as total_packages,
    COUNT(CASE WHEN is_active = 1 THEN 1 END) as active_packages,
    COUNT(CASE WHEN type = 'hotspot' THEN 1 END) as hotspot_packages,
    COUNT(CASE WHEN type = 'pppoe' THEN 1 END) as pppoe_packages,
    COUNT(CASE WHEN type = 'data_plan' THEN 1 END) as data_plan_packages,
    COUNT(CASE WHEN is_trial = 1 THEN 1 END) as trial_packages,
    AVG(price) as average_price,
    MIN(price) as min_price,
    MAX(price) as max_price,
    AVG(download_speed) as average_speed,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 END) as packages_today,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as packages_this_week,
    COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as packages_this_month
FROM packages;

-- Insert default package templates
INSERT IGNORE INTO package_templates (template_name, template_category, description, default_settings, created_by) VALUES
('Basic Home Internet', 'residential', 'Perfect for light browsing and social media', 
 JSON_OBJECT(
   'name', 'Basic Home',
   'price', 1500,
   'download_speed', 10,
   'upload_speed', 5,
   'type', 'hotspot',
   'device_limit', 3,
   'priority', 8
 ), 1),

('Standard Home Internet', 'residential', 'Great for streaming and video calls', 
 JSON_OBJECT(
   'name', 'Standard Home',
   'price', 2500,
   'download_speed', 25,
   'upload_speed', 10,
   'type', 'hotspot',
   'device_limit', 5,
   'priority', 6
 ), 1),

('Premium Home Internet', 'residential', 'High-speed for gaming and 4K streaming', 
 JSON_OBJECT(
   'name', 'Premium Home',
   'price', 4000,
   'download_speed', 50,
   'upload_speed', 25,
   'type', 'hotspot',
   'device_limit', 10,
   'priority', 4
 ), 1),

('Business Basic', 'business', 'Reliable connectivity for small offices', 
 JSON_OBJECT(
   'name', 'Business Basic',
   'price', 5000,
   'download_speed', 30,
   'upload_speed', 30,
   'type', 'pppoe',
   'priority', 3
 ), 1),

('Student Package', 'student', 'Affordable internet for students', 
 JSON_OBJECT(
   'name', 'Student Special',
   'price', 1000,
   'download_speed', 8,
   'upload_speed', 4,
   'type', 'hotspot',
   'device_limit', 2,
   'priority', 8
 ), 1),

('Free Trial', 'trial', 'Try our service risk-free', 
 JSON_OBJECT(
   'name', '3-Day Free Trial',
   'price', 0,
   'download_speed', 5,
   'upload_speed', 2,
   'type', 'hotspot',
   'device_limit', 1,
   'data_limit', 5120,
   'time_limit', 259200,
   'is_trial', true,
   'priority', 8
 ), 1);

-- Create stored procedures for common operations
DELIMITER //

CREATE PROCEDURE IF NOT EXISTS GetPackagesByType(IN package_type VARCHAR(50))
BEGIN
    SELECT * FROM active_packages 
    WHERE type = package_type 
    ORDER BY price ASC;
END //

CREATE PROCEDURE IF NOT EXISTS GetPopularPackages(IN limit_count INT)
BEGIN
    SELECT p.*, COUNT(c.id) as subscriber_count
    FROM packages p
    LEFT JOIN customers c ON p.id = c.package_id
    WHERE p.is_active = 1
    GROUP BY p.id
    ORDER BY subscriber_count DESC, p.price ASC
    LIMIT limit_count;
END //

CREATE PROCEDURE IF NOT EXISTS CalculatePackageRevenue(IN package_id INT, IN start_date DATE, IN end_date DATE)
BEGIN
    SELECT 
        p.name,
        p.price,
        COUNT(c.id) as subscribers,
        SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) as monthly_revenue,
        SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END) * 
        DATEDIFF(end_date, start_date) / 30 as projected_revenue
    FROM packages p
    LEFT JOIN customers c ON p.id = c.package_id
    WHERE p.id = package_id
    GROUP BY p.id, p.name, p.price;
END //

CREATE PROCEDURE IF NOT EXISTS UpdatePackageStatistics()
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE pkg_id INT;
    DECLARE cur CURSOR FOR SELECT id FROM packages WHERE is_active = 1;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;
    
    OPEN cur;
    
    read_loop: LOOP
        FETCH cur INTO pkg_id;
        IF done THEN
            LEAVE read_loop;
        END IF;
        
        INSERT INTO package_statistics (
            package_id, stat_date, active_subscribers, new_subscribers, 
            churned_subscribers, total_revenue, avg_usage_mb, support_tickets
        )
        SELECT 
            pkg_id,
            CURDATE(),
            COUNT(CASE WHEN c.status = 'active' THEN 1 END),
            COUNT(CASE WHEN c.status = 'active' AND DATE(c.created_at) = CURDATE() THEN 1 END),
            COUNT(CASE WHEN c.status = 'suspended' AND DATE(c.updated_at) = CURDATE() THEN 1 END),
            SUM(CASE WHEN c.status = 'active' THEN p.price ELSE 0 END),
            0, -- avg_usage_mb would need to be calculated from usage data
            0  -- support_tickets would need to be calculated from tickets table
        FROM packages p
        LEFT JOIN customers c ON p.id = c.package_id
        WHERE p.id = pkg_id
        GROUP BY p.id
        ON DUPLICATE KEY UPDATE
            active_subscribers = VALUES(active_subscribers),
            new_subscribers = VALUES(new_subscribers),
            churned_subscribers = VALUES(churned_subscribers),
            total_revenue = VALUES(total_revenue);
    END LOOP;
    
    CLOSE cur;
END //

DELIMITER ;

-- Create triggers for automatic statistics updates
DELIMITER //

CREATE TRIGGER IF NOT EXISTS packages_after_insert
AFTER INSERT ON packages
FOR EACH ROW
BEGIN
    INSERT INTO package_statistics (package_id, stat_date, active_subscribers, total_revenue)
    VALUES (NEW.id, CURDATE(), 0, 0.00)
    ON DUPLICATE KEY UPDATE package_id = package_id;
END //

CREATE TRIGGER IF NOT EXISTS packages_after_update
AFTER UPDATE ON packages
FOR EACH ROW
BEGIN
    -- Update statistics when package is activated/deactivated
    IF OLD.is_active != NEW.is_active THEN
        INSERT INTO package_statistics (package_id, stat_date, active_subscribers, total_revenue)
        SELECT 
            NEW.id,
            CURDATE(),
            COUNT(CASE WHEN c.status = 'active' THEN 1 END),
            SUM(CASE WHEN c.status = 'active' THEN NEW.price ELSE 0 END)
        FROM customers c
        WHERE c.package_id = NEW.id
        ON DUPLICATE KEY UPDATE
            active_subscribers = VALUES(active_subscribers),
            total_revenue = VALUES(total_revenue);
    END IF;
END //

DELIMITER ;

-- Create indexes for better performance
ALTER TABLE packages 
ADD INDEX IF NOT EXISTS idx_speed_price (download_speed, price),
ADD INDEX IF NOT EXISTS idx_type_price (type, price),
ADD INDEX IF NOT EXISTS idx_active_price (is_active, price);

-- Add foreign key constraint to customers table if it doesn't exist
-- This assumes the customers table has a package_id field
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS package_id INT NULL;
-- ALTER TABLE customers ADD INDEX IF NOT EXISTS idx_package_id (package_id);
-- ALTER TABLE customers ADD CONSTRAINT IF NOT EXISTS fk_customers_package 
--   FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE SET NULL;

-- Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON packages TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_addons TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_pricing_tiers TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_locations TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_templates TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_usage_policies TO 'app_user'@'localhost';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON package_statistics TO 'app_user'@'localhost';
-- GRANT SELECT ON active_packages TO 'app_user'@'localhost';
-- GRANT SELECT ON package_performance TO 'app_user'@'localhost';
-- GRANT SELECT ON package_summary TO 'app_user'@'localhost';
