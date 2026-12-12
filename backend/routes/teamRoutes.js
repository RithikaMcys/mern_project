
import express from "express";
import mongoose from "mongoose";

import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { disconnectUserSockets } from "../sockets/socketServer.js";
import { recordActivity } from "../services/activityService.js";
import { logError } from "../config/logger.js";

const router = express.Router();

// All team routes require login
router.use(authMiddleware);

// GET ALL REGISTERED TEAM MEMBERS
router.get("/", async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Only admins can view the team directory."
            });
        }

        const members = await User.find()
            .select("name email role isActive createdAt")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: members.length,
            members
        });

    } catch (error) {
        logError("Fetch team members error", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch team members."
        });
    }
});

router.patch("/:id", async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Only admins can update team members."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const allowedFields = ["name", "email", "isActive"];
        const previousUser = {
            name: user.name,
            email: user.email,
            isActive: user.isActive
        };
        const submittedFields = Object.keys(req.body);
        if (
            !submittedFields.length ||
            submittedFields.some((field) => !allowedFields.includes(field))
        ) {
            return res.status(400).json({
                success: false,
                message: "Only name, email, and active status can be updated."
            });
        }

        if (req.body.name !== undefined) {
            if (typeof req.body.name !== "string" || !req.body.name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty."
                });
            }
            user.name = req.body.name.trim();
        }

        if (req.body.email !== undefined) {
            if (
                typeof req.body.email !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "A valid email address is required."
                });
            }
            user.email = req.body.email.trim().toLowerCase();
        }

        if (
            req.body.isActive !== undefined &&
            typeof req.body.isActive !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "Active status must be true or false."
            });
        }

        const activeStatusChanged =
            req.body.isActive !== undefined &&
            req.body.isActive !== user.isActive;

        if (activeStatusChanged && !req.body.isActive) {
            user.refreshTokens = [];
        }
        if (req.body.isActive !== undefined) {
            user.isActive = req.body.isActive;
        }

        const changedFields = ["name", "email", "isActive"].filter(
            (field) => previousUser[field] !== user[field]
        );
        await user.save();

        if (activeStatusChanged && !user.isActive) {
            disconnectUserSockets(user._id);
        }

        let activityWarning;
        if (changedFields.length) {
            try {
                const admins = await User.find({
                    role: "admin",
                    isActive: true,
                    _id: { $ne: req.user.id }
                }).select("_id");
                const activityType = activeStatusChanged
                    ? user.isActive ? "user.activated" : "user.deactivated"
                    : "user.updated";

                await recordActivity({
                    type: activityType,
                    message: activeStatusChanged
                        ? `${user.name} was ${user.isActive ? "activated" : "deactivated"}.`
                        : `${user.name}'s account was updated.`,
                    actorId: req.user.id,
                    recipientIds: admins.map((admin) => admin._id),
                    targetTeam: "admins",
                    metadata: {
                        userId: String(user._id),
                        changedFields
                    },
                    dedupeKey: `user:${user._id}:updated:${user.updatedAt.getTime()}`
                });
            } catch (error) {
                logError("Record team member update activity error", error);
                activityWarning =
                    "The user was updated, but admin activity notifications could not be saved.";
            }
        }

        return res.status(200).json({
            success: true,
            message: "Team member updated successfully.",
            activityWarning,
            member: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
                updatedAt: user.updatedAt
            }
        });
    } catch (error) {
        logError("Update team member error", error);
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "That email address is already in use."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update team member."
        });
    }
});

export default router;
