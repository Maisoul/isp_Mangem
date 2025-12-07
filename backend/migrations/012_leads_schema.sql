-- Leads Management System Migration
-- This migration creates tables for lead management and tracking

-- Create leads table
CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    company VARCHAR(255),
    address TEXT,
    source VARCHAR(100) DEFAULT 'manual',
    status VARCHAR(50) DEFAULT 'new',
    interest_level VARCHAR(20) DEFAULT 'medium',
    notes TEXT,
    assigned_to INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_contact_at DATETIME,
    next_follow_up DATETIME,
    converted_at DATETIME,
    conversion_value DECIMAL(10,2),
    
    -- Foreign key constraints
    FOREIGN KEY (assigned_to) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(phone);

-- Create lead activities table for tracking interactions
CREATE TABLE IF NOT EXISTS lead_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL,
    activity_type VARCHAR(50) NOT NULL, -- call, email, meeting, note, status_change
    subject VARCHAR(255),
    description TEXT,
    activity_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    metadata JSON, -- Additional data like call duration, email open rate, etc.
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create indexes for lead activities
CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON lead_activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_activities_type ON lead_activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_lead_activities_date ON lead_activities(activity_date);

-- Create lead sources table for managing lead sources
CREATE TABLE IF NOT EXISTS lead_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Insert default lead sources
INSERT OR IGNORE INTO lead_sources (name, description) VALUES
('website', 'Website contact form or inquiry'),
('referral', 'Customer or partner referral'),
('social_media', 'Social media platforms'),
('cold_call', 'Cold calling campaigns'),
('email_campaign', 'Email marketing campaigns'),
('trade_show', 'Trade shows and events'),
('advertisement', 'Online or offline advertisements'),
('direct_mail', 'Direct mail campaigns'),
('walk_in', 'Walk-in customers'),
('manual', 'Manually added leads');

-- Create lead tags table for categorization
CREATE TABLE IF NOT EXISTS lead_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#3b82f6', -- Hex color code
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create lead_tag_assignments table (many-to-many relationship)
CREATE TABLE IF NOT EXISTS lead_tag_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    assigned_by INTEGER,
    
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES lead_tags(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES admin_users(id) ON DELETE SET NULL,
    UNIQUE(lead_id, tag_id)
);

-- Create indexes for tag assignments
CREATE INDEX IF NOT EXISTS idx_lead_tag_assignments_lead_id ON lead_tag_assignments(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_tag_assignments_tag_id ON lead_tag_assignments(tag_id);

-- Insert default lead tags
INSERT OR IGNORE INTO lead_tags (name, color, description) VALUES
('Hot Lead', '#ef4444', 'High priority leads ready to convert'),
('Warm Lead', '#f59e0b', 'Interested leads requiring nurturing'),
('Cold Lead', '#6b7280', 'Low priority or unresponsive leads'),
('Enterprise', '#8b5cf6', 'Large business opportunities'),
('SMB', '#10b981', 'Small and medium business leads'),
('Residential', '#06b6d4', 'Individual/home customers'),
('Follow Up', '#f97316', 'Requires immediate follow-up'),
('Qualified', '#22c55e', 'Sales qualified leads'),
('Unqualified', '#ef4444', 'Not a good fit for services');

-- Create lead conversion tracking
CREATE TABLE IF NOT EXISTS lead_conversions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER NOT NULL,
    converted_to_customer_id INTEGER,
    conversion_type VARCHAR(50), -- customer, opportunity, lost
    conversion_value DECIMAL(10,2),
    conversion_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    created_by INTEGER,
    
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

-- Create view for lead statistics
CREATE VIEW IF NOT EXISTS lead_stats AS
SELECT 
    COUNT(*) as total_leads,
    COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
    COUNT(CASE WHEN status = 'contacted' THEN 1 END) as contacted_leads,
    COUNT(CASE WHEN status = 'qualified' THEN 1 END) as qualified_leads,
    COUNT(CASE WHEN status = 'converted' THEN 1 END) as converted_leads,
    COUNT(CASE WHEN status = 'lost' THEN 1 END) as lost_leads,
    COUNT(CASE WHEN DATE(created_at) = DATE('now') THEN 1 END) as leads_today,
    COUNT(CASE WHEN created_at >= DATE('now', '-7 days') THEN 1 END) as leads_this_week,
    COUNT(CASE WHEN created_at >= DATE('now', '-30 days') THEN 1 END) as leads_this_month,
    AVG(conversion_value) as avg_conversion_value,
    COUNT(CASE WHEN converted_at IS NOT NULL THEN 1 END) as total_conversions
FROM leads;

-- Create view for lead source performance
CREATE VIEW IF NOT EXISTS lead_source_performance AS
SELECT 
    source,
    COUNT(*) as total_leads,
    COUNT(CASE WHEN status = 'converted' THEN 1 END) as conversions,
    ROUND(
        CAST(COUNT(CASE WHEN status = 'converted' THEN 1 END) AS FLOAT) / 
        CAST(COUNT(*) AS FLOAT) * 100, 2
    ) as conversion_rate,
    AVG(conversion_value) as avg_conversion_value,
    SUM(conversion_value) as total_conversion_value
FROM leads 
GROUP BY source
ORDER BY total_leads DESC;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER IF NOT EXISTS update_leads_timestamp 
    AFTER UPDATE ON leads
    FOR EACH ROW
BEGIN
    UPDATE leads SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

-- Create trigger for lead activity logging
CREATE TRIGGER IF NOT EXISTS log_lead_status_change
    AFTER UPDATE OF status ON leads
    FOR EACH ROW
    WHEN OLD.status != NEW.status
BEGIN
    INSERT INTO lead_activities (
        lead_id, 
        activity_type, 
        subject, 
        description,
        metadata
    ) VALUES (
        NEW.id,
        'status_change',
        'Status changed from ' || OLD.status || ' to ' || NEW.status,
        'Lead status automatically updated',
        json_object('old_status', OLD.status, 'new_status', NEW.status)
    );
END;

-- Create stored procedure equivalent using view for lead pipeline
CREATE VIEW IF NOT EXISTS lead_pipeline AS
SELECT 
    l.*,
    ls.name as source_name,
    ls.description as source_description,
    au.full_name as assigned_user_name,
    COUNT(la.id) as activity_count,
    MAX(la.activity_date) as last_activity_date,
    GROUP_CONCAT(lt.name, ', ') as tags
FROM leads l
LEFT JOIN lead_sources ls ON l.source = ls.name
LEFT JOIN admin_users au ON l.assigned_to = au.id
LEFT JOIN lead_activities la ON l.id = la.lead_id
LEFT JOIN lead_tag_assignments lta ON l.id = lta.lead_id
LEFT JOIN lead_tags lt ON lta.tag_id = lt.id
GROUP BY l.id
ORDER BY l.created_at DESC;

-- Insert sample data for testing (optional - remove in production)
INSERT OR IGNORE INTO leads (name, email, phone, company, source, status, interest_level, notes) VALUES
('John Doe', 'john.doe@example.com', '+254712345678', 'Tech Solutions Ltd', 'website', 'new', 'high', 'Interested in 50Mbps business package'),
('Jane Smith', 'jane.smith@example.com', '+254723456789', 'Creative Agency', 'referral', 'contacted', 'medium', 'Needs reliable internet for remote team'),
('Bob Wilson', 'bob.wilson@example.com', '+254734567890', 'Wilson Enterprises', 'social_media', 'qualified', 'high', 'Ready to upgrade from current ISP'),
('Alice Johnson', 'alice.johnson@example.com', '+254745678901', '', 'cold_call', 'new', 'low', 'Residential customer inquiry'),
('Mike Brown', 'mike.brown@example.com', '+254756789012', 'Brown & Associates', 'trade_show', 'contacted', 'high', 'Met at tech expo, interested in enterprise solutions');

-- Log the migration
INSERT OR IGNORE INTO audit_logs (
    user_id, 
    action, 
    entity_type, 
    entity_id, 
    details, 
    ip_address, 
    created_at
) VALUES (
    1, 
    'migration', 
    'database', 
    NULL, 
    'Leads management schema migration completed', 
    '127.0.0.1', 
    CURRENT_TIMESTAMP
);
