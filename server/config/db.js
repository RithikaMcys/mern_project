import mongoose from "mongoose";
import dotenv from "dotenv";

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

        console.log("--------------------------------");
        console.log("PULSEWORKS AI DATABASE");
        console.log("--------------------------------");
        console.log("MongoDB Connected Successfully!");
        console.log(`Database Host: ${connection.connection.host}`);
        console.log(`Database Name: ${connection.connection.name}`);
        console.log("--------------------------------");

    } catch (error) {
        console.error("--------------------------------");
        console.error("MongoDB Connection Failed!");
        console.error("Error:", error.message);
        console.error("--------------------------------");

        throw error;
    }
};

export default connectDB;