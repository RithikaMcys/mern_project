import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import { logAuthError } from "../config/logger.js";

const parseCookies = cookieParser();

let io;

export function attachSocketServer(
  httpServer,
  clientOrigins = ["http://localhost:5173", "http://localhost:5174"]
) {
  io = new Server(httpServer, {
    cors: {
      origin: clientOrigins,
      credentials: true
    }
  });

  io.use((socket, next) => {
    parseCookies(socket.request, {}, async (cookieError) => {
      if (cookieError) {
        return next(new Error("Invalid authentication cookie."));
      }

      const accessToken = socket.request.cookies?.pulseworks_access;

      if (!accessToken || !process.env.JWT_SECRET) {
        return next(new Error("Authentication required."));
      }

      try {
        const payload = jwt.verify(
          accessToken,
          process.env.JWT_SECRET,
          { algorithms: ["HS256"] }
        );

        if (!payload.id || !payload.role || !payload.exp) {
          return next(new Error("Invalid authentication token."));
        }

        const user = await User.findById(payload.id)
          .select("role isActive")
          .lean();

        if (!user || !user.isActive || user.role !== payload.role) {
          return next(new Error("Account is not authorized."));
        }

        const expiresIn = payload.exp * 1000 - Date.now();

        if (expiresIn <= 0) {
          return next(new Error("Authentication token expired."));
        }

        socket.data.user = {
          id: String(user._id),
          role: user.role
        };
        socket.data.authExpiryTimer = setTimeout(
          () => socket.disconnect(true),
          expiresIn
        );
        socket.data.authExpiryTimer.unref?.();

        return next();
      } catch (error) {
        if (error.name !== "JsonWebTokenError" &&
            error.name !== "TokenExpiredError" &&
            error.name !== "NotBeforeError") {
          logAuthError("Socket authentication error", error);
        }

        return next(new Error("Authentication failed."));
      }
    });
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.data.user;

    socket.join(`user:${id}`);

    if (role === "admin") {
      socket.join("role:admin");
    }

    socket.emit("socket:ready", { userId: id, role });
    socket.on("disconnect", () => {
      clearTimeout(socket.data.authExpiryTimer);
    });
  });

  return io;
}

export function disconnectUserSockets(userId) {
  if (!io || !userId) return;

  io.in(`user:${userId}`).disconnectSockets(true);
}

export function broadcastActivity(activity, userIds = []) {
  if (!io) {
    throw new Error("Socket.IO server has not been initialized.");
  }

  const rooms = [
    "role:admin",
    ...new Set(userIds.map((userId) => `user:${userId}`))
  ];

  io.to(rooms).emit("activity:new", activity);
}

export function broadcastNotification(userId, notification) {
  if (!io) {
    throw new Error("Socket.IO server has not been initialized.");
  }

  io.to(`user:${userId}`).emit("notification:new", notification);
}
