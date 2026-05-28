require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

// New Checkout Flow
const checkoutRoutes = require('./routes/checkoutRoutes');

// Existing Routes
const authRoutes = require('./routes/authRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const memberRoutes = require('./routes/memberRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static Files
app.use('/uploads', express.static('uploads'));
// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// HTML Page Routes for easier access
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public/login.html')));
app.get('/member', (req, res) => res.sendFile(path.join(__dirname, 'public/member/index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public/admin/index.html')));

// Base route is handled by express.static('public/index.html')

// New Lanka Direct API
app.use('/api/checkout', checkoutRoutes);

// Existing APIs
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/members', memberRoutes);

// Fallback to Admin Panel for frontend routes
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// Fallback to Member Panel for frontend routes
app.get('/member', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'member', 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
