const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');

// Import questions
const { questions } = require('./questions');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:5174", "http://localhost:5173", "http://127.0.0.1:5174", "*"],
        methods: ["GET", "POST"],
        credentials: true
    }
});

const PORT = process.env.PORT || 3001;

// State
const rooms = new Map();

// Utils
const generateRoomId = () => Math.random().toString(36).substring(2, 7).toUpperCase();

const sanitizeRoom = (room) => ({
    roomId: room.roomId,
    hostId: room.hostId,
    players: room.players,
    status: room.status,
    currentQuestionIndex: room.currentQuestionIndex,
    config: room.config
});

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create_room', ({ playerName, questionCount = 20 }) => {
        const roomId = generateRoomId();
        const room = {
            roomId,
            hostId: socket.id,
            players: [{ id: socket.id, name: playerName, score: 0 }],
            status: 'waiting',
            currentQuestionIndex: 0,
            config: { questionCount: parseInt(questionCount) || 20 },
            gameQuestions: [],
            startTime: null,
            questionTimer: null
        };
        rooms.set(roomId, room);
        socket.join(roomId);
        socket.emit('room_created', sanitizeRoom(room));
        console.log(`Room ${roomId} created by ${playerName} with ${room.config.questionCount} questions`);
    });

    socket.on('join_room', ({ roomId, playerName }) => {
        const room = rooms.get(roomId);
        if (!room) {
            socket.emit('error', 'Room not found');
            return;
        }
        if (room.status !== 'waiting') {
            socket.emit('error', 'Game already started');
            return;
        }
        if (room.players.length >= 10) {
            socket.emit('error', 'Room is full');
            return;
        }

        const newPlayer = { id: socket.id, name: playerName, score: 0 };
        room.players.push(newPlayer);
        socket.join(roomId);

        io.to(roomId).emit('player_joined', room.players);
        socket.emit('room_joined', sanitizeRoom(room));
        console.log(`${playerName} joined room ${roomId}`);
    });

    socket.on('start_game', ({ roomId }) => {
        const room = rooms.get(roomId);
        if (!room || room.hostId !== socket.id) return;

        startGame(room);
    });

    socket.on('restart_game', ({ roomId }) => {
        const room = rooms.get(roomId);
        if (!room || room.hostId !== socket.id) return;

        room.players.forEach(p => p.score = 0);
        startGame(room);
    });

    function startGame(room) {
        room.status = 'playing';
        room.currentQuestionIndex = 0;

        // Pick unique random questions locally for this room
        const shuffled = [...questions].sort(() => 0.5 - Math.random());
        room.gameQuestions = shuffled.slice(0, room.config.questionCount);

        io.to(room.roomId).emit('game_started');
        sendQuestion(room.roomId);
    }

    socket.on('submit_answer', ({ roomId, answer }) => {
        const room = rooms.get(roomId);
        if (!room || room.status !== 'playing') return;

        const currentQ = room.gameQuestions[room.currentQuestionIndex];
        if (!currentQ) return;

        // Prevent double answer
        if (!room.answeredPlayers) room.answeredPlayers = new Set();
        if (room.answeredPlayers.has(socket.id)) return;
        room.answeredPlayers.add(socket.id);

        const isCorrect = answer === currentQ.answer;
        const playerArrIndex = room.players.findIndex(p => p.id === socket.id);

        if (playerArrIndex !== -1 && isCorrect) {
            room.players[playerArrIndex].score += 10;
        }

        // Emit immediate feedback to the player
        socket.emit('answer_result', { valid: isCorrect, correctAnswer: currentQ.answer });

        // Check if all players answered
        if (room.answeredPlayers.size === room.players.length) {
            if (room.questionTimer) clearTimeout(room.questionTimer);
            room.currentQuestionIndex++;
            sendQuestion(roomId);
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        for (const [roomId, room] of rooms) {
            const pIndex = room.players.findIndex(p => p.id === socket.id);
            if (pIndex !== -1) {
                const wasHost = room.hostId === socket.id;
                room.players.splice(pIndex, 1);

                if (room.players.length === 0) {
                    rooms.delete(roomId);
                    if (room.questionTimer) clearTimeout(room.questionTimer);
                    return;
                }

                if (wasHost) {
                    room.hostId = room.players[0].id;
                    io.to(roomId).emit('player_joined', room.players); // send update first to reflect host?
                    // Ideally we send a specific event, but player_joined carries the whole array and frontend can deduce host by hostId (not in array, but in room object). 
                    // Wait, room object sent in room_joined has hostId. We should update room info.
                    // Let's repurpose player_joined or room_joined. 
                    // Simplest: Send 'room_updated' with full room data or just rely on 'player_joined' if client logic is robust.
                    // Client checks `room.hostId === socket.id`. We need to update the client's knowledge of the ROOM.
                    io.to(roomId).emit('room_updated', sanitizeRoom(room));
                } else {
                    io.to(roomId).emit('player_joined', room.players);
                }

                if (room.status === 'playing' && room.players.length === 1) {
                    endGame(roomId, "Last Man Standing! You are the winner!");
                }
            }
        }
    });

    function sendQuestion(roomId) {
        const room = rooms.get(roomId);
        if (!room) return;

        if (room.currentQuestionIndex >= room.gameQuestions.length) {
            endGame(roomId);
            return;
        }

        // Reset answered players
        room.answeredPlayers = new Set();

        const question = room.gameQuestions[room.currentQuestionIndex];
        const qPayload = {
            id: question.id,
            text: question.text,
            options: question.options,
            number: room.currentQuestionIndex + 1,
            total: room.gameQuestions.length,
            timeLimit: 10
        };

        io.to(roomId).emit('new_question', qPayload);

        if (room.questionTimer) clearTimeout(room.questionTimer);

        room.questionTimer = setTimeout(() => {
            room.currentQuestionIndex++;
            sendQuestion(roomId);
        }, 10000 + 2000);
    }

    function endGame(roomId, message = null) {
        const room = rooms.get(roomId);
        if (!room) return;
        room.status = 'finished';
        if (room.questionTimer) clearTimeout(room.questionTimer);

        const leaderboard = [...room.players].sort((a, b) => b.score - a.score);

        io.to(roomId).emit('game_over', { leaderboard, message });
    }
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
