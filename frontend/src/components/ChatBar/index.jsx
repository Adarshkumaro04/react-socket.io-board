import { useEffect, useState, useRef } from "react";

const Chat = ({ setOpenedChatTab, socket, userName, roomId, messages, setMessages }) => {
  const [message, setMessage] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!socket || typeof socket.emit !== "function") return;
    if (message.trim() !== "") {
      const sender = userName || "You";
      const text = message;

      setMessages((prev) => [
        ...prev,
        {
          sender: "You",
          text,
          timestamp: new Date().toISOString(),
        },
      ]);

      try {
        socket.emit("chat-message", {
          roomId,
          sender: userName || "Anonymous",
          text,
        });
      } catch (err) {
        console.error("Socket error (emit):", err);
      }
      setMessage("");
    }
  };

  return (
    <div
      className="chat-panel text-white bg-dark"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        height: "100%",
        width: "400px",
        zIndex: 500,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <button
        type="button"
        onClick={() => setOpenedChatTab(false)}
        className="btn btn-light w-100 mt-4"
      >
        Close
      </button>

      <div
        className="chat-messages mt-3 p-2"
        style={{
          flex: 1,
          overflowY: "auto",
          borderTop: "1px solid #444",
          borderBottom: "1px solid #444",
        }}
      >
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`my-2 py-2 px-2 ${msg.sender === "You" ? "text-end" : "text-start"}`}
            style={{
              background: msg.sender === "You" ? "#2d3748" : "#23272b",
              borderRadius: 6,
            }}
          >
            <span
              style={{
                fontWeight: 600,
                color: msg.sender === "You" ? "#4fd1c5" : "#f6e05e",
              }}
            >
              {msg.sender === "You" ? "You" : msg.sender}
            </span>
            <span
              style={{
                marginLeft: 8,
                fontSize: 12,
                color: "#bbb",
              }}
            >
              {msg.timestamp
                ? new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : ""}
            </span>
            <div style={{ color: "#fff", marginTop: 2 }}>{msg.text || ""}</div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="d-flex w-100 p-2 gap-2">
        <input
          type="text"
          placeholder="Enter message"
          className="form-control"
          style={{ flex: 1 }}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <button type="submit" className="btn btn-primary px-4">
          Send
        </button>
      </form>

      {/* Responsive override styles */}
      <style>
        {`
        @media (max-width: 768px) {
          .chat-panel {
            width: 100%;
            height: 50vh;
            bottom: 0;
            top: auto;
            left: 0;
            right: 0;
          }

          .chat-messages {
            max-height: 100%;
          }

          form {
            flex-direction: row;
            padding-bottom: 12px;
          }
        }
      `}
      </style>
    </div>
  );
};

export default Chat;
