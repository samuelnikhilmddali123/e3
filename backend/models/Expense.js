const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, 'Expense item name is required'],
      trim: true,
      minlength: [2, 'Expense item name must be at least 2 characters'],
      maxlength: [120, 'Expense item name cannot exceed 120 characters'],
      immutable: true,
    },
    amount: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [0.01, 'Expense amount must be greater than zero'],
      immutable: true,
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

expenseSchema.index({ date: -1, createdAt: -1 }, { name: 'expense_date_created_idx' });
expenseSchema.index({ employeeId: 1, date: -1 }, { name: 'expense_employee_date_idx' });

module.exports = mongoose.model('Expense', expenseSchema);
