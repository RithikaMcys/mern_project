
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { disconnectUserSockets } from "../sockets/socketServer.js";
import { recordActivity } from "../services/activityService.js";
import { logError } from "../config/logger.js";

// TOKEN SETTINGS
const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_DAYS = 7;

const REFRESH_TOKEN_MAX_AGE =
    REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;

// COOKIE SETTINGS
const getCookieOptions = () => {
    const secure = process.env.NODE_ENV === "production";

    return {
        httpOnly: true,
        secure,
        sameSite: secure ? "none" : "strict",
        path: "/api/auth"
    };
};

// PASSWORD STRENGTH VALIDATION
const validatePassword = (password) => {
    const strongPassword =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    return strongPassword.test(password);
};

// GENERATE ACCESS TOKEN
const generateAccessToken = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is missing in .env");
    }

    return jwt.sign(
        {
            id: user._id.toString(),
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: ACCESS_TOKEN_EXPIRY,
            algorithm: "HS256"
        }
    );
};

// GENERATE SECURE REFRESH TOKEN
const generateRefreshToken = () => {
    return crypto.randomBytes(64).toString("base64url");
};

// HASH REFRESH TOKEN
const hashRefreshToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};

// SET REFRESH TOKEN COOKIE
const setRefreshCookie = (res, token) => {
    res.cookie("pulseworks_refresh", token, {
        ...getCookieOptions()
    });
};

// CLEAR REFRESH TOKEN COOKIE
const clearRefreshCookie = (res) => {
    res.clearCookie(
        "pulseworks_refresh",
        getCookieOptions()
    );
};

const setAccessCookie = (res, token) => {
    res.cookie("pulseworks_access", token, {
        ...getCookieOptions(),
        path: "/"
    });
};

const clearAccessCookie = (res) => {
    res.clearCookie("pulseworks_access", {
        ...getCookieOptions(),
        path: "/"
    });
};

// REMOVE EXPIRED REFRESH TOKENS
const removeExpiredTokens = (user) => {
    user.refreshTokens = user.refreshTokens.filter(
        (session) => session.expiresAt > new Date()
    );
};


// REGISTER
export const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (!validatePassword(password)) {
            return res.status(400).json({
                success: false,
                message:
                    "Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character."
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already exists"
            });
        }

        // Hash password using bcrypt
        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "member"
        });

        let activityWarning;
        try {
            const admins = await User.find({
                role: "admin",
                isActive: true
            }).select("_id");

            await recordActivity({
                type: "user.created",
                message: `${user.name} joined the workspace.`,
                actorId: user._id,
                recipientIds: admins.map((admin) => admin._id),
                targetTeam: "admins",
                metadata: { userId: String(user._id) },
                dedupeKey: `user:${user._id}:created`
            });
        } catch (error) {
            logError("Record user registration activity error", error);
            activityWarning =
                "Registration succeeded, but the admin activity notification could not be saved.";
        }

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            activityWarning,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        logError("Register Error", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email already exists"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    }
};


// LOGIN
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({
            email: normalizedEmail
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Account is inactive"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate short-lived access token
        const accessToken = generateAccessToken(user);

        // Generate refresh token
        const refreshToken = generateRefreshToken();

        const tokenHash = hashRefreshToken(refreshToken);

        const expiresAt = new Date(
            Date.now() + REFRESH_TOKEN_MAX_AGE
        );

        // Remove expired sessions
        removeExpiredTokens(user);

        // Keep a maximum of 5 active sessions
        if (user.refreshTokens.length >= 5) {
            user.refreshTokens.sort(
                (a, b) => a.createdAt - b.createdAt
            );

            user.refreshTokens.shift();
        }

        // Store only the hashed refresh token
        user.refreshTokens.push({
            tokenHash,
            expiresAt
        });

        await user.save();

        // Send refresh token in HttpOnly cookie
        setRefreshCookie(res, refreshToken);
        setAccessCookie(res, accessToken);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token: accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        logError("Login Error", error);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};


// REFRESH ACCESS TOKEN
export const refreshAccessToken = async (req, res) => {
    try {
        const refreshToken = req.cookies?.pulseworks_refresh;

        if (!refreshToken) {
            clearRefreshCookie(res);
            clearAccessCookie(res);

            return res.status(401).json({
                success: false,
                message: "Refresh token missing. Please login again."
            });
        }

        const tokenHash = hashRefreshToken(refreshToken);

        const user = await User.findOne({
            "refreshTokens.tokenHash": tokenHash
        });

        if (!user || !user.isActive) {
            clearRefreshCookie(res);
            clearAccessCookie(res);

            return res.status(401).json({
                success: false,
                message: "Invalid refresh token. Please login again."
            });
        }

        // Find the matching session
        const session = user.refreshTokens.find(
            (item) => item.tokenHash === tokenHash
        );

        if (!session || session.expiresAt <= new Date()) {
            if (session) {
                user.refreshTokens.pull(session._id);
                await user.save();
            }

            clearRefreshCookie(res);
            clearAccessCookie(res);

            return res.status(401).json({
                success: false,
                message: "Refresh token expired. Please login again."
            });
        }

        // Generate new access token
        const accessToken = generateAccessToken(user);

        // Rotate refresh token
        const newRefreshToken = generateRefreshToken();

        const newTokenHash = hashRefreshToken(newRefreshToken);

        const newExpiresAt = new Date(
            Date.now() + REFRESH_TOKEN_MAX_AGE
        );

        // Replace old session token
        user.refreshTokens.pull(session._id);

        user.refreshTokens.push({
            tokenHash: newTokenHash,
            expiresAt: newExpiresAt
        });

        await user.save();

        setRefreshCookie(res, newRefreshToken);
        setAccessCookie(res, accessToken);

        return res.status(200).json({
            success: true,
            message: "Access token refreshed successfully",
            token: accessToken
        });

    } catch (error) {
        logError("Refresh Token Error", error);

        clearRefreshCookie(res);
        clearAccessCookie(res);

        return res.status(500).json({
            success: false,
            message: "Token refresh failed"
        });
    }
};


// LOGOUT
export const logoutUser = async (req, res) => {
    try {
        const refreshToken = req.cookies?.pulseworks_refresh;
        let userId;

        if (refreshToken) {
            const tokenHash = hashRefreshToken(refreshToken);
            const user = await User.findOne({
                "refreshTokens.tokenHash": tokenHash
            }).select("_id");

            await User.updateOne(
                {
                    "refreshTokens.tokenHash": tokenHash
                },
                {
                    $pull: {
                        refreshTokens: {
                            tokenHash
                        }
                    }
                }
            );

            userId = user?._id;
        }

        if (!userId && req.cookies?.pulseworks_access) {
            try {
                const payload = jwt.verify(
                    req.cookies.pulseworks_access,
                    process.env.JWT_SECRET,
                    { algorithms: ["HS256"] }
                );
                userId = payload.id;
            } catch {
                userId = null;
            }
        }

        if (userId) {
            disconnectUserSockets(userId);
        }

        clearRefreshCookie(res);
        clearAccessCookie(res);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });

    } catch (error) {
        logError("Logout Error", error);

        clearRefreshCookie(res);
        clearAccessCookie(res);

        return res.status(500).json({
            success: false,
            message: "Logout failed"
        });
    }
};


// UPDATE PASSWORD
export const updatePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Current password and new password are required"
            });
        }

        if (!validatePassword(newPassword)) {
            return res.status(400).json({
                success: false,
                message:
                    "New password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character."
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect"
            });
        }

        const isSamePassword = await bcrypt.compare(
            newPassword,
            user.password
        );

        if (isSamePassword) {
            return res.status(400).json({
                success: false,
                message:
                    "New password must be different from current password"
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);

        // Revoke all refresh-token sessions after password change
        user.refreshTokens = [];

        await user.save();

        disconnectUserSockets(user._id);
        clearRefreshCookie(res);
        clearAccessCookie(res);

        return res.status(200).json({
            success: true,
            message: "Password updated successfully. Please login again."
        });

    } catch (error) {
        logError("Update Password Error", error);

        return res.status(500).json({
            success: false,
            message: "Password update failed"
        });
    }
};
