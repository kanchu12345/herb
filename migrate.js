const db = require('./config/db');
async function migrate() {
    try {
        await db.execute('ALTER TABLE products ADD COLUMN image_url VARCHAR(255) DEFAULT NULL;');
        console.log('Migration successful: Added image_url to products.');
    } catch(err) {
        console.error('Migration error:', err.message);
    }
    process.exit();
}
migrate();
