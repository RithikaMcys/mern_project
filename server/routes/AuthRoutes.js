import express from "express";

import {
    registerUser,
    loginUser,
    updatePassword,
    refreshAccessToken,
    logoutUser
} from "../controllers/AuthController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Register API
router.post("/register", registerUser);

// Login API
router.post("/login", loginUser);

// Update Password API (Protected)
router.put("/update-password", authMiddleware, updatePassword);

// Refresh Access Token API
router.post("/refresh", refreshAccessToken);

// Logout API
router.post("/logout", logoutUser);

export default router;