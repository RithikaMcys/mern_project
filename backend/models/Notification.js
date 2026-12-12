import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    activity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Activity",
      default: null
    },
    type: {
      type: String,
      default: "status_changed"
    },
    message: {
      type: String,
      default: ""
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null
    },
    previousStatus: {
      type: String,
      enum: ["Pending", "In Progress", "Completed"],
      default: null
    },
    newStatus: {
      type: String,
      enum: ["Pending", "In Progress", "Completed"],
      default: null
    },
    dedupeKey: {
      type: String,
      default: undefined
    },
    readAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export default mongoose.model("Notification", notificationSchema);
