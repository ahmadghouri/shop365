const posConnectionService = require('./pos-connection.service');
const { successResponse } = require('../../utils/api-response');

// ---- Super admin: /api/admin/providers/:businessId/pos ----

async function adminShow(req, res, next) {
  try {
    const connection = await posConnectionService.getForAdmin(req.params.businessId);
    successResponse(res, connection, 'POS connection');
  } catch (error) {
    next(error);
  }
}

/** Body `{ allowed: true | false }`: the only POS control the admin has. */
async function adminSetAllowed(req, res, next) {
  try {
    if (typeof req.body?.allowed !== 'boolean') {
      return res.status(422).json({ message: 'allowed must be true or false' });
    }
    const connection = await posConnectionService.setAllowed(
      req.params.businessId,
      req.body.allowed,
      req.user
    );
    return successResponse(
      res,
      connection,
      req.body.allowed ? 'POS switched on' : 'POS switched off'
    );
  } catch (error) {
    return next(error);
  }
}

// ---- Provider: /api/restaurantAdmin/pos-connection, its own business only ----

async function ownShow(req, res, next) {
  try {
    const connection = await posConnectionService.getOwn(req.user.business_id);
    successResponse(res, connection, 'POS connection');
  } catch (error) {
    next(error);
  }
}

/** Connect and New key answer with the key once. It is never stored in clear. */
const withNewKey = (action, message) => async (req, res, next) => {
  try {
    const result = await posConnectionService[action](req.user.business_id, req.user);
    res.set('Cache-Control', 'no-store');
    successResponse(res, result, message);
  } catch (error) {
    next(error);
  }
};

async function ownDisconnect(req, res, next) {
  try {
    const connection = await posConnectionService.disconnect(req.user.business_id, req.user);
    successResponse(res, connection, 'POS disconnected');
  } catch (error) {
    next(error);
  }
}

module.exports = {
  adminShow,
  adminSetAllowed,
  ownShow,
  ownConnect: withNewKey('connect', 'POS key made'),
  ownNewKey: withNewKey('newKey', 'New POS key made'),
  ownDisconnect,
};
