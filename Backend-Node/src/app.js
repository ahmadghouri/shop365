require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
// TODO(security): this gets `{ corsOptions }`, so cors runs with its defaults (any origin).
// Fix to `const { corsOptions } = ...` only after CORS_ORIGINS on the server lists every web
// and app origin (POS docs SHOP365-AGENT-GUIDE.md 6.1 item 9).
const corsOptions = require('./config/cors');
const { TRUST_PROXY, NODE_ENV } = require('./config/env');
const { errorHandler } = require('./middleware/error.middleware');
const { notFoundHandler } = require('./middleware/not-found.middleware');
const { apiLimiter } = require('./middleware/rate-limit.middleware');

const app = express();

app.set('trust proxy', TRUST_PROXY);

// Middleware
// Uploaded images are shown by the web and mobile apps on other origins.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors(corsOptions));
if (NODE_ENV !== 'test') app.use(morgan('dev'));

// Grocery POS partner API: own body limit, auth, rate limit, errors and 404.
app.use('/api/pos/v1', require('./modules/pos-integration/pos.routes'));

app.use('/api', apiLimiter);
// Bulk catalog import sends large JSON arrays; every other route stays at 1 MB.
app.use('/api/import-grocery-products', express.json({ limit: '50mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Static files
const uploadRoot = path.join(__dirname, '..', 'uploads');
app.use('/uploads', express.static(path.join(uploadRoot, 'uploads')));
app.use('/uploads', express.static(uploadRoot));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: true, message: 'Server is running', data: null });
});

// API Routes — matching Laravel api.php structure exactly
app.use('/api', require('./modules/auth/auth.routes'));
app.use('/api', require('./modules/users/user.routes'));
app.use('/api', require('./modules/addresses/address.routes'));
app.use('/api', require('./modules/businesses/business.routes'));
app.use('/api', require('./modules/categories/category.routes'));
app.use('/api', require('./modules/products/product.routes'));
app.use('/api', require('./modules/cart/cart.routes'));
app.use('/api', require('./modules/monthly-grocery-cards/monthly-grocery-card.routes'));
app.use('/api', require('./modules/orders/order.routes'));
app.use('/api', require('./modules/towns/town.routes'));
app.use('/api', require('./modules/households/household.routes'));
app.use('/api', require('./modules/complaints/complaint.routes'));
app.use('/api', require('./modules/feedback/feedback.routes'));
app.use('/api', require('./modules/reviews/review.routes'));
app.use('/api', require('./modules/vouchers/voucher.routes'));
app.use('/api', require('./modules/referrals/referral.routes'));
app.use('/api', require('./modules/header-images/header-image.routes'));
app.use('/api', require('./modules/perscriptions/perscription.routes'));
app.use('/api', require('./modules/grocery-products/grocery-product.routes'));
app.use('/api', require('./modules/internship-applications/internship-application.routes'));
app.use('/api', require('./modules/rider-applications/rider-application.routes'));
app.use('/api', require('./modules/upload/upload.routes'));
app.use('/api', require('./modules/notifications/notification.routes'));

// Admin routes — Laravel: Route::middleware(['auth:sanctum', AdminMiddleware::class])->prefix('/admin')
app.use('/api/admin', require('./modules/admin/admin.routes'));

// Restaurant admin routes — Laravel: Route::middleware(['auth:sanctum', TownAdminMiddleware::class])->prefix('/restaurantAdmin')
app.use('/api/restaurantAdmin', require('./modules/restaurants/restaurant.routes'));

// Riders: vendor dashboard CRUD + rider mobile app
const { vendorRouter, riderRouter } = require('./modules/riders/rider.routes');
app.use('/api/restaurantAdmin', vendorRouter);
app.use('/api/rider', riderRouter);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
