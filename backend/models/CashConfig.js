const mongoose = require('mongoose');

const cashConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Config key is required'],
      unique: true,
      trim: true,
    },
    effectiveDate: {
      type: String,
      required: [true, 'Effective date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

module.exports = mongoose.model('CashConfig', cashConfigSchema);
