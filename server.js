const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(express.static(path.join(__dirname, 'public')));

const rooms = {
  'indo-russia': { name: '🇮🇩🇷🇺 Indo–Rusia', users: {} },
  'general':     { name: '🌐 Umum',           users: {} }
};

io.on('connection', (socket) => {
  let currentRoom = null;
  let username = null;

  socket.on('join', ({ room, name, flag }) => {
    currentRoom = room;
    username = name;
    socket.join(room);

    if (rooms[room]) {
      rooms[room].users[socket.id] = { name, flag };
    }

    // Kirim histori kosong (bisa diganti Redis untuk persistensi)
    socket.emit('joined', { room, userCount: Object.keys(rooms[room]?.users || {}).length });

    // Beritahu semua di room
    io.to(room).emit('user_joined', {
      name,
      flag,
      userCount: Object.keys(rooms[room]?.users || {}).length
    });
  });

  socket.on('message', ({ text, flag, lang }) => {
    if (!currentRoom) return;
    const msg = {
      id: Date.now(),
      name: username,
      flag,
      lang,
      text,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    };
    io.to(currentRoom).emit('message', msg);
  });

  socket.on('disconnect', () => {
    if (currentRoom && rooms[currentRoom]) {
      delete rooms[currentRoom].users[socket.id];
      io.to(currentRoom).emit('user_left', {
        name: username,
        userCount: Object.keys(rooms[currentRoom].users).length
      });
    }
  });
});

// Health check untuk Railway
app.get('/health', (_, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server jalan di port ${PORT}`));
