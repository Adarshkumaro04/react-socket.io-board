// server.js

require("dotenv").config(); // For loading CLERK_SECRET_KEY from .env

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const { ClerkExpressRequireAuth, clerkClient, verifyToken } = require("@clerk/clerk-sdk-node");

const {
  addUser,
  getUser,
  removeUser,
  getUsersInRoom,
  getUserByUserId,
} = require("./utils/users");

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: "*", // TODO: Specify your frontend URL in production
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

// Express protected route example (optional)
app.get("/", (req, res) => {
  res.send("✅ MERN Realtime Board Sharing Server is running!");
});

// Example of a protected API route
app.get("/protected", ClerkExpressRequireAuth(), (req, res) => {
  res.json({ message: "This is a protected API route", userId: req.auth.userId });
});

// Helper to find user by userId in a room
const findUserInRoom = (roomId, userId) => getUserByUserId(roomId, userId);

// Setup Socket.IO with authentication middleware
const io = new Server(server, {
  cors: {
    origin: "*", // TODO: Restrict in production
    methods: ["GET", "POST"],
  },
  transports: ["websocket"], // websocket only
  pingInterval: 10000,
  pingTimeout: 25000,
  allowEIO3: true,
});

// In-memory whiteboard data stores
const whiteboardImages = new Map();
const whiteboardElements = new Map();

/**
 * Socket.IO middleware for Clerk JWT token verification.
 * Verifies token on handshake and attaches authenticated userId to the socket.
 */
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) {
      console.error("[Socket.IO auth] No token provided");
      return next(new Error("Authentication error: No token provided"));
    }

    const payload = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
    });

    // Store verified Clerk user id in socket instance
    socket.userId = payload.sub;
    next();
  } catch (err) {
    console.error("[Socket.IO auth] Invalid token", err);
    next(new Error("Authentication error: Invalid token"));
  }
});

io.on("connection", (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}, userId: ${socket.userId}`);

  // Promote user to presenter in their room
  socket.on("makePresenter", ({ targetUserId }) => {
    const user = getUser(socket.id);
    if (!user) {
      console.warn(`[makePresenter] User not found for socket ${socket.id}`);
      return;
    }
    const { roomId } = user;
    if (!roomId) return;

    // Clear all presenters in the room
    const usersInRoom = getUsersInRoom(roomId);
    usersInRoom.forEach((u) => (u.presenter = false));

    // Set target user as presenter (must verify targetUserId)
    const targetUser = findUserInRoom(roomId, targetUserId);
    if (targetUser) {
      targetUser.presenter = true;
      console.log(`[makePresenter] User ${targetUserId} is now presenter in room ${roomId}`);
    } else {
      console.warn(`[makePresenter] Target user ${targetUserId} not found in room ${roomId}`);
    }

    io.to(roomId).emit("roomUsersUpdate", { users: getUsersInRoom(roomId) });
    io.to(roomId).emit("presenterUpdated", { users: getUsersInRoom(roomId) });
  });

  // User joins a room - userId will be taken from socket.userId, ignoring client param for security
  socket.on("join-room", ({ name, roomId, host = false, presenter = false }) => {
    if (!roomId) {
      console.warn(`[join-room] Missing roomId`);
      return;
    }

    const userId = socket.userId;
    if (!userId) {
      console.warn(`[join-room] Missing userId from authenticated socket`);
      return;
    }

    socket.join(roomId);
    socket.roomId = roomId;

    const users = addUser({ name, userId, roomId, host, presenter, socketId: socket.id });

    console.log(`[join-room] User ${userId} joined room ${roomId}`);

    io.to(roomId).emit("roomUsersUpdate", { users });
    io.to(roomId).emit("presenterUpdated", { users });
    io.to(roomId).emit("userJoinedMessageBroadcasted", { name, userId, users });

    // Send fallback whiteboard image if present
    const lastImage = whiteboardImages.get(roomId);
    if (lastImage) {
      console.log(`[join-room] Sending whiteBoardDataResponse to ${userId} in room ${roomId}`);
      socket.emit("whiteBoardDataResponse", { imgURL: lastImage });
    }

    // Extra delayed broadcast for sync
    setTimeout(() => {
      io.to(roomId).emit("roomUsersUpdate", { users: getUsersInRoom(roomId) });
      io.to(roomId).emit("presenterUpdated", { users: getUsersInRoom(roomId) });
    }, 500);
  });

  socket.on("whiteboardData", (imgURL) => {
    const roomId = socket.roomId;
    if (!roomId) return;

    whiteboardImages.set(roomId, imgURL);
    socket.broadcast.to(roomId).emit("whiteBoardDataResponse", { imgURL });
  });

  socket.on("whiteboardAction", ({ roomId, action }) => {
    if (!roomId || !action) return;

    if (!whiteboardElements.has(roomId)) whiteboardElements.set(roomId, []);
    whiteboardElements.get(roomId).push(action);

    socket.broadcast.to(roomId).emit("whiteboardAction", { action });
  });

  socket.on("requestWhiteboardElements", ({ roomId }) => {
    if (!roomId) return;
    const elements = whiteboardElements.get(roomId) || [];
    socket.emit("whiteboardElements", { elements });
  });

  socket.on("chat-message", ({ roomId, sender, text }) => {
    if (!roomId || !sender || !text) return;
    const timestamp = new Date().toISOString();
    io.to(roomId).emit("chat-message", { sender, text, timestamp });
  });

  socket.on("requestUsersList", ({ roomId }) => {
    if (!roomId) return;
    const users = getUsersInRoom(roomId);
    socket.emit("usersListResponse", { users });
  });

  // Handle disconnect and user cleanup
  socket.on("disconnect", () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    const user = getUser(socket.id);
    if (user) {
      removeUser(socket.id);
      const { roomId, name, userId } = user;

      io.to(roomId).emit("userLeftMessageBroadcasted", { name, userId });

      const updatedUsers = getUsersInRoom(roomId);
      io.to(roomId).emit("presenterUpdated", { users: updatedUsers });
      io.to(roomId).emit("roomUsersUpdate", { users: updatedUsers });
    }
  });
});

// Set PORT from env or default 5000
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
