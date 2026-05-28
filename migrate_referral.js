const db = require('./config/db');
const crypto = require('crypto');

function generateReferralCode() {
    return 'LDM-' + crypto.randomBytes(3).toString('hex').toUpperCase(); // e.g., LDM-A1B2C3
}

async function migrate() {
    try {
        // 1. Add column
        console.log('Adding referral_code column...');
        try {
            await db.execute('ALTER TABLE user ADD COLUMN referral_code VARCHAR(20) UNIQUE DEFAULT NULL');
        } catch (err) {
            if (err.code === 'ER_DUP_FIELDNAME') {
                console.log('Column already exists, proceeding to data update.');
            } else {
                throw err;
            }
        }

        // 2. Fetch all users
        const [users] = await db.execute('SELECT id FROM user WHERE referral_code IS NULL');
        console.log(`Found ${users.length} users needing referral codes.`);

        // 3. Update users
        for (const user of users) {
            let code = generateReferralCode();
            let success = false;
            while (!success) {
                try {
                    await db.execute('UPDATE user SET referral_code = ? WHERE id = ?', [code, user.id]);
                    success = true;
                } catch (updateErr) {
                    // In rare case of collision, regenerate
                    if (updateErr.code === 'ER_DUP_ENTRY') {
                        code = generateReferralCode();
                    } else {
                        throw updateErr;
                    }
                }
            }
        }
        
        console.log('Migration completed successfully.');
    } catch(err) {
        console.error('Migration error:', err.message);
    }
    process.exit();
}
migrate();
