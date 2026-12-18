const mongoose = require('mongoose');
const { UserRole } = require('../../common/enums');

const userSchema = new mongoose.Schema(
  {
    name: { type: String },
    phone_no: { type: String, required: true, unique: true },
    email: { type: String },
    date_of_birth: { type: String },
    password: { type: String, required: true },
    role: { type: String, enum: Object.values(UserRole), default: UserRole.END_USER },
    image: { type: String, default: '' },
    household_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Household' },
    town_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Town' },
    business_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Business' },
    address: { type: String, trim: true },
    street: { type: String, trim: true },
    area: { type: String, trim: true },
    city: { type: String, trim: true },
    latitude: { type: Number },
    longitude: { type: Number },
    expo_push_token: { type: String, default: null, index: true },
    // Own invite code, created when first needed. No default: the unique index
    // only skips users whose field is missing.
    referral_code: { type: String, unique: true, sparse: true },
    push_platform: { type: String, enum: ['android', 'ios', null], default: null },
    email_verified_at: { type: Date },
    deleted_at: { type: Date },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    delete ret.expo_push_token;
    // Expose a snake_case created_at for the admin/mobile clients that expect it.
    if (ret.createdAt && !ret.created_at) ret.created_at = ret.createdAt;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
