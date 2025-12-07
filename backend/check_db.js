const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Check existing tables
db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
  if (err) {
    console.error('Error:', err.message);
    return;
  }
  
  console.log('Existing tables:', tables.map(t => t.name));
  
  // Check customers table schema
  const customersTableExists = tables.find(t => t.name === 'customers');
  if (customersTableExists) {
    console.log('\nCustomers table schema:');
    db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='customers'", (err, schema) => {
      if (err) {
        console.error('Error getting schema:', err.message);
      } else if (schema) {
        console.log(schema.sql);
      }
      
      // Also check columns
      db.all("PRAGMA table_info(customers)", (err, columns) => {
        if (err) {
          console.error('Error getting columns:', err.message);
        } else {
          console.log('\nCustomers table columns:', columns.map(c => c.name));
        }
        db.close();
      });
    });
  } else {
    console.log('\nCustomers table does not exist');
    db.close();
  }
});
