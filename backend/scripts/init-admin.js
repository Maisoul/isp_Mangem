const bcrypt = require('bcryptjs');
const { getDatabase, initDatabase } = require('../config/database');
require('dotenv').config();

async function createInitialAdmin() {
  try {
    // Initialize database first
    await initDatabase();
    
    const db = getDatabase();
    
    // Check if any admin exists
    const existingAdmin = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM admins', (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });

    if (existingAdmin.count > 0) {
      console.log('Admin users already exist. Skipping initialization.');
      process.exit(0);
    }

    // Create default admin user
    const adminId = require('crypto').randomBytes(16).toString('hex');
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'Athilink@71054';
    const email = process.env.ADMIN_EMAIL || 'admin@athilink.com';

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert admin user
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO admins (id, username, email, full_name, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [adminId, username, email, 'System Administrator', hashedPassword, 'super_admin'],
        function(err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    console.log('✅ Initial admin user created successfully!');
    console.log(`Username: ${username}`);
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log('\n⚠️  Please change the default password after first login!');

    // Create default bandwidth plans
    const plans = [
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Basic 10Mbps',
        download_speed: 10,
        upload_speed: 5,
        monthly_price: 1500,
        description: 'Basic internet package for light usage'
      },
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Standard 20Mbps',
        download_speed: 20,
        upload_speed: 10,
        monthly_price: 2500,
        description: 'Standard package for home and small office'
      },
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Gold 30Mbps',
        download_speed: 30,
        upload_speed: 15,
        monthly_price: 3500,
        description: 'Premium package for businesses and heavy users'
      }
    ];

    for (const plan of plans) {
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO bandwidth_plans (id, name, download_speed, upload_speed, monthly_price, description)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [plan.id, plan.name, plan.download_speed, plan.upload_speed, plan.monthly_price, plan.description],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    console.log('✅ Default bandwidth plans created successfully!');

    // Create default router entry
    const routerId = require('crypto').randomBytes(16).toString('hex');
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO routers (id, router_name, ip_address, username, password, location, router_type, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          routerId, 'Main Router', '10.8.0.23', 'admin', 'Athilink@2025',
          'Main Office', 'mikrotik', 'offline'
        ],
        function(err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    console.log('✅ Default router configuration created successfully!');
    console.log('\n🚀 Database initialization completed!');
    
    process.exit(0);

  } catch (error) {
    console.error('❌ Error initializing database:', error);
    process.exit(1);
  }
}

// Run the initialization
createInitialAdmin();
