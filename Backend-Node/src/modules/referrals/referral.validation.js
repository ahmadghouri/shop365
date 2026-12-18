const { z } = require('zod');

const rupees = z.number().int().min(0).max(100000);

const settingsSchema = z
  .object({
    enabled: z.boolean(),
    reward_amount: rupees,
    friend_amount: rupees,
    min_order_amount: rupees,
    monthly_limit: z.number().int().min(0).max(1000),
    voucher_valid_days: z.number().int().min(1).max(365),
  })
  .partial()
  .strict();

module.exports = { settingsSchema };
