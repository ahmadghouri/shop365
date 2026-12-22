// Online stock of items linked to a shop's POS. Untracked items (most products) are always
// in stock as far as this goes; the shop's own "In stock" switch (`status`) still applies.
// Lists from the API may lack the `in_stock` virtual, so it is worked out from the fields.

/** A product or size can be ordered as far as POS stock goes. */
export const isInStock = (item) => !item?.track_stock || Number(item?.stock_quantity) > 0;

/** A product card is sold out when the product, or every one of its sizes, is out of stock. */
export const isSoldOut = (product) => {
  const sizes = product?.sizes || [];
  return !isInStock(product) || (sizes.length > 0 && !sizes.some(isInStock));
};
