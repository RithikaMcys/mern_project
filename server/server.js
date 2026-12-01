import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import connectDB from "./config/db.js";
import authRoutes from "./routes/AuthRoutes.js";

dotenv.config();

const app = express();

// Security
app.use(helmet());

// CORS
app.use(cors({
    origin: [
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    credentials: true
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiter
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100
});

app.use("/api", limiter);

// Home route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Welcome to PulseWorks AI Backend"
    });
});

// Health route
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "API is healthy"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log("================================");
            console.log("PULSEWORKS AI BACKEND");
            console.log("================================");
            console.log(`Server running: http://localhost:${PORT}`);
            console.log("MongoDB: Connected");
            console.log("Authentication: Enabled");
            console.log("================================");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();