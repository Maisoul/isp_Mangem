const { getDatabase, initDatabase } = require('../config/database');
require('dotenv').config();

async function addDefaultBandwidthPlans() {
  try {
    // Initialize database first
    await initDatabase();
    
    const db = getDatabase();
    
    // Check if plans already exist
    const existingPlans = await new Promise((resolve, reject) => {
      db.all('SELECT name FROM bandwidth_plans', (err, plans) => {
        if (err) reject(err);
        else resolve(plans);
      });
    });

    const existingPlanNames = existingPlans.map(p => p.name.toLowerCase());
    
    // Define the new bandwidth plans
    const plans = [
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Basic 10Mbps',
        plan_code: 'basic-10',
        download_speed: 10,
        upload_speed: 5,
        download_burst_mbps: 15,
        upload_burst_mbps: 8,
        burst_threshold_mbps: 8,
        burst_time_seconds: 10,
        monthly_price: 1500,
        setup_fee: 0,
        data_limit: 0, // Unlimited
        billing_cycle: 'monthly',
        mikrotik_queue_type: 'simple_queue',
        priority: 8,
        status: 'active',
        features: JSON.stringify(['Unlimited Data', '24/7 Support', 'Basic Speed']),
        description: 'Perfect for light internet usage, browsing, and basic streaming'
      },
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Standard 20Mbps',
        plan_code: 'standard-20',
        download_speed: 20,
        upload_speed: 10,
        download_burst_mbps: 30,
        upload_burst_mbps: 15,
        burst_threshold_mbps: 15,
        burst_time_seconds: 10,
        monthly_price: 2000,
        setup_fee: 0,
        data_limit: 0, // Unlimited
        billing_cycle: 'monthly',
        mikrotik_queue_type: 'simple_queue',
        priority: 6,
        status: 'active',
        features: JSON.stringify(['Unlimited Data', '24/7 Support', 'Standard Speed', 'HD Streaming']),
        description: 'Ideal for home use, HD streaming, and small office requirements'
      },
      {
        id: require('crypto').randomBytes(16).toString('hex'),
        name: 'Gold 30Mbps',
        plan_code: 'gold-30',
        download_speed: 30,
        upload_speed: 15,
        download_burst_mbps: 50,
        upload_burst_mbps: 25,
        burst_threshold_mbps: 25,
        burst_time_seconds: 15,
        monthly_price: 3000,
        setup_fee: 0,
        data_limit: 0, // Unlimited
        billing_cycle: 'monthly',
        mikrotik_queue_type: 'simple_queue',
        priority: 4,
        status: 'active',
        features: JSON.stringify(['Unlimited Data', '24/7 Support', 'High Speed', '4K Streaming', 'Gaming Optimized']),
        description: 'Premium package for businesses, heavy users, and 4K streaming'
      }
    ];

    let addedCount = 0;
    let skippedCount = 0;

    for (const plan of plans) {
      // Check if plan already exists
      if (existingPlanNames.includes(plan.name.toLowerCase())) {
        console.log(`⚠️  Plan "${plan.name}" already exists, skipping...`);
        skippedCount++;
        continue;
      }

      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO bandwidth_plans (
            id, name, plan_code, download_speed, upload_speed, 
            download_burst_mbps, upload_burst_mbps, burst_threshold_mbps, burst_time_seconds,
            monthly_price, setup_fee, data_limit, billing_cycle, 
            mikrotik_queue_type, priority, status, features, description
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            plan.id, plan.name, plan.plan_code, plan.download_speed, plan.upload_speed,
            plan.download_burst_mbps, plan.upload_burst_mbps, plan.burst_threshold_mbps, plan.burst_time_seconds,
            plan.monthly_price, plan.setup_fee, plan.data_limit, plan.billing_cycle,
            plan.mikrotik_queue_type, plan.priority, plan.status, plan.features, plan.description
          ],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      console.log(`✅ Added bandwidth plan: ${plan.name} - Ksh. ${plan.monthly_price.toLocaleString()}/month`);
      addedCount++;
    }

    console.log('\n🎉 Bandwidth Plans Setup Complete!');
    console.log(`📊 Summary: ${addedCount} plans added, ${skippedCount} plans skipped`);
    
    if (addedCount > 0) {
      console.log('\n📋 New Bandwidth Plans Added:');
      plans.forEach(plan => {
        if (!existingPlanNames.includes(plan.name.toLowerCase())) {
          console.log(`✅ ${plan.name} - Ksh. ${plan.monthly_price.toLocaleString()}/month`);
        }
      });
    }
    
    process.exit(0);

  } catch (error) {
    console.error('❌ Error adding bandwidth plans:', error);
    process.exit(1);
  }
}

// Run the script
addDefaultBandwidthPlans();
