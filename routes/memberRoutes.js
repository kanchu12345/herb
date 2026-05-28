const express = require('express');
const router = express.Router();
const memberController = require('../controllers/memberController');

router.get('/:userId/dashboard', memberController.getDashboard);
router.get('/:userId/tree', memberController.getTree);
router.get('/:userId/orders', memberController.getOrders);
router.get('/:userId/commission', memberController.getCommission);
router.put('/:userId/profile', memberController.updateProfile);
router.put('/:userId/password', memberController.updatePassword);
router.get('/:userId/withdrawals', memberController.getWithdrawals);
router.post('/:userId/withdrawals', memberController.requestWithdrawal);

module.exports = router;
