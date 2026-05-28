const db = require('../config/db');

exports.getProducts = async (req, res) => {
    try {
        const [products] = await db.execute('SELECT * FROM products');
        res.status(200).json(products);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getPendingOrders = async (req, res) => {
    try {
        const [orders] = await db.execute(`
            SELECT o.id, o.user_id, o.total_amount, o.bank_slip_url, o.status, o.created_at, 
                   u.f_name, u.l_name, u.email, u.mobile
            FROM orders o
            JOIN user u ON o.user_id = u.id
            WHERE o.status = 'pending'
            ORDER BY o.created_at DESC
        `);
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.approveOrder = async (req, res) => {
    const { id } = req.params; // Order ID

    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // 1. Get Order
            const [orders] = await db.execute('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
            if (orders.length === 0) {
                connection.release();
                return res.status(404).json({ message: 'Order not found' });
            }
            const order = orders[0];

            if (order.status === 'approved') {
                connection.release();
                return res.status(400).json({ message: 'Order is already approved' });
            }

            // 2. Approve Order
            await connection.execute('UPDATE orders SET status = "approved" WHERE id = ?', [id]);

            // 3. Get Product Point Value
            const [products] = await connection.execute('SELECT point_value FROM products WHERE id = ?', [order.product_id]);
            const pointValue = products.length > 0 ? parseFloat(products[0].point_value) : 0;

            // 4. Update User Status to 1 (Active)
            await connection.execute('UPDATE user SET status = 1 WHERE id = ?', [order.user_id]);

            // 5. Point Bubbling & Count Update
            if (pointValue > 0) {
                let currentNodeId = order.user_id.toString();

                // Loop up the tree
                while (currentNodeId && currentNodeId !== '0') {
                    // Find parent of current node
                    const [treeNodes] = await connection.execute('SELECT parent FROM tree WHERE user_id = ?', [currentNodeId]);
                    if (treeNodes.length === 0) break;
                    
                    const parentId = treeNodes[0].parent;
                    if (!parentId || parentId === '0') break;

                    // Check if current node is left or right child of parent
                    const [parentNodes] = await connection.execute('SELECT u_left, u_right FROM tree WHERE user_id = ?', [parentId]);
                    if (parentNodes.length === 0) break;

                    const parentData = parentNodes[0];
                    const isLeft = parentData.u_left === currentNodeId;
                    const isRight = parentData.u_right === currentNodeId;

                    if (isLeft) {
                        await connection.execute('UPDATE points SET left_points = left_points + ? WHERE user_id = ?', [pointValue, parentId]);
                        await connection.execute('UPDATE tree SET left_count = left_count + 1 WHERE user_id = ?', [parentId]);
                    } else if (isRight) {
                        await connection.execute('UPDATE points SET right_points = right_points + ? WHERE user_id = ?', [pointValue, parentId]);
                        await connection.execute('UPDATE tree SET right_count = right_count + 1 WHERE user_id = ?', [parentId]);
                    }

                    // Move up
                    currentNodeId = parentId;
                }
            }

            await connection.commit();
            res.status(200).json({ message: 'Order approved and points distributed successfully' });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during approval', error: error.message });
    }
};

exports.rejectOrder = async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('UPDATE orders SET status = "rejected" WHERE id = ?', [id]);
        res.status(200).json({ message: 'Order rejected successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
