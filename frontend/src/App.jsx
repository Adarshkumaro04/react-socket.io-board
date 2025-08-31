import { useAuth } from "@clerk/clerk-react";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Route, Routes } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import Peer from "peerjs"; // ✅ Added PeerJS import
import { io } from "socket.io-client";

import { SignedIn, SignedOut, SignIn, UserButton } from "@clerk/clerk-react";

import "./App.css";
import Forms from "./components/Forms";
import RoomPage from "./pages/RoomPage";

function useClerkSocket() {
  const { getToken } = useAuth();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      const s = io("http://localhost:YOUR_BACKEND_PORT", {
        auth: { token },
      });
      setSocket(s);
    })();
  }, [getToken]);

  return socket;
}

const App = () => {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [peers, setPeers] = useState({});
  const [myPeer, setMyPeer] = useState(null);
  const [videoStreams, setVideoStreams] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [videoPanelOpen, setVideoPanelOpen] = useState(true);

  const videoGrid = useRef(null);
  const socket = useClerkSocket();

  const uuid = useMemo(() => {
    return () =>
      crypto.randomUUID?.() ||
      Date.now().toString(36) + Math.random().toString(36).substring(2);
  }, []);

  const addVideoStream = useCallback((userId, name, stream) => {
    setVideoStreams((prev) => {
      if (prev[userId]) return prev;
      return {
        ...prev,
        [userId]: { stream, name },
      };
    });
  }, []);

  const removeVideoStream = useCallback((userId) => {
    setVideoStreams((prev) => {
      if (!prev[userId]) return prev;
      const streamToStop = prev[userId].stream;
      if (streamToStop) {
        streamToStop.getTracks().forEach((track) => track.stop());
      }
      const newStreams = { ...prev };
      delete newStreams[userId];
      return newStreams;
    });
  }, []);

  const connectToNewUser = useCallback(
    (userId, name, stream) => {
      if (!myPeer || !stream) {
        console.error("Peer or local stream not initialized");
        return;
      }
      try {
        const call = myPeer.call(userId, stream);
        call.on("stream", (userVideoStream) => {
          addVideoStream(userId, name, userVideoStream);
        });
        call.on("close", () => removeVideoStream(userId));
        call.on("error", (err) => {
          console.error("Peer call error:", err);
          removeVideoStream(userId);
        });
        setPeers((prev) => ({ ...prev, [userId]: call }));
      } catch (error) {
        console.error("Error connecting to new user:", error);
      }
    },
    [myPeer, addVideoStream, removeVideoStream]
  );

  useEffect(() => {
    if (!myPeer) return;

    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        setLocalStream(stream);
        addVideoStream(myPeer.id, user?.name || "Me", stream);

        myPeer.on("call", (call) => {
          call.answer(stream);
          call.on("stream", (remoteStream) => {
            addVideoStream(call.peer, call.peer, remoteStream);
          });
          call.on("close", () => removeVideoStream(call.peer));
          call.on("error", (err) => {
            console.error("Peer call error:", err);
            removeVideoStream(call.peer);
          });
          setPeers((prev) => ({ ...prev, [call.peer]: call }));
        });

        myPeer.on("error", (err) => {
          console.error("Peer error:", err);
          toast.error("Peer connection error: " + err.message);
        });
      })
      .catch((error) => {
        console.error("Error accessing media devices.", error);
        toast.error("Cannot access camera/microphone: " + error.message);
      });
  }, [myPeer, addVideoStream, removeVideoStream, user?.name]);

  useEffect(() => {
    const handleUserJoined = (data) => {
      if (data.success) {
        setUsers(data.users);
        const me = data.users.find((u) => user && u.userId === user.userId);
        if (me && user && user.presenter !== me.presenter) {
          setUser((prev) => ({ ...prev, presenter: me.presenter }));
        }
      }
    };

    const handleAllUsers = (data) => {
      setUsers(data);
    };

    const handlePresenterUpdated = (data) => {
      setUsers(data.users);
      const me = data.users.find((u) => user && u.userId === user.userId);
      if (me && user && user.presenter !== me.presenter) {
        setUser((prev) => ({ ...prev, presenter: me.presenter }));
      }
    };

    const handleUserLeft = (data) => {
      toast.info(`${data.name} left the room`);
      if (peers[data.userId]) peers[data.userId].close();
      removeVideoStream(data.userId);
      setPeers((prev) => {
        const newPeers = { ...prev };
        delete newPeers[data.userId];
        return newPeers;
      });
    };

    if (socket) {
      socket.on("userIsJoined", handleUserJoined);
      socket.on("allUsers", handleAllUsers);
      socket.on("presenterUpdated", handlePresenterUpdated);
      socket.on("userLeftMessageBroadcasted", handleUserLeft);
    }

    return () => {
      if (socket) {
        socket.off("userIsJoined", handleUserJoined);
        socket.off("allUsers", handleAllUsers);
        socket.off("presenterUpdated", handlePresenterUpdated);
        socket.off("userLeftMessageBroadcasted", handleUserLeft);
      }
    };
  }, [user, peers, removeVideoStream, socket]);

  useEffect(() => {
    return () => {
      Object.values(peers).forEach((peer) => {
        try {
          peer.close();
        } catch (e) {
          console.error("Error closing peer:", e);
        }
      });

      Object.keys(videoStreams).forEach(removeVideoStream);

      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [peers, videoStreams, removeVideoStream, localStream]);

  return (
    <div className="app-container">
      <ToastContainer position="top-right" autoClose={3000} />
      <SignedIn>
        <UserButton />
        <Routes>
          <Route
            path="/"
            element={
              <Forms
                uuid={uuid}
                setMyPeer={setMyPeer}
                socket={socket}
                setUser={setUser}
              />
            }
          />
          <Route
            path="/:roomId"
            element={
              <div className="room-layout">
                <div className="whiteboard-area">
                  <RoomPage
                    connectToNewUser={connectToNewUser}
                    user={user}
                    setUser={setUser}
                    myPeer={myPeer}
                    setPeers={setPeers}
                    socket={socket}
                    users={users}
                    setUsers={setUsers}
                  />
                </div>

                {videoPanelOpen && (
                  <aside className="video-sidebar">
                    <button
                      className="video-panel-close"
                      aria-label="Close Video Panel"
                      onClick={() => setVideoPanelOpen(false)}
                    >
                      &times;
                    </button>
                    <div className="video-grid-container" ref={videoGrid}>
                      {Object.entries(videoStreams).map(
                        ([userId, { stream, name }]) => (
                          <div
                            key={userId}
                            className="video-container"
                            id={`video-${userId}`}
                          >
                            <video
                              playsInline
                              muted={userId === user?.userId}
                              autoPlay
                              ref={(video) => {
                                if (video && video.srcObject !== stream) {
                                  video.srcObject = stream;
                                  video.play().catch(() => {});
                                }
                              }}
                              className="video-element"
                            />
                            <p className="video-name-tag">{name}</p>
                          </div>
                        )
                      )}
                    </div>
                  </aside>
                )}

                {!videoPanelOpen && (
                  <button
                    className="video-panel-open"
                    aria-label="Open Video Panel"
                    onClick={() => setVideoPanelOpen(true)}
                  >
                    📹 Show Video Panel
                  </button>
                )}
              </div>
            }
          />
        </Routes>
      </SignedIn>
      <SignedOut>
        <SignIn />
      </SignedOut>
    </div>
  );
};

export default App;
