const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  // Unit price charged: chosen size (or base) after discount + extras
  price: { type: Number, required: true },
  quantity: { type: Number, required: true },
  // What the customer picked, with the prices charged at order time
  variant: {
    type: { id: String, name: String, price: Number },
    default: undefined,
  },
  extras: {
    type: [{ _id: false, id: String, name: String, price: Number }],
    default: undefined,
  },
  // True when placing the order took tracked stock for this line (put back on cancel).
  stock_decremented: { type: Boolean, default: false },
}, { timestamps: true });

orderItemSchema.index({ order_id: 1 });
orderItemSchema.index({ product_id: 1 });
orderItemSchema.set('toJSON', {
  transform: (doc, ret) => { delete ret.__v; return ret; },
});

module.exports = mongoose.model('OrderItem', orderItemSchema);
