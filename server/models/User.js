
import mongoose from "mongoose";

// REFRESH TOKEN SESSION SCHEMA
const refreshTokenSchema = new mongoose.Schema(
    {
        tokenHash: {
            type: String,
            required: true
        },

        expiresAt: {
            type: Date,
            required: true
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        _id: true
    }
);

// USER SCHEMA
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8
        },

        role: {
            type: String,
            enum: ["admin", "member"],
            default: "member"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        // REFRESH TOKEN SESSIONS
        refreshTokens: {
            type: [refreshTokenSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

// CREATE MODEL
const User = mongoose.model("User", userSchema);

export default User;
