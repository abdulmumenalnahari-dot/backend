const express = require('express');
const router  = express.Router();
const reviewController = require('../controllers/reviewController');
const { authenticate } = require('../middlewares/authMiddleware');

// ─── مسارات عامة ───────────────────────────────────────────────────────────
// GET /api/reviews/product/:productId?page=1&sort=newest
router.get('/product/:productId', reviewController.getProductReviews);

// ─── مسارات محمية ──────────────────────────────────────────────────────────
router.get('/my-reviews',                   authenticate, reviewController.getMyReviews);
router.post('/product/:productId',          authenticate, reviewController.addReview);
router.put('/:reviewId',                    authenticate, reviewController.updateReview);
router.delete('/:reviewId',                 authenticate, reviewController.deleteReview);
router.post('/:reviewId/like',             authenticate, reviewController.likeReview);

module.exports = router;
