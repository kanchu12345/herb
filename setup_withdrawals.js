const db = require('./config/db');

async function createWithdrawalsTable() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS withdrawals (
                id int NOT NULL AUTO_INCREMENT,
                user_id int NOT NULL,
                amount decimal(10,2) NOT NULL,
                status enum('pending', 'approved', 'rejected') DEFAULT 'pending',
                requested_at timestamp DEFAULT CURRENT_TIMESTAMP,
                processed_at timestamp NULL DEFAULT NULL,
                PRIMARY KEY (id)
            );
        `);
        console.log('Withdrawals table created successfully.');
        process.exit(0);
    } catch (error) {
        console.error('Error creating table:', error);
        process.exit(1);
    }
}

createWithdrawalsTable();
