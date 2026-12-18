const mongoose = require('mongoose');

const EVENT_CATEGORIES = ['Tech', 'Cultural', 'Sports', 'Workshop', 'Talk', 'Other'];
const EVENT_ACCENTS = [
  '#ff9f1c', // Saffron
  '#e83f8b', // Magenta
  '#2ec4b6', // Teal
  '#ff6b6b', // Coral
  '#a855f7', // Violet
  '#38bdf8', // Sky
];

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 5000,
    },
    accent: {
      type: String,
      enum: EVENT_ACCENTS,
      default: EVENT_ACCENTS[0],
      required: true,
    },
    published: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.seatsLeft = Math.max(0, (ret.capacity || 0) - (ret.registeredCount || 0));
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform(_doc, ret) {
        ret.seatsLeft = Math.max(0, (ret.capacity || 0) - (ret.registeredCount || 0));
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ published: 1, startsAt: 1 });
eventSchema.index({ category: 1, published: 1 });

const Event = mongoose.model('Event', eventSchema);

module.exports = {
  Event,
  EVENT_CATEGORIES,
  EVENT_ACCENTS,
};
