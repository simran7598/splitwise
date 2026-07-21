const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Default platform settings, seeded lazily on first admin settings fetch if
// they don't exist yet (see adminService.getSettings).
const DEFAULT_SETTINGS = {
  maintenanceMode: { value: false, description: 'When true, shows a maintenance banner to all users' },
  newRegistrationsEnabled: { value: true, description: 'Allow new user sign-ups' },
  maxGroupSize: { value: 50, description: 'Maximum number of members allowed in a single group' },
  supportEmail: { value: 'support@splitwise.example.com', description: 'Contact email shown to users' },
};

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);

module.exports = { SystemSetting, DEFAULT_SETTINGS };
