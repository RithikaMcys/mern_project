
import express from "express";
import mongoose from "mongoose";

import Project from "../models/Project.js";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { recordActivity, uniqueIds } from "../services/activityService.js";
import { logError } from "../config/logger.js";

const router = express.Router();

// All project routes require login
router.use(authMiddleware);

// Check valid member IDs
async function validateMembers(memberIds) {
  if (!Array.isArray(memberIds)) {
    return false;
  }

  if (!memberIds.every((id) => mongoose.isValidObjectId(id))) {
    return false;
  }

  const uniqueIds = [...new Set(memberIds.map(String))];

  const users = await User.find({
    _id: { $in: uniqueIds },
    role: "member",
    isActive: true
  }).select("_id");

  return users.length === uniqueIds.length;
}

// Admins can view every project; members only see projects assigned to them.
router.get("/", async (req, res) => {
  try {
    const filter = req.user.role === "admin"
      ? {}
      : { members: req.user.id };
    const projectDocuments = await Project.find(filter)
      .populate("members", "name email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });
    const projects = projectDocuments.map((project) => {
      const data = project.toObject();
      return {
        ...data,
        progress: data.status === "Completed" ? 100 : data.progress
      };
    });

    res.status(200).json({
      success: true,
      count: projects.length,
      projects
    });

  } catch (error) {
    logError("Fetch projects error", error);

    res.status(500).json({
      message: "Failed to fetch projects."
    });
  }
});

// CREATE PROJECT
router.post("/", async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only admins can create projects."
      });
    }

    const {
      name,
      description,
      imageUrl,
      startDate,
      dueDate,
      status,
      priority,
      progress,
      members
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Project name is required."
      });
    }

    const memberIds = members || [];

    if (!(await validateMembers(memberIds))) {
      return res.status(400).json({
        message: "One or more team members are invalid."
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description,
      imageUrl: imageUrl || "",
      startDate: startDate || null,
      dueDate: dueDate || null,
      status,
      priority,
      progress: status === "Completed" ? 100 : progress,
      members: [...new Set(memberIds.map(String))],
      createdBy: req.user.id
    });

    const savedProject = await Project.findById(project._id)
      .populate("members", "name email")
      .populate("createdBy", "name email");

    let activityWarning;
    try {
      await recordActivity({
        type: "project.created",
        message: `Project "${savedProject.name}" was created.`,
        actorId: req.user.id,
        recipientIds: savedProject.members.map((member) => member._id),
        targetTeam: `project:${savedProject._id}`,
        projectId: savedProject._id,
        metadata: { status: savedProject.status },
        dedupeKey: `project:${savedProject._id}:created`
      });
    } catch (error) {
      logError("Record project creation activity error", error);
      activityWarning =
        "The project was created, but its activity notifications could not be saved.";
    }

    res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project: savedProject,
      activityWarning
    });

  } catch (error) {
    logError("Create project error", error);

    res.status(500).json({
      message: error.message || "Failed to create project."
    });
  }
});

// Admins can update project details; assigned members can update status only.
router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID."
      });
    }

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        message: "Project not found."
      });
    }

    const previousProject = {
      name: project.name,
      description: project.description,
      imageUrl: project.imageUrl,
      startDate: project.startDate,
      dueDate: project.dueDate,
      status: project.status,
      priority: project.priority,
      progress: project.progress,
      members: project.members.map(String)
    };

    if (req.user.role !== "admin") {
      const isAssignedMember = project.members.some(
        (memberId) => memberId.toString() === req.user.id.toString()
      );
      const submittedFields = Object.keys(req.body);

      if (!isAssignedMember) {
        return res.status(403).json({
          message: "You are not assigned to this project."
        });
      }

      if (
        submittedFields.length !== 1 ||
        submittedFields[0] !== "status"
      ) {
        return res.status(403).json({
          message: "Members can update the project stage only."
        });
      }

      if (!["Pending", "In Progress", "Completed"].includes(req.body.status)) {
        return res.status(400).json({
          message: "Invalid project stage."
        });
      }

      project.status = req.body.status;
    } else {
      const allowedFields = [
        "name",
        "description",
        "imageUrl",
        "startDate",
        "dueDate",
        "status",
        "priority",
        "progress"
      ];

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          project[field] = req.body[field];
        }
      });

      if (req.body.members !== undefined) {
        if (!(await validateMembers(req.body.members))) {
          return res.status(400).json({
            message: "One or more team members are invalid."
          });
        }

        project.members = [
          ...new Set(req.body.members.map(String))
        ];
      }
    }

    if (project.status === "Completed") {
      project.progress = 100;
    }

    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate("members", "name email")
      .populate("createdBy", "name email");

    const updatedMemberIds = updatedProject.members.map((member) =>
      String(member._id)
    );
    const addedMembers = updatedMemberIds.filter(
      (memberId) => !previousProject.members.includes(memberId)
    );
    const removedMembers = previousProject.members.filter(
      (memberId) => !updatedMemberIds.includes(memberId)
    );
    const changedFields = [
      "name",
      "description",
      "imageUrl",
      "startDate",
      "dueDate",
      "status",
      "priority",
      "progress"
    ].filter((field) => {
      const before = previousProject[field];
      const after = updatedProject[field];
      return before instanceof Date || after instanceof Date
        ? (before ? new Date(before).getTime() : null) !==
          (after ? new Date(after).getTime() : null)
        : before !== after;
    });
    if (addedMembers.length || removedMembers.length) {
      changedFields.push("members");
    }

    let activityWarning;
    if (changedFields.length) {
      try {
        const admins = req.user.role === "admin"
          ? []
          : await User.find({
            role: "admin",
            isActive: true
          }).select("_id");
        const recipients = uniqueIds([
          ...previousProject.members,
          ...updatedMemberIds,
          ...admins.map((admin) => admin._id)
        ]);
        await recordActivity({
          type: changedFields.includes("status")
            ? "project.status_changed"
            : "project.updated",
          message: changedFields.includes("status")
            ? `Project "${updatedProject.name}" status changed from ${previousProject.status} to ${updatedProject.status}.`
            : `Project "${updatedProject.name}" was updated (${changedFields.join(", ")}).`,
          actorId: req.user.id,
          recipientIds: recipients,
          targetTeam: `project:${updatedProject._id}`,
          projectId: updatedProject._id,
          metadata: {
            changedFields,
            previousStatus: previousProject.status,
            newStatus: updatedProject.status
          },
          dedupeKey: `project:${updatedProject._id}:updated:${updatedProject.updatedAt.getTime()}`
        });

        if (addedMembers.length || removedMembers.length) {
          await recordActivity({
            type: "team.updated",
            message: `The team assigned to project "${updatedProject.name}" was updated.`,
            actorId: req.user.id,
            recipientIds: recipients,
            targetTeam: `project:${updatedProject._id}`,
            projectId: updatedProject._id,
            metadata: { addedMembers, removedMembers },
            dedupeKey: `project:${updatedProject._id}:team-updated:${updatedProject.updatedAt.getTime()}`
          });

          for (const memberId of addedMembers) {
            await recordActivity({
              type: "team.member_added",
              message: `A member was added to the team for project "${updatedProject.name}".`,
              actorId: req.user.id,
              recipientIds: recipients,
              targetTeam: `project:${updatedProject._id}`,
              projectId: updatedProject._id,
              metadata: { memberId },
              dedupeKey: `project:${updatedProject._id}:member-added:${memberId}:${updatedProject.updatedAt.getTime()}`
            });
          }

          for (const memberId of removedMembers) {
            await recordActivity({
              type: "team.member_removed",
              message: `A member was removed from the team for project "${updatedProject.name}".`,
              actorId: req.user.id,
              recipientIds: recipients,
              targetTeam: `project:${updatedProject._id}`,
              projectId: updatedProject._id,
              metadata: { memberId },
              dedupeKey: `project:${updatedProject._id}:member-removed:${memberId}:${updatedProject.updatedAt.getTime()}`
            });
          }
        }
      } catch (error) {
        logError("Record project update activity error", error);
        activityWarning =
          "The project was updated, but its activity notifications could not be saved.";
      }
    }

    res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      project: updatedProject,
      activityWarning
    });

  } catch (error) {
    logError("Update project error", error);

    res.status(500).json({
      message: error.message || "Failed to update project."
    });
  }
});

// Only admins can delete projects.
router.delete("/:id", async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only admins can delete projects."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID."
      });
    }

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        message: "Project not found."
      });
    }

    await Project.findByIdAndDelete(req.params.id);
    let activityWarning;
    try {
      await recordActivity({
        type: "project.deleted",
        message: `Project "${project.name}" was deleted.`,
        actorId: req.user.id,
        recipientIds: project.members,
        targetTeam: `project:${project._id}`,
        projectId: project._id,
        dedupeKey: `project:${project._id}:deleted`
      });
    } catch (error) {
      logError("Record project deletion activity error", error);
      activityWarning =
        "The project was deleted, but its activity notification could not be saved.";
    }

    res.status(200).json({
      success: true,
      message: "Project deleted successfully.",
      activityWarning
    });

  } catch (error) {
    logError("Delete project error", error);

    res.status(500).json({
      message: "Failed to delete project."
    });
  }
});

export default router;
