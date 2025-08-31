// utils/users.js

const users = [];

const addUser = ({
  name,
  userId,
  roomId,
  host = false,
  presenter = false,
  socketId
}) => {
  if (!userId || !roomId || !socketId) {
    console.warn("[addUser] Missing required fields:", { name, userId, roomId, socketId });
    return getUsersInRoom(roomId);
  }

  // Remove existing user with same userId in the room
  for (let i = users.length - 1; i >= 0; i--) {
    if (users[i].roomId === roomId && users[i].userId === userId) {
      users.splice(i, 1);
    }
  }

  // Enforce only one presenter per room if new user is presenter
  if (presenter) {
    for (let i = users.length - 1; i >= 0; i--) {
      if (users[i].roomId === roomId && users[i].presenter) {
        users[i].presenter = false;
      }
    }
  }

  const user = { name, userId, roomId, host, presenter, socketId };

  users.push(user);

  return getUsersInRoom(roomId);
};

const removeUser = (socketId) => {
  const index = users.findIndex((user) => user.socketId === socketId);
  if (index !== -1) {
    return users.splice(index, 1)[0];
  }
  return null;
};

const getUser = (socketId) => users.find((user) => user.socketId === socketId);

const getUsersInRoom = (roomId) => users.filter((user) => user.roomId === roomId);

const getUserByUserId = (roomId, userId) =>
  users.find((user) => user.roomId === roomId && user.userId === userId);

module.exports = {
  addUser,
  removeUser,
  getUser,
  getUsersInRoom,
  getUserByUserId,
};

