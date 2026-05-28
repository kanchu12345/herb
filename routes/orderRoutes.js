const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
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

router.get('/products', orderController.getProducts);
router.post('/:id/approve', orderController.approveOrder);
router.post('/:id/reject', orderController.rejectOrder);
router.get('/pending', orderController.getPendingOrders);

module.exports = router;
