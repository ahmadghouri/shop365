const { z } = require('zod');
const mongoose = require('mongoose');
const { FEEDBACK_TYPES, FEEDBACK_STATUSES } = require('./feedback.model');

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
const photoUrl = z.string().trim().max(500).regex(/^https?:\/\//i, 'Must be an uploaded image link');

const createSchema = z
  .object({
    type: z.enum(FEEDBACK_TYPES),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    message: z.string().trim().min(5, 'Please write at least 5 characters').max(1000),
    order_id: objectId.nullable().optional(),
    photos: z.array(photoUrl).max(3).optional(),
  })
  .strict();

const adminUpdateSchema = z
  .object({
    status: z.enum(FEEDBACK_STATUSES).optional(),
    admin_reply: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((v) => v.status !== undefined || v.admin_reply !== undefined, 'Nothing to update');

module.exports = { createSchema, adminUpdateSchema };
