import React, { useState, useRef, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import "./index.css";
import WhiteBoard from "../../components/Whiteboard";
import Chat from "../../components/ChatBar";
import { toast } from "react-toastify";
import { useAuth, useUser } from "@clerk/clerk-react";

const RoomPage = ({
  setUser,
  socket,
  users,
  setUsers,
  myPeer,
  setPeers,
  connectToNewUser,
  addVideoStream,
  removeVideoStream,
}) => {
  const { roomId } = useParams();
  const [videoStreams, setVideoStreams] = useState([]);
  const activeCalls = useRef({});
  const canvasRef = useRef(null);
  const [tool, setTool] = useState("pencil");
  const [color, setColor] = useState("#000000");
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([]);
  const [showParticipants, setShowParticipants] = useState(false);
  const [openedChatTab, setOpenedChatTab] = useState(false);
  const [stream, setStream] = useState(null);
  const [openVideo, setOpenVideo] = useState(true);
  const [pencilSize, setPencilSize] = useState(2);

  // ✅ Shared chat state
  const [messages, setMessages] = useState([]);

  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const myUserId = user?.userId;

  // Redirect if not signed in
  if (!isSignedIn) return null;

  // ✅ Listen for chat messages once per room
  useEffect(() => {
    if (!socket || typeof socket.on !== "function") return;
    const handleChatMessage = (data) => {
      setMessages((prev) => [...prev, data]);
    };
    socket.on("chat-message", handleChatMessage);
    return () => {
      socket.off("chat-message", handleChatMessage);
    };
  }, [socket, roomId]);

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      setElements([]);
    }
  };

  const undo = () => {
    setHistory((prevHistory) => [...prevHistory, elements[elements.length - 1]]);
    setElements((prevElements) => prevElements.slice(0, -1));
  };

  const redo = () => {
    setElements((prev) => [...prev, history[history.length - 1]]);
    setHistory((prev) => prev.slice(0, -1));
  };

  const addVideoStreamReact = useCallback((userId, name, stream) => {
    setVideoStreams((prev) =>
      prev.some((v) => v.userId === userId) ? prev : [...prev, { userId, name, stream }]
    );
  }, []);

  const removeVideoStreamReact = useCallback((userId) => {
    setVideoStreams((prev) => prev.filter((v) => v.userId !== userId));
    if (activeCalls.current[userId]) {
      activeCalls.current[userId].close();
      delete activeCalls.current[userId];
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let localStream;
    if (!myPeer || !myUserId) return;
    if (myPeer.off) myPeer.off("call");

    const setupPeerListeners = (stream) => {
      myPeer.on("call", (call) => {
        if (activeCalls.current[call.peer]) {
          call.close();
          return;
        }
        call.answer(stream);
        activeCalls.current[call.peer] = call;
        call.on("stream", (userVideoStream) => addVideoStreamReact(call.peer, "Other User", userVideoStream));
        call.on("close", () => removeVideoStreamReact(call.peer));
        call.on("error", () => removeVideoStreamReact(call.peer));
      });
    };

    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (!mounted) return;
        localStream = stream;
        setStream(stream);
        addVideoStream(myUserId, user.name, stream);
        setupPeerListeners(stream);
      })
      .catch((error) => {
        console.error("Error accessing media devices:", error);
        toast.error("Could not access camera/microphone");
      });

    return () => {
      mounted = false;
      if (myPeer.off) myPeer.off("call");
      Object.values(activeCalls.current).forEach((call) => call.close());
      activeCalls.current = {};
      if (localStream) localStream.getTracks().forEach((track) => track.stop());
    };
  }, [myPeer, myUserId, addVideoStream, removeVideoStreamReact]);

  useEffect(() => {
    if (!socket || !user || !roomId) return;
    socket.emit("join-room", {
      name: user.name,
      userId: user.userId,
      roomId,
      host: !!user.host,
      presenter: !!user.presenter,
    });
    socket.emit("requestUsersList", { roomId });
  }, [socket, user, roomId]);

  useEffect(() => {
    if (!socket) return;
    const dedupeUsers = (users) => Array.from(new Map(users.map(u => [u.userId, u])).values());

    const handleRoomUsersUpdate = (data) => {
      if (data.users) setUsers(dedupeUsers(data.users));
    };
    const handleUsersListResponse = (data) => {
      if (data.users) setUsers(dedupeUsers(data.users));
    };
    const handleUserJoined = (data) => {
      if (data.users) setUsers(dedupeUsers(data.users));
    };

    socket.on("roomUsersUpdate", handleRoomUsersUpdate);
    socket.on("usersListResponse", handleUsersListResponse);
    socket.on("userJoinedMessageBroadcasted", handleUserJoined);

    const handlePresenterUpdated = (data) => {
      setUsers(dedupeUsers(data.users));
      // 👇 Update the local user object if this client is in the updated users list
      if (user && typeof setUser === 'function') {
        const updatedUser = data.users.find((u) => u.userId === user.userId);
        if (updatedUser) {
          setUser(updatedUser);
        }
      }
      const newPresenter = data.users.find((u) => u.presenter);
      if (newPresenter?.userId === user?.userId) {
        socket.emit("requestWhiteboardSync");
      }
    };

    const handleUserLeft = (data) => removeVideoStreamReact(data.userId);

    socket.on("presenterUpdated", handlePresenterUpdated);
    socket.on("userLeftMessageBroadcasted", handleUserLeft);
    socket.on("requestWhiteboardSync", () => {
      if (user?.presenter && canvasRef.current) {
        const canvasImage = canvasRef.current.toDataURL();
        socket.emit("whiteBoardDataResponse", { imgURL: canvasImage });
      }
    });

    const syncTimeout = setTimeout(() => {
      if (socket && user && roomId) {
        socket.emit("requestUsersList", { roomId });
      }
    }, 800);

    return () => {
      socket.off("roomUsersUpdate", handleRoomUsersUpdate);
      socket.off("usersListResponse", handleUsersListResponse);
      socket.off("userJoinedMessageBroadcasted", handleUserJoined);
      socket.off("presenterUpdated", handlePresenterUpdated);
      socket.off("userLeftMessageBroadcasted", handleUserLeft);
      socket.off("requestWhiteboardSync");
      clearTimeout(syncTimeout);
    };
  }, [socket, connectToNewUser, removeVideoStreamReact, user, roomId]);

  useEffect(() => {
    if (!socket) return;

    console.log("Socket connected?", socket.connected);

    socket.on("connect", () => {
      console.log("✅ Socket connected with ID:", socket.id);
    });

    socket.on("connect_error", (err) => {
      console.error("❌ Socket connection error:", err.message);
    });

    socket.on("disconnect", (reason) => {
      if (reason === "io client disconnect") {
        // Only log as info, not a warning, since this is expected if the client intentionally disconnects
        console.info("ℹ️ Socket intentionally disconnected by client:", reason);
      } else {
        console.warn("⚠️ Socket disconnected:", reason);
      }
    });

    return () => {
      socket.off("connect");
      socket.off("connect_error");
      socket.off("disconnect");
    };
  }, [socket]);

  return (
    <div className="room-container">
      <button
        className="btn btn-secondary"
        style={{ position: 'fixed', top: 20, left: 20, zIndex: 500 }}
        onClick={() => setOpenedChatTab(true)}
      >
        Chat
      </button>
      <button
        className="btn btn-primary"
        style={{ position: 'fixed', top: 20, left: 120, zIndex: 500 }}
        onClick={() => setShowParticipants((prev) => !prev)}
      >
        {showParticipants ? 'Hide Participants' : 'Show Participants'}
      </button>

      <div className={`participants-panel${showParticipants ? ' open' : ''}`} style={{ top: 70, left: 120 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontWeight: 600, fontSize: 18 }}>Participants</span>
          <button className="btn btn-sm btn-outline-dark" onClick={() => setShowParticipants(false)}>&times;</button>
        </div>
        {users && users.length > 0 ? (
          users.map((usr) => (
            <div
              key={usr.userId || usr.socketId}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 0",
                borderBottom: "1px solid #f0f0f0",
                minHeight: 36,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontWeight: 500 }}>{usr.name}</span>
                {usr.host && <span className="badge bg-dark">Host</span>}
                {usr.presenter && <span className="badge bg-primary">Presenter</span>}
                {user?.userId === usr.userId && <span className="badge bg-success">You</span>}
              </span>
              {user?.host && !usr.presenter && user.userId !== usr.userId && (
                <button
                  className="btn btn-sm btn-warning"
                  onClick={() => socket.emit("makePresenter", { userId: usr.userId })}
                >
                  Make Presenter
                </button>
              )}
            </div>
          ))
        ) : (
          <div>No participants</div>
        )}
      </div>

      {openedChatTab && (
        <div className="chat-modal" style={{ bottom: 24, left: 20, zIndex: 350 }}>
          <Chat
            setOpenedChatTab={setOpenedChatTab}
            socket={socket}
            userName={user?.name || ""}
            roomId={roomId}
            messages={messages}
            setMessages={setMessages}
          />
        </div>
      )}

      <div className="main-content">
        <WhiteBoard
          canvasRef={canvasRef}
          elements={elements}
          setElements={setElements}
          color={color}
          tool={tool}
          user={user}
          socket={socket}
          pencilSize={pencilSize}
        />

        <div className="whiteboard-controls" style={{ opacity: user?.presenter ? 1 : 0.5, pointerEvents: user?.presenter ? 'auto' : 'none' }}>
          <div className="tool-selector">
            {["pencil", "line", "rect"].map((item) => (
              <label key={item}>
                <input
                  type="radio"
                  name="tool"
                  value={item}
                  checked={tool === item}
                  onChange={(e) => setTool(e.target.value)}
                  disabled={!user?.presenter}
                />
                {item}
              </label>
            ))}
          </div>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} disabled={!user?.presenter} />
          <label style={{ marginLeft: 12, marginRight: 4 }}>
            🖊️ Size
              <input
                type="range"
                min={1}
                max={16}
                value={pencilSize}
                onChange={e => setPencilSize(Number(e.target.value))}
                style={{ verticalAlign: 'middle', marginLeft: 8 }}
              />
              <span style={{ marginLeft: 6, fontWeight: 500 }}>{pencilSize}px</span>
            </label>
            <button className="btn btn-sm btn-primary" onClick={undo} disabled={!elements.length || !user?.presenter}>Undo</button>
            <button className="btn btn-sm btn-secondary" onClick={redo} disabled={!history.length || !user?.presenter}>Redo</button>
            <button className="btn btn-sm btn-danger" onClick={handleClearCanvas} disabled={!user?.presenter}>Clear</button>
          </div>
      </div>

      <div
        className={`video-sidebar${openVideo ? '' : ' hidden'}`}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          height: '100vh',
          zIndex: 150
        }}
      >
        <div className="video-header">
          <span>Video</span>
          <button
            className="btn btn-sm btn-danger"
            onClick={() => setOpenVideo(false)}
            title="Close Video Sidebar"
          >
            ×
          </button>
        </div>
        <div className="video-grid">
          {videoStreams.length === 0 && <div style={{color:'#fff'}}>No video streams</div>}
          {videoStreams.map((v) => (
            <div className="video-container" key={v.userId}>
              <video
                autoPlay
                playsInline
                muted={v.userId === myUserId}
                ref={el => {
                  if (el && v.stream && el.srcObject !== v.stream) {
                    el.srcObject = v.stream;
                  }
                }}
              />
              <div className="video-name">{v.name || v.userId}</div>
            </div>
          ))}
        </div>
      </div>

      {!openVideo && (
        <button
          className="btn btn-info"
          style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 200 }}
          onClick={() => setOpenVideo(true)}
        >
          Show Video
        </button>
      )}
    </div>
  );
};

export default RoomPage;
