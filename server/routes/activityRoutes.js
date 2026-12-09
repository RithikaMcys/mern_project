import express from "express";

import Activity from "../models/Activity.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { logError } from "../config/logger.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", async (req, res) => {
  try {
    const limitValue = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(limitValue)
      ? Math.min(Math.max(limitValue, 1), 100)
      : 30;
    const filter = req.user.role === "admin"
      ? {}
      : { targetUsers: req.user.id };

    const activities = await Activity.find(filter)
      .populate("performedBy", "name email")
      .populate("targetUsers", "name email")
      .populate("project", "name")
      .populate("task", "title")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      count: activities.length,
      activities
    });
  } catch (error) {
    logError("Fetch activity feed error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch recent activity."
    });
  }
});

export default router;
