
import express from "express";
import mongoose from "mongoose";

import Task from "../models/Task.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { recordActivity, uniqueIds } from "../services/activityService.js";
import { logError } from "../config/logger.js";

const router = express.Router();

router.use(authMiddleware);

// Check whether logged-in user is Admin
const isAdmin = (req) => req.user.role === "admin";

// Validate task assignee
async function validateAssignee(userId) {
    if (!mongoose.isValidObjectId(userId)) {
        return null;
    }

    const user = await User.findById(userId);

    if (!user || user.role !== "member" || !user.isActive) {
        return null;
    }

    return user;
}

// ==========================================
// GET - FETCH TASKS
// Admin: All tasks
// Member: Only assigned tasks
// ==========================================

router.get("/", async (req, res) => {
    try {
        const filter = isAdmin(req)
            ? {}
            : { user: req.user.id };

        const tasks = await Task.find(filter)
            .populate("user", "name email role")
            .populate("project", "name")
            .populate("comments.author", "name")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tasks.length,
            tasks
        });

    } catch (error) {
        logError("Fetch Tasks Error", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch tasks"
        });
    }
});

// ==========================================
// POST - CREATE AND ASSIGN TASK
// Admin only
// ==========================================

router.post("/", async (req, res) => {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({
                success: false,
                message: "Only Admin can create and assign tasks"
            });
        }

        const {
            title,
            description,
            priority,
            status,
            dueDate,
            project
        } = req.body;

        // Accept either assignedTo or user as the assignee ID
        const assignedTo = req.body.assignedTo || req.body.user;

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Task title is required"
            });
        }

        if (!assignedTo) {
            return res.status(400).json({
                success: false,
                message: "Please select a member to assign this task"
            });
        }

        const validMember = await validateAssignee(assignedTo);

        if (!validMember) {
            return res.status(400).json({
                success: false,
                message: "Invalid or inactive member"
            });
        }

        const validPriorities = ["Low", "Medium", "High"];
        const validStatuses = ["Pending", "In Progress", "Completed"];

        if (priority && !validPriorities.includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task priority"
            });
        }

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task status"
            });
        }

        if (project && !mongoose.isValidObjectId(project)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        const task = await Task.create({
            title: title.trim(),
            description: description || "",
            priority: priority || "Medium",
            status: status || "Pending",
            dueDate: dueDate || null,
            user: validMember._id,
            project: project || null
        });

        const savedTask = await Task.findById(task._id)
            .populate("user", "name email role")
            .populate("project", "name");

        let activityWarning;
        try {
            await recordActivity({
                type: "task.created",
                message: `Task "${savedTask.title}" was assigned to ${validMember.name}.`,
                actorId: req.user.id,
                recipientIds: [validMember._id],
                targetTeam: project ? `project:${project}` : null,
                projectId: project || null,
                taskId: savedTask._id,
                metadata: { assigneeId: String(validMember._id) },
                dedupeKey: `task:${savedTask._id}:created`
            });
        } catch (error) {
            logError("Record task creation activity error", error);
            activityWarning =
                "The task was created, but its activity notification could not be saved.";
        }

        return res.status(201).json({
            success: true,
            message: "Task assigned successfully",
            task: savedTask,
            activityWarning
        });

    } catch (error) {
        logError("Create Task Error", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

// ==========================================
// PUT - UPDATE TASK
// Admin: Update all allowed fields
// Member: Update status only
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        const updates = {};

        if (isAdmin(req)) {
            const allowedFields = [
                "title",
                "description",
                "priority",
                "status",
                "dueDate"
            ];

            allowedFields.forEach((field) => {
                if (req.body[field] !== undefined) {
                    updates[field] = req.body[field];
                }
            });

            // Admin can reassign a task
            const assignedTo = req.body.assignedTo || req.body.user;

            if (assignedTo !== undefined) {
                const validMember = await validateAssignee(assignedTo);

                if (!validMember) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid or inactive member"
                    });
                }

                updates.user = validMember._id;
            }

            // Admin can change the project
            if (req.body.project !== undefined) {
                if (
                    req.body.project &&
                    !mongoose.isValidObjectId(req.body.project)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid project ID"
                    });
                }

                updates.project = req.body.project || null;
            }

        } else {
            // Member can update status only
            const allowedMemberFields = ["status"];

            const submittedFields = Object.keys(req.body);

            const unauthorizedFields = submittedFields.filter(
                field => !allowedMemberFields.includes(field)
            );

            if (unauthorizedFields.length > 0) {
                return res.status(403).json({
                    success: false,
                    message: "Members can update task status only"
                });
            }

            // Check task ownership
            if (String(task.user) !== String(req.user.id)) {
                return res.status(403).json({
                    success: false,
                    message: "You cannot update another member's task"
                });
            }

            if (req.body.status === undefined) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a task status"
                });
            }

            updates.status = req.body.status;
        }

        // Validate common fields
        if (updates.title !== undefined) {
            if (
                typeof updates.title !== "string" ||
                !updates.title.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Task title cannot be empty"
                });
            }

            updates.title = updates.title.trim();
        }

        const validPriorities = ["Low", "Medium", "High"];
        const validStatuses = ["Pending", "In Progress", "Completed"];

        if (
            updates.priority !== undefined &&
            !validPriorities.includes(updates.priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task priority"
            });
        }

        if (
            updates.status !== undefined &&
            !validStatuses.includes(updates.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task status"
            });
        }

        const previousTask = {
            title: task.title,
            description: task.description,
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate,
            user: String(task.user),
            project: task.project ? String(task.project) : null
        };
        const updatedTask = await Task.findByIdAndUpdate(
            id,
            updates,
            {
                new: true,
                runValidators: true
            }
        )
            .populate("user", "name email role")
            .populate("project", "name");

        const changedFields = [];
        ["title", "description", "priority", "status"].forEach((field) => {
            if (
                updates[field] !== undefined &&
                updates[field] !== previousTask[field]
            ) {
                changedFields.push(field);
            }
        });
        const oldDueDate = previousTask.dueDate
            ? new Date(previousTask.dueDate).getTime()
            : null;
        const newDueDate = updatedTask.dueDate
            ? new Date(updatedTask.dueDate).getTime()
            : null;
        if (oldDueDate !== newDueDate) changedFields.push("dueDate");
        const newAssigneeId = String(updatedTask.user?._id || updatedTask.user);
        if (previousTask.user !== newAssigneeId) changedFields.push("assignee");
        const newProjectId = updatedTask.project?._id
            ? String(updatedTask.project._id)
            : null;
        if (previousTask.project !== newProjectId) changedFields.push("project");

        let activityWarning;
        if (changedFields.length) {
            try {
                const relevantProjectIds = uniqueIds([
                    previousTask.project,
                    newProjectId
                ]);
                const projects = relevantProjectIds.length
                    ? await Project.find({
                        _id: { $in: relevantProjectIds }
                    })
                        .select("members")
                        .lean()
                    : [];
                const recipientIds = uniqueIds([
                    previousTask.user,
                    newAssigneeId,
                    ...projects.flatMap((item) => item.members)
                ]);
                if (!isAdmin(req)) {
                    const admins = await User.find({
                        role: "admin",
                        isActive: true
                    }).select("_id");
                    recipientIds.push(...admins.map((admin) => String(admin._id)));
                }

                const describeChange = (field) => {
                    if (field === "status") {
                        return `status changed from ${previousTask.status} to ${updatedTask.status}`;
                    }
                    if (field === "priority") {
                        return `priority changed from ${previousTask.priority} to ${updatedTask.priority}`;
                    }
                    if (field === "dueDate") {
                        return `due date changed to ${updatedTask.dueDate
                            ? new Date(updatedTask.dueDate).toLocaleDateString()
                            : "none"}`;
                    }
                    if (field === "assignee") {
                        return `assigned to ${updatedTask.user?.name || "a team member"}`;
                    }
                    return `${field} updated`;
                };
                const type = changedFields.includes("assignee")
                    ? "task.assigned"
                    : changedFields.includes("status")
                        ? "task.status_changed"
                        : changedFields.includes("priority")
                            ? "task.priority_changed"
                            : changedFields.includes("dueDate")
                                ? "task.due_date_changed"
                                : "task.updated";

                await recordActivity({
                    type,
                    message: `Task "${updatedTask.title}" ${changedFields
                        .map(describeChange)
                        .join("; ")}.`,
                    actorId: req.user.id,
                    recipientIds,
                    targetTeam: newProjectId ? `project:${newProjectId}` : null,
                    projectId: newProjectId,
                    taskId: updatedTask._id,
                    metadata: {
                        changedFields,
                        previousStatus: previousTask.status,
                        newStatus: updatedTask.status,
                        previousPriority: previousTask.priority,
                        newPriority: updatedTask.priority
                    },
                    dedupeKey: `task:${updatedTask._id}:updated:${updatedTask.updatedAt.getTime()}`
                });
            } catch (error) {
                logError("Record task update activity error", error);
                activityWarning =
                    "The task was updated, but its activity notifications could not be saved.";
            }
        }

        return res.status(200).json({
            success: true,
            message: "Task updated successfully",
            task: updatedTask,
            activityWarning
        });

    } catch (error) {
        logError("Update Task Error", error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

router.post("/:id/comments", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        const text = typeof req.body.text === "string"
            ? req.body.text.trim()
            : "";
        if (!text || text.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Comment must contain between 1 and 2000 characters."
            });
        }

        const task = await Task.findById(req.params.id);
        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }
        if (
            !isAdmin(req) &&
            String(task.user) !== String(req.user.id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot comment on another member's task."
            });
        }

        task.comments.push({
            author: req.user.id,
            text
        });
        await task.save();

        const savedTask = await Task.findById(task._id)
            .populate("user", "name email role")
            .populate("project", "name")
            .populate("comments.author", "name");
        const comment = savedTask.comments[savedTask.comments.length - 1];
        const project = savedTask.project?._id
            ? await Project.findById(savedTask.project._id)
                .select("members")
                .lean()
            : null;
        const admins = !isAdmin(req)
            ? await User.find({ role: "admin", isActive: true }).select("_id")
            : [];
        const recipientIds = uniqueIds([
            savedTask.user?._id,
            ...(project?.members || []),
            ...admins.map((admin) => admin._id)
        ]);
        let activityWarning;

        try {
            const actor = await User.findById(req.user.id).select("name").lean();
            await recordActivity({
                type: "task.comment_added",
                message: `${actor?.name || "A team member"} commented on task "${savedTask.title}".`,
                actorId: req.user.id,
                recipientIds,
                targetTeam: savedTask.project?._id
                    ? `project:${savedTask.project._id}`
                    : null,
                projectId: savedTask.project?._id || null,
                taskId: savedTask._id,
                metadata: { commentId: String(comment._id), text },
                dedupeKey: `task:${savedTask._id}:comment:${comment._id}`
            });
        } catch (error) {
            logError("Record task comment activity error", error);
            activityWarning =
                "The comment was saved, but its activity notification could not be published.";
        }

        return res.status(201).json({
            success: true,
            comment,
            activityWarning
        });
    } catch (error) {
        logError("Add task comment error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to add task comment."
        });
    }
});

// ==========================================
// DELETE - DELETE TASK
// Admin only
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({
                success: false,
                message: "Only Admin can delete tasks"
            });
        }

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const deletedTask = await Task.findById(id);

        if (!deletedTask) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        const project = deletedTask.project
            ? await Project.findById(deletedTask.project).select("members").lean()
            : null;
        await Task.findByIdAndDelete(id);
        let activityWarning;
        try {
            await recordActivity({
                type: "task.deleted",
                message: `Task "${deletedTask.title}" was deleted.`,
                actorId: req.user.id,
                recipientIds: uniqueIds([
                    deletedTask.user,
                    ...(project?.members || [])
                ]),
                targetTeam: deletedTask.project
                    ? `project:${deletedTask.project}`
                    : null,
                projectId: deletedTask.project,
                metadata: { taskId: String(deletedTask._id) },
                dedupeKey: `task:${deletedTask._id}:deleted`
            });
        } catch (error) {
            logError("Record task deletion activity error", error);
            activityWarning =
                "The task was deleted, but its activity notification could not be saved.";
        }

        return res.status(200).json({
            success: true,
            message: "Task deleted successfully",
            activityWarning
        });

    } catch (error) {
        logError("Delete Task Error", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete task"
        });
    }
});

export default router;
