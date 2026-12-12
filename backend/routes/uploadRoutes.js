
import express from "express";
import multer from "multer";
import mongoose from "mongoose";

import cloudinary from "../config/cloudinary.js";
import Project from "../models/Project.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { logError } from "../config/logger.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

router.post(
  "/",
  authMiddleware,
  upload.single("image"),
  async (req, res) => {
    try {
      if (req.user.role !== "admin") {
        return res.status(403).json({
          success: false,
          message: "Only admins can upload project images."
        });
      }

      const { projectId } = req.body;

      // Check image
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "No image uploaded."
        });
      }

      if (!req.file.mimetype.startsWith("image/")) {
        return res.status(415).json({
          success: false,
          message: "Only image files can be uploaded."
        });
      }

      // Check project ID
      if (!projectId || !mongoose.isValidObjectId(projectId)) {
        return res.status(400).json({
          success: false,
          message: "Valid project ID is required."
        });
      }

      // Find project
      const project = await Project.findById(projectId);

      if (!project) {
        return res.status(404).json({
          success: false,
          message: "Project not found."
        });
      }

      // Convert image into Base64
      const base64 = req.file.buffer.toString("base64");

      const dataUri =
        `data:${req.file.mimetype};base64,${base64}`;

      // Upload image to Cloudinary
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: "pulseworks"
      });

      // Automatically save Cloudinary URL in MongoDB
      project.imageUrl = result.secure_url;

      await project.save();

      res.status(200).json({
        success: true,
        message: "Image uploaded and saved successfully.",
        imageUrl: project.imageUrl,
        project
      });

    } catch (error) {
      logError("Upload error", error);

      res.status(500).json({
        success: false,
        message: "Image upload failed."
      });
    }
  }
);

export default router;
