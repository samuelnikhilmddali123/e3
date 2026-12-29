const mongoose = require('mongoose');

const shopRentSchema = new mongoose.Schema(
  {
    shopName: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
      minlength: [2, 'Shop name must be at least 2 characters'],
      maxlength: [120, 'Shop name cannot exceed 120 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Rent amount is required'],
      min: [0.01, 'Rent amount must be greater than zero'],
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      immutable: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee ID is required'],
      immutable: true,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

shopRentSchema.index({ date: -1, createdAt: -1 }, { name: 'shop_rent_date_created_idx' });
shopRentSchema.index({ employeeId: 1, date: -1 }, { name: 'shop_rent_employee_date_idx' });

module.exports = mongoose.model('ShopRent', shopRentSchema);
