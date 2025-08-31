import React, {
  useEffect,
  useState,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";
import rough from "roughjs";
import usePanZoom from "./tools/usePanZoom";
import useDrawingTools from "./tools/useDrawingTools";
import { toast } from "react-toastify";
import "./index.css";

// Utility: generate a random color (for user cursors)
const userColors = {};
function getUserColor(userId) {
  if (!userColors[userId]) {
    // Random pastel color
    userColors[userId] =
      "hsl(" + Math.floor(Math.random() * 360) + ", 70%, 75%)";
  }
  return userColors[userId];
}

// Throttle function for batching emits
function throttle(func, limit) {
  let inThrottle;
  return function (...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

const Whiteboard = ({
  canvasRef: propCanvasRef,
  ctxRef: propCtxRef,
  elements,
  setElements,
  liveCursors,
  tool,
  color = "#000000",
  user,
  socket,
  pencilSize = 2,
}) => {
  const localCanvasRef = useRef(null);
  const localCtxRef = useRef(null);
  const canvasRef = propCanvasRef || localCanvasRef;
  const ctxRef = propCtxRef || localCtxRef;

  const [connectionStatus, setConnectionStatus] = useState("connected");
  const [mousePos, setMousePos] = useState(null);

  const isPresenter = !!user?.presenter;

  // Pan & Zoom hook
  const {
    scale = 1,
    offset = { x: 0, y: 0 },
    onWheel,
    onMouseDown: onPanDown,
    onMouseMove: onPanMove,
    onMouseUp: onPanUp,
    reset: resetPanZoom,
  } = usePanZoom({ minScale: 0.2, maxScale: 4, scaleStep: 0.1 });

  // Drawing tools hook
  const { onMouseDown, onMouseMove, onMouseUp } = useDrawingTools({
    tool,
    color,
    scale,
    offset,
    setElements,
    pencilSize,
  });

  // Unified socket connection status handler
  useEffect(() => {
    if (!socket) return;

    const onConnect = () => setConnectionStatus("connected");
    const onDisconnect = (reason) => {
      if (reason === "io client disconnect") setConnectionStatus("disconnected");
      else setConnectionStatus("reconnecting");
    };
    const onReconnectFailed = () => setConnectionStatus("disconnected");
    const onReconnectAttempt = () => setConnectionStatus("reconnecting");

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.io.on("reconnect_failed", onReconnectFailed);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.io.off("reconnect_failed", onReconnectFailed);
    };
  }, [socket]);

  // Throttled drawing event emitter to limit socket traffic
  const emitDrawingAction = useCallback(
    throttle((action) => {
      if (isPresenter && socket && user?.roomId) {
        socket.emit("whiteboardAction", { roomId: user.roomId, action });
      }
    }, 25),
    [socket, user, isPresenter]
  );

  // Update elements, emit changes for new actions added
  const setElementsAndEmit = useCallback(
    (updater) => {
      setElements((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (next.length > prev.length) {
          const action = next[next.length - 1];
          emitDrawingAction(action);
        }
        return next;
      });
    },
    [setElements, emitDrawingAction]
  );

  // Listen for whiteboard updates from backend
  useEffect(() => {
    if (!socket) return;

    const handleAction = ({ action }) => {
      setElements((prev) => [...prev, action]);
    };

    const handleElements = ({ elements }) => setElements(elements);

    socket.on("whiteboardAction", handleAction);
    socket.on("whiteboardElements", handleElements);

    if (user?.roomId) {
      socket.emit("requestWhiteboardElements", { roomId: user.roomId });
    }

    return () => {
      socket.off("whiteboardAction", handleAction);
      socket.off("whiteboardElements", handleElements);
    };
  }, [socket, user?.roomId, setElements]);

  // Canvas resizing & setup
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      const width = parent.clientWidth;
      const height = parent.clientHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      ctxRef.current = ctx;
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [canvasRef, ctxRef]);

  // Draw whiteboard elements and cursors (rendering loop)
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    // Draw white background
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);

    // Draw all elements
    const rc = rough.canvas(canvas);
    elements.forEach((element) => {
      if (!element) return;
      const { type, stroke = "#000", size = 2 } = element;

      if (type === "rect") {
        rc.rectangle(element.x || 0, element.y || 0, element.w || 0, element.h || 0, {
          stroke,
          strokeWidth: size,
        });
      } else if (type === "line") {
        rc.line(element.x1 || 0, element.y1 || 0, element.x2 || 0, element.y2 || 0, {
          stroke,
          strokeWidth: size,
        });
      } else if (type === "pencil") {
        const path = Array.isArray(element.path) ? element.path : [];
        if (path.length > 1) {
          rc.linearPath(path, { stroke, strokeWidth: size, roughness: 1 });
        } else if (path.length === 1) {
          const [x, y] = path[0];
          rc.circle(x, y, size, { stroke, strokeWidth: size });
        }
      }
    });

    ctx.restore();

    // Draw live cursors from other users
    ctx.save();
    ctx.resetTransform();
    liveCursors?.forEach(({ userId, x, y, name }) => {
      if (userId === user?.userId) return;
      const color = getUserColor(userId);
      const radius = 6;

      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.strokeStyle = "#333";
      ctx.lineWidth = 1;
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();

      ctx.font = "12px Arial";
      ctx.fillStyle = "#222";
      ctx.fillText(name || "Anon", x + radius + 3, y + 5);
    });
    ctx.restore();
  }, [elements, scale, offset, canvasRef, ctxRef, liveCursors, user?.userId]);

  // Emit local mouse move (for cursor broadcasting)
  useEffect(() => {
    if (!socket || !user?.roomId || !user?.userId) return;

    const handleMouseMove = (e) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      setMousePos({ x, y });

      // Emit throttled cursor position updates
      if (socket && isPresenter) {
        socket.emit("cursor-move", {
          roomId: user.roomId,
          userId: user.userId,
          x,
          y,
          name: user.name,
        });
      }
    };

    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.addEventListener("mousemove", handleMouseMove);
    return () => canvas.removeEventListener("mousemove", handleMouseMove);
  }, [socket, user, isPresenter, canvasRef]);

  // Mouse event handlers
  const handleCanvasMouseDown = (e) => {
    if (e.button === 1 || (e.ctrlKey && e.button === 0)) {
      onPanDown(e);
    } else {
      onMouseDown(e);
    }
  };
  const handleCanvasMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    if (e.buttons === 4 || (e.ctrlKey && e.buttons === 1)) {
      onPanMove(e);
    } else {
      onMouseMove(e, elements);
    }
  };
  const handleCanvasMouseUp = (e) => {
    onPanUp(e);
    onMouseUp(e);
  };
  const handleCanvasMouseLeave = () => setMousePos(null);

  return (
    <div className="whiteboard-container" style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* Connection status overlay */}
      {connectionStatus !== "connected" && (
        <div className="connection-overlay">
          {connectionStatus === "reconnecting"
            ? "Reconnecting to server..."
            : "Disconnected from server."}
        </div>
      )}

      {/* Toolbar */}
      <div className="whiteboard-toolbar">
        <button className="btn btn-secondary btn-sm" onClick={resetPanZoom} title="Reset Zoom/Pan">
          Reset Zoom/Pan
        </button>
        <button
          className="btn btn-secondary btn-sm"
          title="Download Whiteboard as PNG"
          onClick={() => {
            if (!canvasRef.current) return;
            const link = document.createElement("a");
            link.download = "whiteboard.png";
            link.href = canvasRef.current.toDataURL("image/png");
            link.click();
          }}
        >
          Download Canvas
        </button>
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        onMouseDown={isPresenter ? handleCanvasMouseDown : undefined}
        onMouseMove={isPresenter ? handleCanvasMouseMove : undefined}
        onMouseUp={isPresenter ? handleCanvasMouseUp : undefined}
        onMouseLeave={isPresenter ? handleCanvasMouseLeave : undefined}
        onWheel={isPresenter ? onWheel : (e) => e.preventDefault()}
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#fff",
          cursor: isPresenter ? "crosshair" : "not-allowed",
          touchAction: "none",
          display: "block",
        }}
        tabIndex={-1}
        aria-readonly={!isPresenter}
      />

      {/* Pencil cursor preview for presenter */}
      {isPresenter && mousePos && tool === "pencil" && (
        <div
          className="cursor-preview"
          style={{
            position: "absolute",
            left: mousePos.x - pencilSize / 2,
            top: mousePos.y - pencilSize / 2,
            width: pencilSize,
            height: pencilSize,
            borderRadius: "50%",
            border: `2px solid ${color}`,
            backgroundColor: "rgba(255,255,255,0.5)",
            pointerEvents: "none",
            boxShadow: `0 0 4px 1px ${color}66`,
            mixBlendMode: "multiply",
            zIndex: 999,
          }}
        />
      )}
    </div>
  );
};

export default Whiteboard;
