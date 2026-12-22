const mongoose = require('mongoose');

// Fields only the POS partner API writes (on the product and on each size). Provider and
// admin product writes must ignore them.
const POS_FIELDS = [
  'sku',
  'barcode',
  'pos_ref',
  'track_stock',
  'stock_quantity',
  'pos_product_ref',
  'pos_managed',
  'pos_hidden',
];

const posFields = {
  sku: { type: String, trim: true, default: null },
  barcode: { type: String, trim: true, default: null },
  // Opaque id the POS uses for this item.
  pos_ref: { type: String, default: null },
  track_stock: { type: Boolean, default: false },
  // Whole sellable items, only when track_stock is on (null otherwise).
  stock_quantity: { type: Number, min: 0, default: null },
};

// Orderable as far as stock goes: untracked items always are.
function inStock() {
  return !this.track_stock || this.stock_quantity > 0;
}

const sizeSchema = new mongoose.Schema({
  name: { type: String },
  price: { type: Number },
  ...posFields,
});
sizeSchema.virtual('in_stock').get(inStock);

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, required: true },
  price: { type: Number, required: true },
  image: { type: String },
  business_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true },
  discount: { type: Number, default: 0 },
  discount_type: { type: String, enum: ['percentage', 'flat'], default: 'percentage' },
  status: { type: Boolean, default: true },
  is_active: { type: Boolean, default: true },
  sizes: [sizeSchema],
  extras: [{ name: { type: String }, price: { type: Number } }],
  prescription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Perscription' },
  deleted_at: { type: Date },
  ...posFields,
  // Catalog sync (PUT /api/pos/v1/products/catalog): the POS product this product mirrors.
  pos_product_ref: { type: String, default: null },
  // Created by the POS catalog sync, so the POS also manages its type and sizes.
  pos_managed: { type: Boolean, default: false },
  // Hidden because the POS stopped selling it online; shown again when the POS sells it again.
  pos_hidden: { type: Boolean, default: false },
}, { timestamps: true });

productSchema.virtual('in_stock').get(inStock);

productSchema.virtual('image_url').get(function () {
  if (!this.image) return null;
  if (/^https?:\/\//.test(this.image)) return this.image;
  if (this.image.startsWith('/uploads/')) return this.image;
  return `/uploads/${this.image}`;
});

productSchema.virtual('final_price').get(function () {
  if (!this.discount) return this.price;
  if (this.discount_type === 'percentage') {
    return this.price - (this.price * this.discount) / 100;
  }
  return this.price - this.discount;
});

productSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => { delete ret.__v; return ret; },
});

// The global toJSON plugin (config/database.js) replaces any schema toJSON option, so the
// POS id is removed here instead: customers never need it. The partner API builds its own
// shapes and does not use toJSON.
productSchema.methods.toJSON = function toJSON(options) {
  const ret = mongoose.Document.prototype.toJSON.call(this, options);
  delete ret.pos_ref;
  delete ret.pos_product_ref;
  for (const size of Array.isArray(ret.sizes) ? ret.sizes : []) delete size.pos_ref;
  return ret;
};

productSchema.index({ business_id: 1 });
productSchema.index({ type: 1 });
for (const field of ['sku', 'barcode', 'pos_ref']) {
  productSchema.index(
    { business_id: 1, [field]: 1 },
    { partialFilterExpression: { [field]: { $type: 'string' } } }
  );
}

// One Shop365 product per POS product and business.
productSchema.index(
  { business_id: 1, pos_product_ref: 1 },
  { unique: true, partialFilterExpression: { pos_product_ref: { $type: 'string' } } }
);

module.exports = mongoose.model('Product', productSchema);
module.exports.POS_FIELDS = POS_FIELDS;
