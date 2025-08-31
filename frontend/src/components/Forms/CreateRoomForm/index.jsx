import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Peer from "peerjs";
import { toast } from "react-toastify";

const CreateRoomForm = ({ uuid, socket, setUser, setMyPeer, myPeer }) => {
  const [roomId, setRoomId] = useState(uuid());
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleCreateRoom = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    setLoading(true);

    // Use existing peer if available, else create new
    let peer = myPeer;
    if (!peer) {
      peer = new Peer(undefined, {
        host: "/",
        port: 5001,
        path: "/",
        secure: false,
      });
      setMyPeer(peer);
    }

    peer.on("open", (id) => {
      const roomData = {
        name,
        roomId,
        userId: id,
        host: true,
        presenter: true,
      };
      setUser(roomData);
      navigate(`/${roomId}`);
      socket.emit("userJoined", roomData);
      setLoading(false);
    });

    peer.on("error", (err) => {
      console.log("peer connection error", err);
      toast.error("Peer connection error. Retrying...");
      peer.reconnect();
      setLoading(false);
    });
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      toast.success("Room ID copied to clipboard!");
    } catch (err) {
      console.error("Copy failed", err);
      toast.error("Failed to copy room ID.");
    }
  };

  return (
    <form className="form col-md-12 mt-5" onSubmit={handleCreateRoom}>
      <div className="form-group">
        <input
          type="text"
          className="form-control my-2"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="form-group border">
        <div className="input-group d-flex align-items-center jusitfy-content-center">
          <input
            type="text"
            value={roomId}
            className="form-control my-2 border-0"
            disabled
            placeholder="Generate room code"
          />
          <div className="input-group-append">
            <button
              className="btn btn-primary btn-sm me-1"
              onClick={() => setRoomId(uuid())}
              type="button"
            >
              generate
            </button>
            <button
              className="btn btn-outline-danger btn-sm me-2"
              type="button"
              onClick={copyToClipboard}
            >
              copy
            </button>
          </div>
        </div>
      </div>
      <button
        type="submit"
        className="mt-4 btn-primary btn-block form-control"
        disabled={loading || !name.trim()}
      >
        {loading ? "Creating..." : "Generate Room"}
      </button>
    </form>
  );
};

export default CreateRoomForm;
