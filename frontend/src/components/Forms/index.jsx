import { useEffect, useState } from "react";
import Peer from "peerjs";

import CreateRoomForm from "./CreateRoomForm";
import JoinRoomForm from "./JoinRoomForm";

import "./index.css";

const Forms = ({ uuid, socket, setUser, setMyPeer }) => {
  const [myPeerInstance, setMyPeerInstance] = useState(null);

  useEffect(() => {
    const peer = new Peer(undefined, {
      host: "/", // use your PeerJS server if any
      port: 3001, // default PeerJS server port; change as needed
      path: "/peerjs", // default path or your custom one
    });

    peer.on("open", (id) => {
      setMyPeer(peer);           // Send to App.jsx
      setMyPeerInstance(peer);   // Keep local copy for forms
    });

    peer.on("error", (err) => {
      console.error("Peer error in Forms.jsx:", err);
    });

    return () => {
      peer.destroy();
    };
  }, [setMyPeer]);

  return (
    <div className="row h-100 pt-5">
      <div className="col-md-4 mt-5 form-box p-5 border border-primary rounded-2 mx-auto d-flex flex-column align-items-center">
        <h1 className="text-primary fw-bold">Create Room</h1>
        <CreateRoomForm
          uuid={uuid}
          myPeer={myPeerInstance}
          socket={socket}
          setUser={setUser}
        />
      </div>
      <div className="col-md-4 mt-5 form-box p-5 border border-primary rounded-2 mx-auto d-flex flex-column align-items-center">
        <h1 className="text-primary fw-bold">Join Room</h1>
        <JoinRoomForm
          uuid={uuid}
          myPeer={myPeerInstance}
          socket={socket}
          setUser={setUser}
        />
      </div>
    </div>
  );
};

export default Forms;
