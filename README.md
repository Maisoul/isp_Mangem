# ISP Athilink Management System

A comprehensive full-stack ISP management and billing system built with React, Node.js, and SQLite. This system provides complete management of ISP operations including customer management, billing, network infrastructure, and communications.

## 🚀 Features

### Core Management
- **Customer Management**: Complete CRUD operations for customers with PPPoE, Hotspot, and Static IP support
- **Billing System**: Automated invoice generation, payment processing, and account balance tracking
- **Network Management**: Router management with MikroTik integration and session monitoring
- **Admin Management**: Multi-level admin user management with role-based access control

### Automation & Integration
- **MikroTik Integration**: Direct API integration for user import and network management
- **SMS Notifications**: Twilio-powered SMS system for customer communications
- **Automated Billing**: Scheduled invoice generation and payment reminders
- **Audit Logging**: Comprehensive activity tracking for compliance

### Technical Features
- **Modern Tech Stack**: React 19, Node.js, Express, SQLite
- **Security**: JWT authentication, bcrypt password hashing, rate limiting
- **Real-time Updates**: React Query for efficient data synchronization
- **Responsive Design**: TailwindCSS with modern UI components

## 📋 Prerequisites

- Node.js 18+ and npm
- Git
- MikroTik router with API access (optional)
- Twilio account for SMS (optional)

## 🛠️ Quick Setup

### 1. Clone and Setup
```bash
git clone <repository-url>
cd isp_Athilink
npm run setup
```

The setup script will:
- Install all dependencies (frontend and backend)
- Initialize the SQLite database
- Create the super admin user
- Configure default settings

### 2. Start the Application

#### Option A: Start Both Services
```bash
npm run start:all
```

#### Option B: Start Individually
```bash
# Terminal 1 - Backend
npm run start:backend

# Terminal 2 - Frontend  
npm run start:frontend
```

### 3. Access the System
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health

## 🔐 Default Login Credentials

```
Username: admin
Password: Athilink@71054
```

**⚠️ Important**: Change the default password immediately after first login!

## 📡 MikroTik Configuration

### Default Router Settings
```
IP Address: 10.8.0.23
Username: admin
Password: Athilink@2025
API Port: 8728
```

### Enable MikroTik API
1. Connect to your MikroTik router
2. Enable API service:
   ```
   /ip service enable api
   /ip service set api port=8728
   ```
3. Create API user (if needed):
   ```
   /user add name=api-user password=your-password group=full
   ```

## 🗄️ Database Schema

The system uses SQLite with the following main entities:

- **admins**: Admin user accounts
- **customers**: Customer information and service details
- **bandwidth_plans**: Internet service plans
- **invoices**: Billing and invoice management
- **payments**: Payment tracking and processing
- **routers**: Network router management
- **sessions**: Active user sessions
- **sms_logs**: SMS communication history
- **audit_logs**: System activity tracking

## 🔧 Configuration

### Backend Environment (.env)
```env
# Database
DATABASE_PATH=./data/athilink.db

# JWT Security
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=24h

# MikroTik Configuration
MIKROTIK_HOST=10.8.0.23
MIKROTIK_USERNAME=admin
MIKROTIK_PASSWORD=Athilink@2025
MIKROTIK_PORT=8728

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=your-twilio-phone-number

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# Server Configuration
PORT=3001
NODE_ENV=development

# Admin Credentials
ADMIN_USERNAME=admin
ADMIN_PASSWORD=Athilink@71054
ADMIN_EMAIL=admin@athilink.com
```

### Frontend Environment (.env)
```env
# API Configuration
VITE_API_URL=http://localhost:3001/api

# Development Mode
VITE_NODE_ENV=development

# Feature Flags
VITE_ENABLE_MOCK_DATA=false
VITE_ENABLE_DEBUG=true
```

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/login` - Admin login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout
- `POST /api/auth/change-password` - Change password

### Core Entities
- `/api/customers/*` - Customer management
- `/api/invoices/*` - Invoice operations
- `/api/payments/*` - Payment processing
- `/api/routers/*` - Router management
- `/api/sessions/*` - Session monitoring
- `/api/bandwidth-plans/*` - Plan management
- `/api/sms-logs/*` - SMS operations
- `/api/admin/*` - Admin user management

### MikroTik Integration
- `POST /api/mikrotik/test-connection` - Test router connection
- `POST /api/mikrotik/import-users` - Import users from MikroTik
- `GET /api/mikrotik/system-info/:router_id` - Get router system info
- `GET /api/mikrotik/active-sessions/:router_id` - Get active sessions

## 🚀 Deployment

### Production Setup
1. Update environment variables for production
2. Change default passwords and JWT secrets
3. Configure proper database backups
4. Set up SSL certificates
5. Configure firewall rules

### Docker Deployment (Optional)
```dockerfile
# Dockerfile example
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
RUN npm run build
EXPOSE 3001
CMD ["npm", "start"]
```

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt rounds
- **Rate Limiting**: API request rate limiting
- **Input Validation**: Express-validator for request validation
- **SQL Injection Protection**: Parameterized queries
- **CORS Configuration**: Controlled cross-origin requests
- **Audit Logging**: Complete activity tracking

## 📊 Monitoring & Maintenance

### Health Checks
- Backend health: `GET /health`
- Database connectivity check
- MikroTik router status monitoring

### Backup Procedures
```bash
# Database backup
cp backend/data/athilink.db backup/athilink_$(date +%Y%m%d_%H%M%S).db

# Configuration backup
tar -czf backup/config_$(date +%Y%m%d_%H%M%S).tar.gz backend/.env .env
```

### Log Management
- Application logs: Console output and file logging
- Audit logs: Database-stored activity tracking
- Error tracking: Structured error logging

## 🛠️ Development

### Project Structure
```
isp_Athilink/
├── backend/                 # Node.js backend
│   ├── config/             # Database configuration
│   ├── middleware/         # Authentication & logging
│   ├── models/            # Data models
│   ├── routes/            # API endpoints
│   └── scripts/           # Setup & migration scripts
├── src/                   # React frontend
│   ├── api/              # API client
│   ├── components/       # UI components
│   └── lib/              # Utilities
├── Pages/                # Page components
└── Components/           # Shared components
```

### Available Scripts

#### Backend
- `npm run dev` - Start development server
- `npm run migrate` - Run database migrations
- `npm run init-admin` - Initialize admin user
- `npm run setup` - Complete setup

#### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## 🤝 Support

For support and questions:
1. Check the troubleshooting section below
2. Review the API documentation
3. Check system logs for errors

## 🔧 Troubleshooting

### Common Issues

#### Database Connection Error
```bash
# Recreate database
cd backend
rm -f data/athilink.db
npm run migrate
npm run init-admin
```

#### MikroTik Connection Failed
1. Verify router IP and credentials
2. Check API service is enabled
3. Ensure network connectivity
4. Verify firewall settings

#### Frontend Build Issues
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Performance Optimization
- Enable database indexing for large datasets
- Implement pagination for large result sets
- Configure proper caching strategies
- Monitor memory usage and optimize queries

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🎯 Roadmap

- [ ] Multi-tenant support
- [ ] Advanced reporting dashboard
- [ ] Mobile application
- [ ] Integration with more router brands
- [ ] Advanced automation rules
- [ ] Customer self-service portal

---

**ISP Athilink Management System** - Complete ISP operations management solution.
