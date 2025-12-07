#!/usr/bin/env node

/**
 * ISP Athilink System Validation Script
 * This script validates the entire system setup and functionality
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🔍 ISP Athilink System Validation\n');

let validationResults = {
  passed: 0,
  failed: 0,
  warnings: 0,
  issues: []
};

function logResult(test, status, message) {
  const icons = { pass: '✅', fail: '❌', warn: '⚠️' };
  console.log(`${icons[status]} ${test}: ${message}`);
  
  if (status === 'pass') validationResults.passed++;
  else if (status === 'fail') {
    validationResults.failed++;
    validationResults.issues.push({ test, message, severity: 'error' });
  } else if (status === 'warn') {
    validationResults.warnings++;
    validationResults.issues.push({ test, message, severity: 'warning' });
  }
}

function checkFileExists(filePath, description) {
  const exists = fs.existsSync(filePath);
  logResult(
    description,
    exists ? 'pass' : 'fail',
    exists ? 'Found' : 'Missing'
  );
  return exists;
}

function checkPackageJson() {
  console.log('\n📦 Checking Package Configuration...');
  
  // Check root package.json
  const rootPkg = path.join(__dirname, 'package.json');
  if (checkFileExists(rootPkg, 'Root package.json')) {
    try {
      const pkg = JSON.parse(fs.readFileSync(rootPkg, 'utf8'));
      
      // Check required scripts
      const requiredScripts = ['dev', 'build', 'setup', 'start:all'];
      requiredScripts.forEach(script => {
        if (pkg.scripts && pkg.scripts[script]) {
          logResult(`Script: ${script}`, 'pass', 'Configured');
        } else {
          logResult(`Script: ${script}`, 'fail', 'Missing');
        }
      });
      
      // Check dependencies
      const requiredDeps = ['react', '@tanstack/react-query', 'lucide-react'];
      requiredDeps.forEach(dep => {
        if (pkg.dependencies && pkg.dependencies[dep]) {
          logResult(`Dependency: ${dep}`, 'pass', `Version: ${pkg.dependencies[dep]}`);
        } else {
          logResult(`Dependency: ${dep}`, 'fail', 'Missing');
        }
      });
      
    } catch (error) {
      logResult('Root package.json parsing', 'fail', error.message);
    }
  }
  
  // Check backend package.json
  const backendPkg = path.join(__dirname, 'backend', 'package.json');
  if (checkFileExists(backendPkg, 'Backend package.json')) {
    try {
      const pkg = JSON.parse(fs.readFileSync(backendPkg, 'utf8'));
      
      // Check backend scripts
      const requiredScripts = ['start', 'dev', 'migrate', 'init-admin'];
      requiredScripts.forEach(script => {
        if (pkg.scripts && pkg.scripts[script]) {
          logResult(`Backend Script: ${script}`, 'pass', 'Configured');
        } else {
          logResult(`Backend Script: ${script}`, 'fail', 'Missing');
        }
      });
      
      // Check backend dependencies
      const requiredDeps = ['express', 'sqlite3', 'bcryptjs', 'jsonwebtoken'];
      requiredDeps.forEach(dep => {
        if (pkg.dependencies && pkg.dependencies[dep]) {
          logResult(`Backend Dependency: ${dep}`, 'pass', `Version: ${pkg.dependencies[dep]}`);
        } else {
          logResult(`Backend Dependency: ${dep}`, 'fail', 'Missing');
        }
      });
      
    } catch (error) {
      logResult('Backend package.json parsing', 'fail', error.message);
    }
  }
}

function checkEnvironmentFiles() {
  console.log('\n🔧 Checking Environment Configuration...');
  
  // Check backend .env
  const backendEnv = path.join(__dirname, 'backend', '.env');
  if (checkFileExists(backendEnv, 'Backend .env file')) {
    try {
      const envContent = fs.readFileSync(backendEnv, 'utf8');
      
      const requiredVars = [
        'JWT_SECRET', 'DATABASE_PATH', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'
      ];
      
      requiredVars.forEach(varName => {
        if (envContent.includes(`${varName}=`)) {
          logResult(`Backend Env: ${varName}`, 'pass', 'Configured');
        } else {
          logResult(`Backend Env: ${varName}`, 'fail', 'Missing');
        }
      });
      
      // Check for default values that should be changed
      if (envContent.includes('your-super-secret-jwt-key-change-this-in-production')) {
        logResult('JWT Secret Security', 'warn', 'Using default JWT secret - change for production');
      } else {
        logResult('JWT Secret Security', 'pass', 'Custom JWT secret configured');
      }
      
    } catch (error) {
      logResult('Backend .env parsing', 'fail', error.message);
    }
  }
  
  // Check frontend .env
  const frontendEnv = path.join(__dirname, '.env');
  if (checkFileExists(frontendEnv, 'Frontend .env file')) {
    try {
      const envContent = fs.readFileSync(frontendEnv, 'utf8');
      
      if (envContent.includes('VITE_API_URL=')) {
        logResult('Frontend API URL', 'pass', 'Configured');
      } else {
        logResult('Frontend API URL', 'fail', 'Missing VITE_API_URL');
      }
      
    } catch (error) {
      logResult('Frontend .env parsing', 'fail', error.message);
    }
  }
}

function checkDatabaseSetup() {
  console.log('\n🗄️ Checking Database Setup...');
  
  const dbPath = path.join(__dirname, 'backend', 'data', 'athilink.db');
  if (checkFileExists(dbPath, 'SQLite Database')) {
    try {
      const stats = fs.statSync(dbPath);
      if (stats.size > 0) {
        logResult('Database Size', 'pass', `${Math.round(stats.size / 1024)}KB`);
      } else {
        logResult('Database Size', 'warn', 'Database file is empty');
      }
    } catch (error) {
      logResult('Database Stats', 'fail', error.message);
    }
  }
  
  // Check migration files
  const migrationsDir = path.join(__dirname, 'backend', 'migrations');
  if (fs.existsSync(migrationsDir)) {
    const migrations = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));
    logResult('Migration Files', 'pass', `${migrations.length} migration(s) found`);
  } else {
    logResult('Migration Files', 'warn', 'No migrations directory found');
  }
}

function checkCoreFiles() {
  console.log('\n📁 Checking Core Files...');
  
  const coreFiles = [
    { path: 'backend/server.js', desc: 'Backend Server' },
    { path: 'backend/config/database.js', desc: 'Database Config' },
    { path: 'backend/middleware/auth.js', desc: 'Auth Middleware' },
    { path: 'backend/routes/auth.js', desc: 'Auth Routes' },
    { path: 'backend/routes/customers.js', desc: 'Customer Routes' },
    { path: 'backend/routes/mikrotik.js', desc: 'MikroTik Routes' },
    { path: 'backend/scripts/init-admin.js', desc: 'Admin Init Script' },
    { path: 'src/App.jsx', desc: 'Frontend App' },
    { path: 'src/api/apiClient.js', desc: 'API Client' },
    { path: 'Layout.jsx', desc: 'Layout Component' },
    { path: 'Pages/Dashboard.jsx', desc: 'Dashboard Page' },
    { path: 'Pages/AdminManagement.jsx', desc: 'Admin Management' },
    { path: 'Pages/ImportCustomers.jsx', desc: 'Import Customers' }
  ];
  
  coreFiles.forEach(file => {
    checkFileExists(path.join(__dirname, file.path), file.desc);
  });
}

function checkUIComponents() {
  console.log('\n🎨 Checking UI Components...');
  
  const uiComponents = [
    'button.jsx', 'card.jsx', 'input.jsx', 'dialog.jsx', 
    'alert.jsx', 'badge.jsx', 'select.jsx', 'tabs.jsx'
  ];
  
  const uiDir = path.join(__dirname, 'src', 'components', 'ui');
  if (fs.existsSync(uiDir)) {
    uiComponents.forEach(component => {
      const componentPath = path.join(uiDir, component);
      checkFileExists(componentPath, `UI Component: ${component}`);
    });
  } else {
    logResult('UI Components Directory', 'fail', 'Missing src/components/ui directory');
  }
}

function checkAPIEndpoints() {
  console.log('\n🌐 Checking API Route Files...');
  
  const apiRoutes = [
    'auth.js', 'customers.js', 'invoices.js', 'payments.js',
    'routers.js', 'sessions.js', 'bandwidthPlans.js', 
    'auditLogs.js', 'smsLogs.js', 'admin.js', 'automation.js', 'mikrotik.js'
  ];
  
  const routesDir = path.join(__dirname, 'backend', 'routes');
  if (fs.existsSync(routesDir)) {
    apiRoutes.forEach(route => {
      const routePath = path.join(routesDir, route);
      checkFileExists(routePath, `API Route: ${route}`);
    });
  } else {
    logResult('API Routes Directory', 'fail', 'Missing backend/routes directory');
  }
}

function checkSecurity() {
  console.log('\n🔒 Checking Security Configuration...');
  
  // Check if default passwords are being used
  const backendEnv = path.join(__dirname, 'backend', '.env');
  if (fs.existsSync(backendEnv)) {
    const envContent = fs.readFileSync(backendEnv, 'utf8');
    
    if (envContent.includes('Athilink@71054')) {
      logResult('Default Admin Password', 'warn', 'Using default password - change immediately');
    } else {
      logResult('Default Admin Password', 'pass', 'Custom password configured');
    }
    
    if (envContent.includes('your-super-secret-jwt-key')) {
      logResult('JWT Secret', 'warn', 'Using default JWT secret - change for production');
    } else {
      logResult('JWT Secret', 'pass', 'Custom JWT secret configured');
    }
  }
  
  // Check auth middleware
  const authMiddleware = path.join(__dirname, 'backend', 'middleware', 'auth.js');
  if (fs.existsSync(authMiddleware)) {
    const authContent = fs.readFileSync(authMiddleware, 'utf8');
    
    if (authContent.includes('authenticateToken') && authContent.includes('requireAdmin')) {
      logResult('Auth Middleware', 'pass', 'Authentication functions found');
    } else {
      logResult('Auth Middleware', 'fail', 'Missing authentication functions');
    }
  }
}

function generateReport() {
  console.log('\n📊 Validation Summary');
  console.log('='.repeat(50));
  console.log(`✅ Passed: ${validationResults.passed}`);
  console.log(`❌ Failed: ${validationResults.failed}`);
  console.log(`⚠️  Warnings: ${validationResults.warnings}`);
  
  if (validationResults.issues.length > 0) {
    console.log('\n🚨 Issues Found:');
    validationResults.issues.forEach((issue, index) => {
      const icon = issue.severity === 'error' ? '❌' : '⚠️';
      console.log(`${index + 1}. ${icon} ${issue.test}: ${issue.message}`);
    });
  }
  
  console.log('\n💡 Next Steps:');
  
  if (validationResults.failed > 0) {
    console.log('❌ Critical issues found - system may not function properly');
    console.log('   → Fix the failed checks before proceeding');
  } else if (validationResults.warnings > 0) {
    console.log('⚠️  System should work but has security/configuration warnings');
    console.log('   → Address warnings for production deployment');
  } else {
    console.log('✅ All validations passed - system is ready!');
    console.log('   → Run "npm run start:all" to launch the application');
  }
  
  console.log('\n🚀 Quick Start:');
  console.log('1. npm run start:all     # Start both frontend and backend');
  console.log('2. Open http://localhost:5173');
  console.log('3. Login with admin / Athilink@71054');
  console.log('4. Change default password immediately');
}

// Run all validations
async function runValidation() {
  try {
    checkPackageJson();
    checkEnvironmentFiles();
    checkDatabaseSetup();
    checkCoreFiles();
    checkUIComponents();
    checkAPIEndpoints();
    checkSecurity();
    
    generateReport();
    
  } catch (error) {
    console.error('❌ Validation failed:', error.message);
    process.exit(1);
  }
}

// Execute validation
runValidation();
