const db = require('../config/db');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'lanka_direct_secret_123'; // Hardcoded for simplicity in this project

exports.login = async (req, res) => {
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
        return res.status(400).json({ message: 'Email, password, and role are required.' });
    }

    try {
        if (role === 'admin') {
            const [rows] = await db.execute('SELECT * FROM admin WHERE email = ? AND password = ?', [email, password]);
            if (rows.length === 0) {
                return res.status(401).json({ message: 'Invalid admin credentials' });
            }
            const admin = rows[0];
            const token = jwt.sign({ id: admin.id, role: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
            return res.status(200).json({ token, user: { id: admin.id, email: admin.email, role: 'admin' } });
        } else {
            // Member login
            const [rows] = await db.execute('SELECT * FROM user WHERE email = ? AND password = ?', [email, password]);
            if (rows.length === 0) {
                return res.status(401).json({ message: 'Invalid member credentials' });
            }
            const user = rows[0];
            if (user.status !== 1) {
                return res.status(403).json({ message: 'Account is not activated yet.' });
            }
            const token = jwt.sign({ id: user.id, role: 'member' }, JWT_SECRET, { expiresIn: '24h' });
            return res.status(200).json({ token, user: { id: user.id, f_name: user.f_name, email: user.email, role: 'member' } });
        }
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
};

exports.register = async (req, res) => {
    // This will be implemented in the checkout flow
    res.status(200).json({ message: 'Registration is handled via checkout' });
};
