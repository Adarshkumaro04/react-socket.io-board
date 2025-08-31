React + Socket.IO Whiteboard Sharing App

A real-time collaborative whiteboard application built with React, Node.js, Express, and Socket.IO.
This project allows multiple users to draw on a shared canvas and see updates instantly.

🚀 Features

✏️ Real-time collaborative whiteboard

🔗 Multi-user support via Socket.IO

⚡ Fast backend powered by Node.js + Express

🎨 Frontend built with React + Vite for modern development

📡 Bi-directional communication with WebSockets

🛠️ Easy to set up and run locally

📋 Prerequisites

Before running the project, make sure you have the following installed:

Node.js
 (>=14.x recommended)

Git

Yarn
 (install via npm i -g yarn if not available)

A code editor (e.g., VS Code
)

A modern browser

⚙️ Installation Guide

Clone the repository

git clone https://github.com/your-username/react-socket.io-white-board-sharing-app.git
cd react-socket.io-white-board-sharing-app


Install dependencies

Backend

cd backend
yarn


Frontend

cd frontend
yarn

▶️ Running the Project
1. Start the Backend Server
cd backend
yarn start


By default, it runs on: http://localhost:5000

2. Start the Frontend Development Server
cd frontend
yarn dev


By default, it runs on: http://localhost:5173

📂 Project Structure
react-socket.io-white-board-sharing-app/
│
├── backend/          # Express + Socket.IO server
│   ├── index.js
│   └── package.json
│
├── frontend/         # React + Vite frontend
│   ├── src/
│   └── package.json
│
└── README.md         # Project documentation

🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first to discuss what you would like to change.

📜 License

This project is licensed under the MIT License – feel free to use, modify, and distribute it.

✨ Happy Coding! 🚀