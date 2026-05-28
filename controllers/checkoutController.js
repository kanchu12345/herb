const db = require('../config/db');
const crypto = require('crypto');

exports.processCheckout = async (req, res) => {
    const {
        first_name, last_name, nic, email, phone, address, 
        parent_id, position, password, sponsor_id, product_id, total_amount
    } = req.body;
    
    // Multer handles the file upload and puts the path in req.file.path
    const bank_slip_image = req.file ? req.file.filename : null; // Save filename only for DB

    if (!bank_slip_image) {
        return res.status(400).json({ message: 'Bank slip image is required for checkout.' });
    }

    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // Determine the parent ID (if not explicitly given, default to sponsor)
            let actualSponsor = '0';
            if (sponsor_id && sponsor_id.trim() !== '') {
                const [sponsorRows] = await connection.execute('SELECT id FROM user WHERE referral_code = ?', [sponsor_id.trim()]);
                if (sponsorRows.length > 0) {
                    actualSponsor = sponsorRows[0].id.toString();
                } else {
                    connection.release();
                    return res.status(400).json({ message: 'Invalid Sponsor Referral Code provided.' });
                }
            }
            
            const actualParent = parent_id || actualSponsor;

            const newRefCode = 'LDM-' + crypto.randomBytes(3).toString('hex').toUpperCase();

            // 1. Insert User (status is 0 by default, pending order approval)
            const [userResult] = await connection.execute(
                `INSERT INTO user (f_name, l_name, nic, email, mobile, city, sponsor, side, status, password, p_package, dob, mobile_two, disticrt, referral_code) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [first_name, last_name, nic, email, phone, address, actualSponsor, position || 'left', 0, password, product_id || '1', '', '', '', newRefCode]
            );
            const newUserId = userResult.insertId;

            // 2. Setup Binary Tree placeholders
            await connection.execute(
                `INSERT INTO tree (user_id, parent, u_left, u_right) VALUES (?, ?, ?, ?)`,
                [newUserId.toString(), actualParent, '0', '0']
            );

            if (actualParent !== '0') {
                if (position === 'left') {
                    await connection.execute(`UPDATE tree SET u_left = ? WHERE user_id = ?`, [newUserId.toString(), actualParent.toString()]);
                } else if (position === 'right') {
                    await connection.execute(`UPDATE tree SET u_right = ? WHERE user_id = ?`, [newUserId.toString(), actualParent.toString()]);
                }
            }

            // 3. Initialize Wallets/Points
            await connection.execute(`INSERT INTO points (user_id, left_points, right_points) VALUES (?, 0, 0)`, [newUserId]);
            await connection.execute(`INSERT INTO income (user_id, current_bal, total_income, sale_income, debit) VALUES (?, 0, 0, 0, 0)`, [newUserId]);

            // 4. Place Order with the uploaded bank slip
            await connection.execute(
                'INSERT INTO orders (user_id, product_id, sponsor_id, position, total_amount, bank_slip_url, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [newUserId, product_id || 1, sponsor_id || '0', position || 'left', total_amount || 2500, bank_slip_image, 'pending']
            );

            await connection.commit();
            res.status(201).json({ message: 'Registration and Checkout successful! Waiting for admin approval to activate account.', userId: newUserId });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during checkout.', error: error.message });
    }
};
