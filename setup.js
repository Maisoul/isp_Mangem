#!/usr/bin/env node

/**
 * ISP Athilink Complete Setup Script
 * This script sets up the entire application for first-time use
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🚀 Starting ISP Athilink Complete Setup...\n');

async function runCommand(command, cwd = process.cwd()) {
  console.log(`📋 Running: ${command}`);
  try {
    execSync(command, { 
      cwd, 
      stdio: 'inherit',
      env: { ...process.env, FORCE_COLOR: '1' }
    });
    console.log('✅ Success!\n');
  } catch (error) {
    console.error(`❌ Error running command: ${command}`);
    console.error(error.message);
    process.exit(1);
  }
}

async function setupBackend() {
  console.log('🔧 Setting up Backend...');
  
  const backendDir = path.join(__dirname, 'backend');
  
  // Install backend dependencies
  await runCommand('npm install', backendDir);
  
  // Run database migrations
  await runCommand('npm run migrate', backendDir);
  
  // Initialize admin user
  await runCommand('npm run init-admin', backendDir);
  
  console.log('✅ Backend setup complete!\n');
}

async function setupFrontend() {
  console.log('🎨 Setting up Frontend...');
  
  // Install frontend dependencies
  await runCommand('npm install');
  
  console.log('✅ Frontend setup complete!\n');
}

async function verifySetup() {
  console.log('🔍 Verifying setup...');
  
  const backendDir = path.join(__dirname, 'backend');
  const dbPath = path.join(backendDir, 'data', 'athilink.db');
  
  if (fs.existsSync(dbPath)) {
    console.log('✅ Database created successfully');
  } else {
    console.log('❌ Database not found');
    return false;
  }
  
  const envPath = path.join(backendDir, '.env');
  if (fs.existsSync(envPath)) {
    console.log('✅ Backend environment configured');
  } else {
    console.log('❌ Backend environment not configured');
    return false;
  }
  
  const frontendEnvPath = path.join(__dirname, '.env');
  if (fs.existsSync(frontendEnvPath)) {
    console.log('✅ Frontend environment configured');
  } else {
    console.log('❌ Frontend environment not configured');
    return false;
  }
  
  return true;
}

async function displayInstructions() {
  console.log('\n🎉 Setup Complete! Here\'s how to start your ISP Athilink system:\n');
  
  console.log('📋 Starting the Application:');
  console.log('1. Start the backend server:');
  console.log('   cd backend && npm run dev');
  console.log('');
  console.log('2. In a new terminal, start the frontend:');
  console.log('   npm run dev');
  console.log('');
  
  console.log('🔐 Admin Login Credentials:');
  console.log('   Username: admin');
  console.log('   Password: Athilink@71054');
  console.log('');
  
  console.log('🌐 Application URLs:');
  console.log('   Frontend: http://localhost:5173');
  console.log('   Backend API: http://localhost:3001');
  console.log('   Health Check: http://localhost:3001/health');
  console.log('');
  
  console.log('📡 MikroTik Configuration:');
  console.log('   Default Router IP: 10.8.0.23');
  console.log('   Username: admin');
  console.log('   Password: Athilink@2025');
  console.log('   API Port: 8728');
  console.log('');
  
  console.log('⚠️  Important Notes:');
  console.log('   - Change default passwords after first login');
  console.log('   - Configure your MikroTik router API access');
  console.log('   - Update Twilio credentials in backend/.env for SMS');
  console.log('   - Update email settings in backend/.env for notifications');
  console.log('');
  
  console.log('🚀 Your ISP Athilink Management System is ready!');
}

async function main() {
  try {
    await setupBackend();
    await setupFrontend();
    
    const isSetupValid = await verifySetup();
    if (!isSetupValid) {
      console.log('❌ Setup verification failed. Please check the errors above.');
      process.exit(1);
    }
    
    await displayInstructions();
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  }
}

// Run the setup
main();
