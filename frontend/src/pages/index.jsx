// Add at the top of your RoomPage component
return (
  <div className="room-page">
    <button
      onClick={() => setOpenVideo(!openVideo)}
      className="video-toggle-btn"
    >
      {openVideo ? "Close Video" : "Open Video"}
    </button>
    
    {/* Your existing whiteboard code */}
    <div className="whiteboard-container">
      {/* Canvas and other elements */}
    </div>
  </div>
);