const posService = require('./pos.service');
const {
  productsQuery,
  linksBody,
  stockBody,
  catalogBody,
  ordersQuery,
  orderStatusBody,
  assignRiderBody,
} = require('./pos.validators');

async function me(req, res, next) {
  try {
    res.json(posService.describeMe({ business: req.posBusiness, connection: req.posConnection }));
  } catch (error) {
    next(error);
  }
}

async function products(req, res, next) {
  try {
    const query = productsQuery.parse(req.query);
    res.json(await posService.listProducts(req.posBusiness._id, query));
  } catch (error) {
    next(error);
  }
}

async function links(req, res, next) {
  try {
    const body = linksBody.parse(req.body);
    res.json(await posService.setLinks(req.posBusiness._id, body.links));
  } catch (error) {
    next(error);
  }
}

async function stock(req, res, next) {
  try {
    const body = stockBody.parse(req.body);
    res.json(await posService.setStock(req.posBusiness._id, body));
  } catch (error) {
    next(error);
  }
}

async function catalog(req, res, next) {
  try {
    const body = catalogBody.parse(req.body);
    res.json(await posService.syncCatalog(req.posBusiness._id, body.items));
  } catch (error) {
    next(error);
  }
}

async function orders(req, res, next) {
  try {
    const query = ordersQuery.parse(req.query);
    res.json(await posService.listOrders(req.posBusiness._id, query));
  } catch (error) {
    next(error);
  }
}

async function orderStatus(req, res, next) {
  try {
    const body = orderStatusBody.parse(req.body);
    res.json(await posService.changeOrderStatus(req.posBusiness._id, req.params.id, body));
  } catch (error) {
    next(error);
  }
}

async function riders(req, res, next) {
  try {
    res.json(await posService.listRiders(req.posBusiness._id));
  } catch (error) {
    next(error);
  }
}

async function orderRider(req, res, next) {
  try {
    const body = assignRiderBody.parse(req.body);
    res.json(await posService.assignOrderRider(req.posBusiness._id, req.params.id, body.rider_id));
  } catch (error) {
    next(error);
  }
}

async function orderToPlatform(req, res, next) {
  try {
    res.json(await posService.sendOrderToPlatform(req.posBusiness._id, req.params.id));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  me,
  products,
  links,
  stock,
  catalog,
  orders,
  orderStatus,
  riders,
  orderRider,
  orderToPlatform,
};
