# ISP Athilink Management System - Production Ready

## 🚀 **System Overview**

The ISP Athilink Management System has been completely refactored and cleaned up for production deployment. The system now includes only the essential features required for ISP operations with a streamlined architecture.

## 📋 **Navigation Structure**

### **Main**
- **Dashboard** - System overview and key metrics

### **Users**
- **Active Users** - Real-time user session monitoring
- **Users** - Customer management and user administration
- **Tickets** - Support ticket management system
- **Leads** - Lead management and conversion tracking

### **Finance**
- **Packages** - Service package management
- **Payments** - Payment processing and tracking
- **Vouchers** - Voucher system for prepaid services

### **Communication**
- **SMS** - SMS messaging and campaigns
- **Emails** - Email communication management

### **Devices**
- **MikroTik** - Router management and configuration
- **Equipment** - Equipment inventory and rental management

### **System**
- **Automation** - Automated processes and workflows
- **Audit Logs** - System activity and compliance logging
- **Admin Management** - Administrator user management

## 🗂️ **File Structure**

### **Frontend (React + Vite)**
```
src/
├── api/
│   └── apiClient.js          # Clean API client with required entities only
├── components/
│   ├── auth/
│   │   └── LoginForm.jsx     # Authentication component
│   └── ui/                   # Reusable UI components
├── lib/
│   └── utils.js             # Utility functions
├── App.jsx                  # Main application with clean routes
├── main.jsx                 # Application entry point
└── index.css               # Global styles

Pages/                       # Page components (required only)
├── Dashboard.jsx
├── ActiveUsers.jsx
├── Users.jsx
├── Tickets.jsx
├── Leads.jsx
├── Packages.jsx
├── Payments.jsx
├── Vouchers.jsx
├── SMS.jsx
├── Emails.jsx
├── MikroTik.jsx
├── Equipment.jsx
├── Automation.jsx
├── AuditLogs.jsx
└── AdminManagement.jsx

Layout.jsx                   # Main layout with clean navigation
```

### **Backend (Node.js + Express)**
```
backend/
├── config/
│   └── database.js         # Database configuration
├── middleware/
│   └── auth.js            # Authentication middleware
├── routes/                # API routes (required only)
│   ├── auth.js
│   ├── activeUsers.js
│   ├── users.js
│   ├── tickets.js
│   ├── leads.js
│   ├── packages.js
│   ├── payments.js
│   ├── vouchers.js
│   ├── sms.js
│   ├── emails.js
│   ├── mikrotik.js
│   ├── equipment.js
│   ├── automation.js
│   ├── auditLogs.js
│   └── admin.js
├── models/                # Data models (required only)
│   ├── AuditLog.js
│   ├── AutomationConfig.js
│   ├── Payment.js
│   └── SMSLog.js
├── migrations/            # Database migrations
│   ├── 002_active_users_tables.sql
│   ├── 003_users_schema_update.sql
│   ├── 004_tickets_schema.sql
│   ├── 005_packages_schema.sql
│   ├── 006_payments_schema.sql
│   ├── 007_vouchers_schema.sql
│   ├── 008_sms_schema.sql
│   ├── 009_emails_schema.sql
│   ├── 010_mikrotik_schema.sql
│   └── 011_equipment_schema.sql
└── server.js             # Main server file with clean routes
```

## 🔧 **API Endpoints**

### **Authentication**
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user
- `POST /api/auth/change-password` - Change password

### **Users Management**
- `GET /api/active-users/sessions` - Get active user sessions
- `POST /api/active-users/disconnect/{id}` - Disconnect user session
- `GET /api/users` - List all users
- `POST /api/users` - Create new user
- `PUT /api/users/{id}` - Update user
- `DELETE /api/users/{id}` - Delete user
- `POST /api/users/bulk-delete` - Bulk delete users

### **Tickets & Leads**
- `GET /api/tickets` - List tickets
- `POST /api/tickets` - Create ticket
- `PUT /api/tickets/{id}` - Update ticket
- `DELETE /api/tickets/{id}` - Delete ticket
- `GET /api/leads` - List leads
- `POST /api/leads` - Create lead
- `PUT /api/leads/{id}` - Update lead
- `DELETE /api/leads/{id}` - Delete lead

### **Finance**
- `GET /api/packages` - List packages
- `POST /api/packages` - Create package
- `PUT /api/packages/{id}` - Update package
- `DELETE /api/packages/{id}` - Delete package
- `GET /api/payments` - List payments
- `POST /api/payments` - Create payment
- `GET /api/vouchers` - List vouchers
- `POST /api/vouchers` - Create voucher

### **Communication**
- `GET /api/sms` - List SMS messages
- `POST /api/sms` - Send SMS
- `POST /api/sms/bulk-send` - Send bulk SMS
- `GET /api/emails` - List emails
- `POST /api/emails` - Send email
- `POST /api/emails/bulk-resend` - Resend emails

### **Devices**
- `GET /api/mikrotik` - List MikroTik routers
- `POST /api/mikrotik` - Add router
- `POST /api/mikrotik/test-connection` - Test router connection
- `POST /api/mikrotik/{id}/action` - Execute router action
- `GET /api/equipment` - List equipment
- `POST /api/equipment` - Add equipment
- `POST /api/equipment/{id}/assign` - Assign equipment
- `POST /api/equipment/{id}/unassign` - Unassign equipment

### **System**
- `GET /api/automation` - List automation configs
- `POST /api/automation/{id}/toggle` - Toggle automation
- `GET /api/audit-logs` - List audit logs
- `POST /api/audit-logs/cleanup` - Cleanup old logs
- `GET /api/admin` - List admin users
- `POST /api/admin` - Create admin user

## 🗄️ **Database Schema**

### **Core Tables**
- `admin_users` - Administrator accounts
- `customers` - Customer/user accounts
- `audit_logs` - System activity logs
- `automation_configs` - Automation settings

### **Users & Sessions**
- `active_sessions` - Real-time user sessions
- `session_history` - Historical session data
- `user_packages` - User package assignments
- `user_statistics` - User usage statistics

### **Support & Sales**
- `tickets` - Support tickets
- `ticket_comments` - Ticket conversations
- `leads` - Sales leads
- `lead_activities` - Lead interaction history

### **Finance**
- `packages` - Service packages
- `package_features` - Package feature definitions
- `payments` - Payment records
- `payment_methods` - Available payment methods
- `vouchers` - Voucher system
- `voucher_redemptions` - Voucher usage tracking

### **Communication**
- `sms_messages` - SMS message logs
- `sms_templates` - SMS templates
- `email_messages` - Email message logs
- `email_templates` - Email templates
- `email_campaigns` - Email campaigns

### **Equipment & Network**
- `mikrotik_routers` - Router inventory
- `router_interfaces` - Router network interfaces
- `router_monitoring` - Router health monitoring
- `equipment` - Equipment inventory
- `equipment_rentals` - Equipment rental tracking
- `equipment_maintenance` - Maintenance schedules

## 🚀 **Deployment Instructions**

### **Prerequisites**
- Node.js 18+ installed
- SQLite3 or MySQL database
- PM2 for process management (optional)

### **Backend Setup**
```bash
cd backend
npm install
npm run migrate
npm start
```

### **Frontend Setup**
```bash
npm install
npm run build
npm run preview
```

### **Environment Variables**
Create `.env` files in both root and backend directories:

**Backend `.env`:**
```env
PORT=3002
NODE_ENV=production
JWT_SECRET=your-jwt-secret-key
DB_HOST=localhost
DB_PORT=3306
DB_NAME=isp_athilink
DB_USER=your-db-user
DB_PASS=your-db-password
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

**Frontend `.env`:**
```env
VITE_API_URL=http://localhost:3002/api
```

### **Production Deployment**
1. Build the frontend: `npm run build`
2. Serve static files with nginx or similar
3. Run backend with PM2: `pm2 start backend/server.js --name "isp-athilink-api"`
4. Configure reverse proxy for API endpoints

## 🔐 **Admin Credentials**
- **Username:** admin
- **Password:** Athilink@71054
- **Role:** super_admin

## 📊 **Key Features**

### **Dashboard**
- Real-time system metrics
- User activity overview
- Financial summaries
- Equipment status

### **User Management**
- Active session monitoring
- Bulk user operations
- Package assignments
- Usage tracking

### **Support System**
- Ticket management
- Lead tracking
- Customer communication
- Automated workflows

### **Financial Management**
- Package configuration
- Payment processing
- Voucher system
- Revenue tracking

### **Communication Tools**
- SMS campaigns
- Email marketing
- Template management
- Delivery tracking

### **Network Management**
- MikroTik integration
- Equipment inventory
- Rental management
- Maintenance scheduling

### **System Administration**
- Audit logging
- Automation rules
- Admin user management
- Security monitoring

## 🛡️ **Security Features**
- JWT-based authentication
- Role-based access control
- Rate limiting
- Input validation
- SQL injection protection
- XSS protection
- CSRF protection
- Audit logging

## 📈 **Performance Optimizations**
- Database indexing
- Query optimization
- Caching strategies
- Lazy loading
- Code splitting
- Asset compression
- CDN integration ready

## 🔧 **Maintenance**
- Automated database backups
- Log rotation
- Performance monitoring
- Health checks
- Error tracking
- Update procedures

## 📞 **Support**
For technical support and maintenance, contact the development team with system logs and error details.

---

**System Status:** ✅ Production Ready
**Last Updated:** October 27, 2025
**Version:** 1.0.0
