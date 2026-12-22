const express = require('express');
const { Router } = express;
const logger = require('../../config/logger');
const ctrl = require('./pos.controller');
const { posKeyAuth } = require('./pos-key.middleware');
const { posRateLimit } = require('./pos-rate-limit');
const { posNotFound, posErrorHandler } = require('./pos.errors');

/**
 * Partner API for the Grocery POS, mounted at /api/pos/v1 before the global body parser, so
 * it keeps its own body limit, error format and 404. Server to server: no CORS.
 */
const router = Router();

// One log line per call. Never the key, the X-Pos-Key header or the body.
router.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    logger.info(
      {
        pos: true,
        business_id: req.posBusiness ? String(req.posBusiness._id) : null,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        duration_ms: Date.now() - started,
        error_code: res.locals.posErrorCode ?? null,
      },
      'POS partner API call'
    );
  });
  next();
});

router.use(posRateLimit, express.json({ limit: '1mb' }), posKeyAuth);

router.get('/me', ctrl.me);
router.get('/products', ctrl.products);
router.put('/products/links', ctrl.links);
router.put('/products/catalog', ctrl.catalog);
router.put('/stock', ctrl.stock);
router.get('/orders', ctrl.orders);
router.put('/orders/:id/status', ctrl.orderStatus);
router.get('/riders', ctrl.riders);
router.put('/orders/:id/rider', ctrl.orderRider);
router.put('/orders/:id/send-to-platform', ctrl.orderToPlatform);

router.use(posNotFound);
router.use(posErrorHandler);

module.exports = router;
