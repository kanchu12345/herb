const db = require('../config/db');

exports.getDashboardStats = async (req, res) => {
    try {
        const [[{ totalUsers }]] = await db.execute('SELECT COUNT(*) as totalUsers FROM user');
        const [[{ pendingOrders }]] = await db.execute('SELECT COUNT(*) as pendingOrders FROM orders WHERE status = "pending"');
        const [[{ totalSales }]] = await db.execute('SELECT IFNULL(SUM(total_amount), 0) as totalSales FROM orders WHERE status = "approved"');
        
        res.status(200).json({ totalUsers, pendingOrders, totalSales });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getUsers = async (req, res) => {
    try {
        const [users] = await db.execute(`
            SELECT u.id, u.f_name as first_name, u.l_name as last_name, u.email, u.status, u.date as join_date, 
                   s.f_name as sponsor_name, p.left_points, p.right_points
            FROM user u
            LEFT JOIN user s ON u.sponsor = s.id
            LEFT JOIN points p ON u.id = p.user_id
            ORDER BY u.id DESC
        `);
        res.status(200).json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getOrders = async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT o.*, u.f_name, u.l_name, p.name as product_name
            FROM orders o
            JOIN user u ON o.user_id = u.id
            JOIN products p ON o.product_id = p.id
            ORDER BY o.created_at DESC
        `);
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.addProduct = async (req, res) => {
    try {
        const { name, price, courier_charge, point_value, badge_text, icon } = req.body;
        const image_url = req.file ? `/uploads/${req.file.filename}` : null;
        const [result] = await db.execute(
            'INSERT INTO products (name, price, courier_charge, point_value, badge_text, icon, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [name, price, courier_charge || 0, point_value || 1, badge_text || null, icon || 'fa-box', image_url]
        );
        res.status(201).json({ message: 'Product added successfully', id: result.insertId, image_url });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, price, courier_charge, point_value, badge_text, icon } = req.body;
        const image_url = req.file ? `/uploads/${req.file.filename}` : null;
        
        if (image_url) {
            await db.execute(
                'UPDATE products SET name = ?, price = ?, courier_charge = ?, point_value = ?, badge_text = ?, icon = ?, image_url = ? WHERE id = ?',
                [name, price, courier_charge, point_value, badge_text || null, icon || 'fa-box', image_url, id]
            );
        } else {
            await db.execute(
                'UPDATE products SET name = ?, price = ?, courier_charge = ?, point_value = ?, badge_text = ?, icon = ? WHERE id = ?',
                [name, price, courier_charge, point_value, badge_text || null, icon || 'fa-box', id]
            );
        }
        res.status(200).json({ message: 'Product updated successfully', image_url });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;
        await db.execute('DELETE FROM products WHERE id = ?', [id]);
        res.status(200).json({ message: 'Product deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getWithdrawals = async (req, res) => {
    try {
        const [withdrawals] = await db.execute(`
            SELECT w.*, u.f_name, u.l_name 
            FROM withdrawals w 
            JOIN user u ON w.user_id = u.id 
            ORDER BY w.requested_at DESC
        `);
        res.status(200).json(withdrawals);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.approveWithdrawal = async (req, res) => {
    const { id } = req.params;
    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();
        try {
            const [withdrawals] = await connection.execute('SELECT * FROM withdrawals WHERE id = ? FOR UPDATE', [id]);
            if (withdrawals.length === 0) {
                connection.release();
                return res.status(404).json({ message: 'Withdrawal not found' });
            }
            if (withdrawals[0].status !== 'pending') {
                connection.release();
                return res.status(400).json({ message: 'Withdrawal is not pending' });
            }
            
            await connection.execute('UPDATE income SET current_bal = current_bal - ? WHERE user_id = ?', [withdrawals[0].amount, withdrawals[0].user_id]);
            await connection.execute('UPDATE withdrawals SET status = "approved", processed_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
            
            await connection.commit();
            res.status(200).json({ message: 'Withdrawal approved successfully' });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.rejectWithdrawal = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('UPDATE withdrawals SET status = "rejected", processed_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
        res.status(200).json({ message: 'Withdrawal rejected successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.runPayout = async (req, res) => {
    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // Find all users who have > 0 points on both sides
            const [eligibleUsers] = await connection.execute('SELECT user_id, left_points, right_points FROM points WHERE left_points > 0 AND right_points > 0 FOR UPDATE');
            
            let totalPairsMatched = 0;
            let totalCommissionPaid = 0;
            
            for (const user of eligibleUsers) {
                const pairs = Math.min(user.left_points, user.right_points);
                if (pairs > 0) {
                    const commission = pairs * 200;
                    
                    // Deduct points
                    await connection.execute('UPDATE points SET left_points = left_points - ?, right_points = right_points - ? WHERE user_id = ?', [pairs, pairs, user.user_id]);
                    
                    // Add commission
                    await connection.execute('UPDATE income SET current_bal = current_bal + ?, total_income = total_income + ? WHERE user_id = ?', [commission, commission, user.user_id]);
                    
                    totalPairsMatched += pairs;
                    totalCommissionPaid += commission;
                }
            }
            
            await connection.commit();
            res.status(200).json({ 
                message: 'Payout cycle completed successfully',
                stats: {
                    usersPaid: eligibleUsers.length,
                    totalPairsMatched,
                    totalCommissionPaid
                }
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Error running payout:', error);
        res.status(500).json({ error: error.message });
    }
};
