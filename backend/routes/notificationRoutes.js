import express from "express";
import mongoose from "mongoose";

import authMiddleware from "../middleware/authMiddleware.js";
import Notification from "../models/Notification.js";
import { logError } from "../config/logger.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", async (req, res) => {
  try {
    const filter = { recipient: req.user.id };
    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate("actor", "name")
        .populate("activity")
        .populate("project", "name")
        .populate("task", "title")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Notification.countDocuments({
        ...filter,
        readAt: null
      })
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    logError("Fetch notifications error", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch notifications."
    });
  }
});

router.patch("/read-all", async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: "Notifications marked as read."
    });
  } catch (error) {
    logError("Mark all notifications read error", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update notifications."
    });
  }
});

router.patch("/:id/read", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        recipient: req.user.id
      },
      { $set: { readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      notification
    });
  } catch (error) {
    logError("Mark notification read error", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update notification."
    });
  }
});

export default router;
