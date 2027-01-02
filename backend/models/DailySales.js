const mongoose = require('mongoose');

const dailySalesSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: [true, 'Date is required'],
      immutable: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    qrAmount: {
      type: Number,
      required: [true, 'QR sales amount is required'],
      min: [0, 'QR sales amount cannot be negative'],
    },
    funzoneQrAmount: {
      type: Number,
      min: [0, 'Funzone QR sales amount cannot be negative'],
    },
    trainQrAmount: {
      type: Number,
      min: [0, 'Train QR sales amount cannot be negative'],
    },
    cashAmount: {
      type: Number,
      required: [true, 'Cash sales amount is required'],
      min: [0, 'Cash sales amount cannot be negative'],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total sales amount is required'],
      min: [0, 'Total sales amount cannot be negative'],
    },
    openingBalance: {
      type: Number,
    },
    availableCash: {
      type: Number,
    },
    closingBalance: {
      type: Number,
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

// Explicit unique index to guarantee strictly one sales record per calendar day
// even under simultaneous requests from multiple employees.
dailySalesSchema.index({ date: 1 }, { unique: true, name: 'unique_daily_sales_date' });

module.exports = mongoose.model('DailySales', dailySalesSchema);
