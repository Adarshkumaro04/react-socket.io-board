import { io } from "socket.io-client";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { verifyToken } from "@clerk/clerk-sdk-node";

const URL = "http://localhost:5000";

const useSocket = () => {
  const { getToken } = useAuth();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      const s = io(URL, {
        auth: { token },
        transports: ["websocket"],       // ✅ Use WebSocket only
        upgrade: false,                  // ✅ Prevent fallback to polling
        reconnection: true,             // ✅ Enable automatic reconnect
        reconnectionAttempts: 5,        // ✅ Try 5 times
        reconnectionDelay: 1000,        // ✅ 1s delay between retries
        timeout: 20000,                 // ✅ 20s to establish connection
        pingInterval: 10000,            // ✅ Ping server every 10s
        pingTimeout: 30000,             // ✅ Wait 30s for pong before closing (match server)
      });

      s.use(async (socket, next) => {
        const token = socket.handshake.auth.token;
        try {
          const payload = await verifyToken(token);
          socket.user = payload;
          next();
        } catch (err) {
          next(new Error("Unauthorized"));
        }
      });

      setSocket(s);
    })();
  }, [getToken]);

  return socket;
};

export default useSocket;
