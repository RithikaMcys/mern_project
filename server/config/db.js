import mongoose from "mongoose";
import dotenv from "dotenv";
import { logError, default as logger } from "./logger.js";

dotenv.config();

const connectDB = async () => {
    try {
        // Check MongoDB connection string
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in .env file");
        }

        // Connect to MongoDB Atlas
        const connection = await mongoose.connect(
            process.env.MONGO_URI
        );

        logger.info("MongoDB connected successfully", {
            host: connection.connection.host,
            database: connection.connection.name
        });

    } catch (error) {
        logError("MongoDB connection failed", error);

        throw error;
    }
};

export default connectDB;