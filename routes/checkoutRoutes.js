const express = require('express');
const router = express.Router();
const checkoutController = require('../controllers/checkoutController');
const multer = require('multer');
const fs = require('fs');

// Ensure uploads directory exists
const dir = './uploads';
if (!fs.existsSync(dir)){
    fs.mkdirSync(dir);
}

// Configure Multer for bank slip uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Handles the unified Register + Checkout flow
router.post('/', upload.single('bank_slip_image'), checkoutController.processCheckout);

module.exports = router;
