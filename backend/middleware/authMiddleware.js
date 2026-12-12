
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { logAuthError } from "../config/logger.js";

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login first."
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication configuration error."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token is missing."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!decoded.id || !decoded.role) {
            return res.status(401).json({
                success: false,
                message: "Invalid token payload."
            });
        }

        const user = await User.findById(decoded.id)
            .select("role isActive")
            .lean();

        if (!user || !user.isActive || user.role !== decoded.role) {
            return res.status(403).json({
                success: false,
                message: "Account is inactive or no longer authorized."
            });
        }

        req.user = decoded;
        return next();

    } catch (error) {
        if (
            error.name !== "JsonWebTokenError" &&
            error.name !== "TokenExpiredError" &&
            error.name !== "NotBeforeError"
        ) {
            logAuthError("Authentication middleware error", error);
            return res.status(500).json({
                success: false,
                message: "Authentication could not be verified."
            });
        }

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
};

export default authMiddleware;
