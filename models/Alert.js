const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Incident",
      required: true
    },

    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      required: true
    },

    contactName: {
      type: String,
      required: true
    },

    contactPhone: {
      type: String,
      required: true
    },

    contactEmail: {
      type: String,
      default: ""
    },

    latitude: {
      type: Number,
      default: null
    },

    longitude: {
      type: Number,
      default: null
    },

    message: {
      type: String,
      default: "Emergency SOS alert"
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Sent",
        "Failed",
        "Acknowledged"
      ],
      default: "Pending"
    },

    sentAt: {
      type: Date,
      default: null
    },

    acknowledgedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Alert", alertSchema);