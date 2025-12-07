const fs = require('fs');
const path = require('path');
const { getDatabase } = require('../config/database');

/**
 * Database Migration Runner
 * Runs SQL migration files to update database schema
 */

async function runMigrations() {
  const db = getDatabase();
  const migrationsDir = path.join(__dirname, '../migrations');
  
  try {
    // Create migrations tracking table if it doesn't exist
    await new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS migrations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filename TEXT UNIQUE NOT NULL,
          executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      db.run(sql, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Get list of migration files
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    console.log(`Found ${migrationFiles.length} migration files`);

    // Get already executed migrations
    const executedMigrations = await new Promise((resolve, reject) => {
      db.all('SELECT filename FROM migrations', (err, rows) => {
        if (err) reject(err);
        else resolve(rows.map(row => row.filename));
      });
    });

    // Run pending migrations
    for (const filename of migrationFiles) {
      if (executedMigrations.includes(filename)) {
        console.log(`⏭️  Skipping ${filename} (already executed)`);
        continue;
      }

      console.log(`🔄 Running migration: ${filename}`);
      
      const migrationPath = path.join(migrationsDir, filename);
      const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
      
      // Split SQL by semicolons but handle triggers and procedures properly
      const statements = [];
      let currentStatement = '';
      let inTrigger = false;
      let beginCount = 0;
      
      const lines = migrationSQL.split('\n');
      
      for (let line of lines) {
        // Remove comments
        const commentIndex = line.indexOf('--');
        if (commentIndex !== -1) {
          line = line.substring(0, commentIndex);
        }
        
        line = line.trim();
        if (line.length === 0) continue;
        
        currentStatement += line + '\n';
        
        // Check for trigger/procedure start
        if (line.toUpperCase().includes('CREATE TRIGGER') || line.toUpperCase().includes('CREATE PROCEDURE')) {
          inTrigger = true;
        }
        
        // Count BEGIN/END blocks
        if (line.toUpperCase().includes('BEGIN')) {
          beginCount++;
        }
        if (line.toUpperCase().includes('END')) {
          beginCount--;
        }
        
        // Check for statement end
        if (line.endsWith(';')) {
          if (!inTrigger || (inTrigger && beginCount === 0)) {
            // Statement is complete
            statements.push(currentStatement.trim());
            currentStatement = '';
            inTrigger = false;
            beginCount = 0;
          }
        }
      }
      
      // Add any remaining statement
      if (currentStatement.trim().length > 0) {
        statements.push(currentStatement.trim());
      }
      
      // Filter out empty statements
      const cleanStatements = statements
        .filter(stmt => stmt.length > 0)
        .filter(stmt => {
          const firstNonEmptyLine = stmt.split('\n').find(line => line.trim().length > 0);
          return firstNonEmptyLine && !firstNonEmptyLine.trim().startsWith('--');
        });
      
      console.log(`   📋 Found ${cleanStatements.length} statements to execute`);
      cleanStatements.forEach((stmt, i) => {
        console.log(`   ${i+1}. ${stmt.substring(0, 50)}...`);
      });

      for (const statement of cleanStatements) {
        try {
          console.log(`   🔍 Executing: ${statement.substring(0, 100)}...`);
          await new Promise((resolve, reject) => {
            db.run(statement, (err) => {
              if (err) {
                // Ignore certain types of errors that are expected
                if (err.message.includes('duplicate column name') || 
                    err.message.includes('no such column') ||
                    err.message.includes('no such table')) {
                  console.log(`   ⚠️  Expected error, skipping: ${err.message}`);
                  resolve();
                } else {
                  reject(err);
                }
              } else {
                console.log(`   ✅ Success`);
                resolve();
              }
            });
          });
        } catch (error) {
          console.error(`   ❌ Error executing statement: ${statement}`);
          throw error;
        }
      }

      // Mark migration as executed
      await new Promise((resolve, reject) => {
        db.run('INSERT INTO migrations (filename) VALUES (?)', [filename], (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      console.log(`✅ Completed migration: ${filename}`);
    }

    console.log('🎉 All migrations completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migrations if this script is executed directly
if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migration process finished');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration process failed:', error);
      process.exit(1);
    });
}

module.exports = { runMigrations };
