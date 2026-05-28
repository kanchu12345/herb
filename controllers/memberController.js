const db = require('../config/db');

exports.getDashboard = async (req, res) => {
    const { userId } = req.params;
    
    try {
        const [userRows] = await db.execute('SELECT f_name, l_name, email, status, sponsor, referral_code FROM user WHERE id = ?', [userId]);
        if (userRows.length === 0) return res.status(404).json({ message: 'User not found' });
        
        const [pointsRows] = await db.execute('SELECT left_points, right_points FROM points WHERE user_id = ?', [userId]);
        const [incomeRows] = await db.execute('SELECT current_bal, total_income FROM income WHERE user_id = ?', [userId]);
        
        res.status(200).json({
            user: {
                first_name: userRows[0].f_name,
                last_name: userRows[0].l_name,
                email: userRows[0].email,
                status: userRows[0].status,
                sponsor_id: userRows[0].sponsor,
                referral_code: userRows[0].referral_code
            },
            points: pointsRows[0] || { left_points: 0, right_points: 0 },
            income: incomeRows[0] || { current_bal: 0, total_income: 0 }
        });
    } catch (error) {
        console.error('Error fetching dashboard:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getTree = async (req, res) => {
    const { userId } = req.params;
    
    try {
        // Recursive function to fetch tree up to 10 levels
        async function fetchNode(currentUserId, currentLevel, maxLevel) {
            if (!currentUserId || currentUserId === '0' || currentLevel > maxLevel) return null;
            
            // Get user details
            const [userRows] = await db.execute('SELECT f_name, l_name, status FROM user WHERE id = ?', [currentUserId]);
            if (userRows.length === 0) return null;
            
            const node = {
                id: currentUserId,
                first_name: userRows[0].f_name,
                last_name: userRows[0].l_name,
                status: userRows[0].status
            };
            
            // Fetch children from tree table
            if (currentLevel < maxLevel) {
                const [treeRows] = await db.execute('SELECT u_left, u_right FROM tree WHERE user_id = ?', [currentUserId]);
                if (treeRows.length > 0) {
                    const treeInfo = treeRows[0];
                    node.left = await fetchNode(treeInfo.u_left, currentLevel + 1, maxLevel);
                    node.right = await fetchNode(treeInfo.u_right, currentLevel + 1, maxLevel);
                } else {
                    node.left = null;
                    node.right = null;
                }
            } else {
                node.left = null;
                node.right = null;
            }
            
            return node;
        }

        const treeData = await fetchNode(userId, 0, 9); // 10 levels: 0 to 9
        
        if (!treeData) return res.status(404).json({ message: 'Tree or user not found' });
        
        res.status(200).json(treeData);
    } catch (error) {
        console.error('Error fetching tree:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getOrders = async (req, res) => {
    const { userId } = req.params;
    try {
        const [orders] = await db.execute('SELECT id, product_id, total_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId]);
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getCommission = async (req, res) => {
    const { userId } = req.params;
    try {
        const [pointsRows] = await db.execute('SELECT left_points, right_points FROM points WHERE user_id = ?', [userId]);
        if (pointsRows.length === 0) return res.status(200).json({ left_points: 0, right_points: 0, estimated_commission: 0, pairs: 0 });
        
        const { left_points, right_points } = pointsRows[0];
        const pairs = Math.min(left_points, right_points);
        const estimated_commission = pairs * 200;
        
        res.status(200).json({
            left_points,
            right_points,
            pairs,
            estimated_commission
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateProfile = async (req, res) => {
    const { userId } = req.params;
    const { f_name, l_name, mobile, address, nic } = req.body;
    try {
        await db.execute(
            'UPDATE user SET f_name = ?, l_name = ?, mobile = ?, city = ?, nic = ? WHERE id = ?',
            [f_name, l_name, mobile, address, nic, userId]
        );
        res.status(200).json({ message: 'Profile updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updatePassword = async (req, res) => {
    const { userId } = req.params;
    const { oldPassword, newPassword } = req.body;
    try {
        const [userRows] = await db.execute('SELECT password FROM user WHERE id = ?', [userId]);
        if (userRows.length === 0) return res.status(404).json({ message: 'User not found' });
        
        if (userRows[0].password !== oldPassword) {
            return res.status(400).json({ message: 'Incorrect old password' });
        }
        
        await db.execute('UPDATE user SET password = ? WHERE id = ?', [newPassword, userId]);
        res.status(200).json({ message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getWithdrawals = async (req, res) => {
    const { userId } = req.params;
    try {
        const [withdrawals] = await db.execute('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY requested_at DESC', [userId]);
        res.status(200).json(withdrawals);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.requestWithdrawal = async (req, res) => {
    const { userId } = req.params;
    const { amount } = req.body;
    
    if (!amount || amount < 500) {
        return res.status(400).json({ message: 'Minimum withdrawal amount is 500 LKR' });
    }

    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // Get current balance
            const [incomeRows] = await connection.execute('SELECT current_bal FROM income WHERE user_id = ? FOR UPDATE', [userId]);
            if (incomeRows.length === 0) {
                connection.release();
                return res.status(404).json({ message: 'Income record not found' });
            }
            const currentBal = parseFloat(incomeRows[0].current_bal);

            // Get pending withdrawals total
            const [pendingRows] = await connection.execute('SELECT IFNULL(SUM(amount), 0) as pendingTotal FROM withdrawals WHERE user_id = ? AND status = "pending"', [userId]);
            const pendingTotal = parseFloat(pendingRows[0].pendingTotal);

            const availableBal = currentBal - pendingTotal;

            if (amount > availableBal) {
                connection.release();
                return res.status(400).json({ message: 'Insufficient available balance. You might have pending withdrawal requests.' });
            }

            // Create withdrawal request
            await connection.execute('INSERT INTO withdrawals (user_id, amount, status) VALUES (?, ?, "pending")', [userId, amount]);
            
            await connection.commit();
            res.status(201).json({ message: 'Withdrawal requested successfully' });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
};
