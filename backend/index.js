require('dotenv').config();
const { ClerkExpressRequireAuth, verifyToken } = require('@clerk/clerk-sdk-node');
// ...rest of your server setup...

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("No token provided"));
  try {
    const payload = await verifyToken(token);
    socket.user = payload;
    next();
  } catch (err) {
    next(new Error("Unauthorized"));
  }
});