const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware for JSON parsing
app.use(express.json());

// Enable CORS for extension requests
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

// Serve static files from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Serve audio files from audio folder
app.use('/audio', express.static(path.join(__dirname, 'audio')));

// ========== USER DATABASE ==========
// In-memory storage (replace with real DB in production)
const DATA_FILE = path.join(__dirname, 'users.json');

// Load users from file or initialize empty
let users = {};
try {
    if (fs.existsSync(DATA_FILE)) {
        users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
} catch (e) {
    console.log('Starting with empty user database');
}

function saveUsers() {
    fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
}

function getUser(userId) {
    if (!users[userId]) {
        users[userId] = { 
            gems: 100, 
            ownedPlots: [],      // Plots user has won
            blockedPlots: [],    // Plots user has lost (permanently blocked)
            battles: 0, 
            wins: 0 
        };
        saveUsers();
    }
    // Migration: add blockedPlots if not exists
    if (!users[userId].blockedPlots) {
        users[userId].blockedPlots = [];
    }
    return users[userId];
}

// ========== REST API ENDPOINTS ==========

// Get user data
app.get('/api/user/:userId', (req, res) => {
    const user = getUser(req.params.userId);
    res.json(user);
});

// Create/register user
app.post('/api/user/:userId', (req, res) => {
    const userId = req.params.userId;
    if (!users[userId]) {
        users[userId] = { 
            gems: req.body.gems || 100, 
            ownedPlots: [], 
            battles: 0, 
            wins: 0 
        };
        saveUsers();
    }
    res.json(users[userId]);
});

// Get user gems
app.get('/api/gems/:userId', (req, res) => {
    const user = getUser(req.params.userId);
    res.json({ gems: user.gems });
});

// Set user gems
app.post('/api/gems/:userId', (req, res) => {
    const user = getUser(req.params.userId);
    user.gems = req.body.gems;
    saveUsers();
    res.json({ success: true, gems: user.gems });
});

// Add gems (for wins)
app.post('/api/gems/:userId/add', (req, res) => {
    const user = getUser(req.params.userId);
    const amount = req.body.amount || 0;
    user.gems += amount;
    saveUsers();
    res.json({ success: true, gems: user.gems });
});

// Claim a plot (after winning)
app.post('/api/plot/:userId/claim', (req, res) => {
    const user = getUser(req.params.userId);
    const plotId = req.body.plotId;
    if (plotId && !user.ownedPlots.includes(plotId)) {
        user.ownedPlots.push(plotId);
        saveUsers();
    }
    res.json({ success: true, ownedPlots: user.ownedPlots });
});

// ========== NEGOTIATION SYSTEM ==========

// Store active negotiations (in-memory, will reset on server restart)
const negotiations = new Map();

// Get negotiations for a user
app.get('/api/negotiations/:userId', (req, res) => {
    const userId = req.params.userId;
    const userNegotiations = [];
    
    negotiations.forEach((neg, negId) => {
        if (neg.requesterId === userId || neg.winnerId === userId) {
            userNegotiations.push({ id: negId, ...neg });
        }
    });
    
    res.json({ negotiations: userNegotiations });
});

// Create a new negotiation request
app.post('/api/negotiate', (req, res) => {
    const { requesterId, winnerId, plotIndex, searchQuery, message } = req.body;
    
    const negId = `neg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    
    negotiations.set(negId, {
        requesterId,
        winnerId,
        plotIndex,
        searchQuery,
        messages: [{
            from: requesterId,
            text: message || 'Hi! Can I have my plot back?',
            timestamp: Date.now()
        }],
        status: 'pending', // pending, accepted, rejected
        createdAt: Date.now()
    });
    
    console.log(`🤝 New negotiation ${negId}: ${requesterId} asking ${winnerId} for "${searchQuery}"`);
    
    res.json({ success: true, negotiationId: negId });
});

// Add message to negotiation
app.post('/api/negotiate/:negId/message', (req, res) => {
    const { negId } = req.params;
    const { userId, message } = req.body;
    
    const neg = negotiations.get(negId);
    if (!neg) {
        return res.json({ success: false, error: 'Negotiation not found' });
    }
    
    if (userId !== neg.requesterId && userId !== neg.winnerId) {
        return res.json({ success: false, error: 'Not authorized' });
    }
    
    neg.messages.push({
        from: userId,
        text: message,
        timestamp: Date.now()
    });
    
    res.json({ success: true, messages: neg.messages });
});

// Accept negotiation (winner releases plot to loser)
app.post('/api/negotiate/:negId/accept', (req, res) => {
    const { negId } = req.params;
    const { userId } = req.body;
    
    const neg = negotiations.get(negId);
    if (!neg) {
        return res.json({ success: false, error: 'Negotiation not found' });
    }
    
    if (userId !== neg.winnerId) {
        return res.json({ success: false, error: 'Only the winner can accept' });
    }
    
    // Remove plot from requester's blocked list
    const requester = getUser(neg.requesterId);
    const plotIndex = neg.plotIndex;
    
    if (plotIndex >= 0 && plotIndex < requester.blockedPlots.length) {
        const reclaimedPlot = requester.blockedPlots.splice(plotIndex, 1)[0];
        saveUsers();
        
        neg.status = 'accepted';
        neg.messages.push({
            from: 'system',
            text: '✅ Negotiation accepted! Plot has been returned.',
            timestamp: Date.now()
        });
        
        console.log(`✅ Negotiation ${negId} accepted: ${neg.requesterId} got plot back from ${neg.winnerId}`);
        
        res.json({ success: true, status: 'accepted', reclaimedPlot });
    } else {
        res.json({ success: false, error: 'Invalid plot index' });
    }
});

// Reject negotiation
app.post('/api/negotiate/:negId/reject', (req, res) => {
    const { negId } = req.params;
    const { userId } = req.body;
    
    const neg = negotiations.get(negId);
    if (!neg) {
        return res.json({ success: false, error: 'Negotiation not found' });
    }
    
    if (userId !== neg.winnerId) {
        return res.json({ success: false, error: 'Only the winner can reject' });
    }
    
    neg.status = 'rejected';
    neg.messages.push({
        from: 'system',
        text: '❌ Negotiation rejected.',
        timestamp: Date.now()
    });
    
    console.log(`❌ Negotiation ${negId} rejected by ${neg.winnerId}`);
    
    res.json({ success: true, status: 'rejected' });
});

// Serve negotiation chat page
app.get('/negotiate', (req, res) => {
    const { oderId, winnerId, plotIndex, searchQuery, viewAs, negId } = req.query;
    const isWinnerView = viewAs === winnerId;
    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isWinnerView ? 'Negotiation Request' : 'Negotiate - Get Your Plot Back'}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #1e3a5f 0%, #1e1b4b 50%, #4c1d95 100%);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            padding: 20px;
            color: white;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            width: 100%;
        }
        h1 {
            text-align: center;
            margin-bottom: 10px;
            font-size: 28px;
        }
        .plot-info {
            background: rgba(255,255,255,0.1);
            border-radius: 12px;
            padding: 15px;
            margin: 20px 0;
            text-align: center;
        }
        .plot-info .label { color: #94a3b8; font-size: 12px; }
        .plot-info .value { font-size: 20px; font-weight: 600; margin-top: 5px; }
        .chat-box {
            background: rgba(0,0,0,0.3);
            border-radius: 12px;
            height: 300px;
            overflow-y: auto;
            padding: 15px;
            margin-bottom: 15px;
        }
        .message {
            margin-bottom: 12px;
            padding: 10px 15px;
            border-radius: 12px;
            max-width: 80%;
        }
        .message.mine {
            background: linear-gradient(135deg, #22c55e, #16a34a);
            margin-left: auto;
        }
        .message.theirs {
            background: rgba(255,255,255,0.2);
        }
        .message.system {
            background: rgba(251, 191, 36, 0.3);
            text-align: center;
            max-width: 100%;
            font-style: italic;
        }
        .message .sender {
            font-size: 10px;
            opacity: 0.7;
            margin-bottom: 4px;
        }
        .message .text {
            font-size: 14px;
        }
        .input-row {
            display: flex;
            gap: 10px;
        }
        input[type="text"] {
            flex: 1;
            padding: 15px;
            border: none;
            border-radius: 12px;
            font-size: 16px;
            background: rgba(255,255,255,0.9);
        }
        button {
            padding: 15px 25px;
            border: none;
            border-radius: 12px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: transform 0.1s, opacity 0.1s;
        }
        button:hover { opacity: 0.9; }
        button:active { transform: scale(0.98); }
        .send-btn { background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: white; }
        .status-pending { color: #fbbf24; }
        .status-accepted { color: #22c55e; }
        .status-rejected { color: #ef4444; }
        .winner-actions {
            display: flex;
            gap: 10px;
            margin-top: 15px;
        }
        .accept-btn { background: linear-gradient(135deg, #22c55e, #16a34a); color: white; flex: 1; }
        .reject-btn { background: linear-gradient(135deg, #ef4444, #dc2626); color: white; flex: 1; }
        .info-text {
            text-align: center;
            color: #94a3b8;
            font-size: 12px;
            margin-top: 10px;
        }
        .waiting {
            text-align: center;
            padding: 40px;
        }
        .waiting h2 { margin-bottom: 15px; }
        #initial-form { margin-top: 20px; }
        #initial-form textarea {
            width: 100%;
            padding: 15px;
            border: none;
            border-radius: 12px;
            font-size: 16px;
            min-height: 100px;
            resize: vertical;
            margin-bottom: 15px;
        }
        .start-btn {
            width: 100%;
            background: linear-gradient(135deg, #f59e0b, #d97706);
            color: white;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🤝 Negotiate</h1>
        <div class="plot-info">
            <div class="label">You want to reclaim:</div>
            <div class="value">🔍 "${decodeURIComponent(searchQuery || 'Unknown')}"</div>
        </div>
        
        <div id="initial-form">
            <p style="text-align: center; margin-bottom: 15px;">Send a message to the winner to negotiate getting your plot back:</p>
            <textarea id="initial-message" placeholder="Hi! Can I please have my search results back? I really need access to this..."></textarea>
            <button class="start-btn" onclick="startNegotiation()">🚀 Start Negotiation</button>
        </div>
        
        <div id="chat-section" style="display: none;">
            <div class="chat-box" id="chat-box"></div>
            <div class="input-row">
                <input type="text" id="message-input" placeholder="Type your message...">
                <button class="send-btn" onclick="sendMessage()">Send</button>
            </div>
            <div id="winner-actions" class="winner-actions" style="display: none;">
                <button class="accept-btn" onclick="acceptNegotiation()">✅ Accept & Return Plot</button>
                <button class="reject-btn" onclick="rejectNegotiation()">❌ Reject</button>
            </div>
            <p class="info-text">Status: <span id="status" class="status-pending">Pending</span></p>
        </div>
    </div>
    
    <script>
        const requesterId = "${oderId}";
        const winnerId = "${winnerId}";
        const plotIndex = ${plotIndex || 0};
        const searchQuery = "${(searchQuery || '').replace(/"/g, '\\"')}";
        let negotiationId = ${negId ? `"${negId}"` : 'null'};
        let isWinner = ${isWinnerView};
        
        // If winner is viewing, show chat section and load existing negotiation
        if (isWinner && negotiationId) {
            document.getElementById('initial-form').style.display = 'none';
            document.getElementById('chat-section').style.display = 'block';
            document.querySelector('h1').textContent = '📨 Negotiation Request';
            document.querySelector('.plot-info .label').textContent = 'Someone wants access to:';
            loadExistingNegotiation();
        }
        
        async function loadExistingNegotiation() {
            try {
                const response = await fetch('/api/negotiations/' + winnerId);
                const data = await response.json();
                const neg = data.negotiations.find(n => n.id === negotiationId);
                if (neg) {
                    const chatBox = document.getElementById('chat-box');
                    chatBox.innerHTML = '';
                    neg.messages.forEach(msg => addMessage(msg));
                    
                    // Update status
                    const statusEl = document.getElementById('status');
                    if (neg.status === 'accepted') {
                        statusEl.textContent = 'Accepted ✅';
                        statusEl.className = 'status-accepted';
                    } else if (neg.status === 'rejected') {
                        statusEl.textContent = 'Rejected ❌';
                        statusEl.className = 'status-rejected';
                    } else {
                        document.getElementById('winner-actions').style.display = 'flex';
                    }
                    
                    // Start polling
                    pollMessages();
                }
            } catch (err) {
                console.error('Failed to load negotiation:', err);
            }
        }
        
        async function startNegotiation() {
            const message = document.getElementById('initial-message').value.trim();
            if (!message) {
                alert('Please enter a message');
                return;
            }
            
            try {
                const response = await fetch('/api/negotiate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        requesterId,
                        winnerId,
                        plotIndex,
                        searchQuery,
                        message
                    })
                });
                
                const data = await response.json();
                if (data.success) {
                    negotiationId = data.negotiationId;
                    document.getElementById('initial-form').style.display = 'none';
                    document.getElementById('chat-section').style.display = 'block';
                    addMessage({ from: requesterId, text: message, timestamp: Date.now() });
                    
                    // Start polling for new messages
                    pollMessages();
                }
            } catch (err) {
                alert('Error starting negotiation: ' + err.message);
            }
        }
        
        function addMessage(msg) {
            const chatBox = document.getElementById('chat-box');
            const div = document.createElement('div');
            
            let className = 'message';
            let senderText = '';
            
            if (msg.from === 'system') {
                className += ' system';
                senderText = 'System';
            } else if (msg.from === requesterId) {
                className += isWinner ? ' theirs' : ' mine';
                senderText = isWinner ? 'Them' : 'You';
            } else {
                className += isWinner ? ' mine' : ' theirs';
                senderText = isWinner ? 'You' : 'Winner';
            }
            
            div.className = className;
            div.innerHTML = '<div class="sender">' + senderText + '</div><div class="text">' + escapeHtml(msg.text) + '</div>';
            chatBox.appendChild(div);
            chatBox.scrollTop = chatBox.scrollHeight;
        }
        
        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }
        
        async function sendMessage() {
            const input = document.getElementById('message-input');
            const message = input.value.trim();
            if (!message || !negotiationId) return;
            
            const userId = isWinner ? winnerId : requesterId;
            
            try {
                const response = await fetch('/api/negotiate/' + negotiationId + '/message', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId, message })
                });
                
                const data = await response.json();
                if (data.success) {
                    input.value = '';
                    // Message will appear on next poll
                }
            } catch (err) {
                console.error('Error sending message:', err);
            }
        }
        
        async function acceptNegotiation() {
            if (!negotiationId) return;
            
            try {
                const response = await fetch('/api/negotiate/' + negotiationId + '/accept', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: winnerId })
                });
                
                const data = await response.json();
                if (data.success) {
                    document.getElementById('status').textContent = 'Accepted ✅';
                    document.getElementById('status').className = 'status-accepted';
                    document.getElementById('winner-actions').style.display = 'none';
                }
            } catch (err) {
                alert('Error: ' + err.message);
            }
        }
        
        async function rejectNegotiation() {
            if (!negotiationId) return;
            
            try {
                const response = await fetch('/api/negotiate/' + negotiationId + '/reject', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: winnerId })
                });
                
                const data = await response.json();
                if (data.success) {
                    document.getElementById('status').textContent = 'Rejected ❌';
                    document.getElementById('status').className = 'status-rejected';
                    document.getElementById('winner-actions').style.display = 'none';
                }
            } catch (err) {
                alert('Error: ' + err.message);
            }
        }
        
        // Poll for new messages
        let lastMessageCount = 0;
        async function pollMessages() {
            if (!negotiationId) return;
            
            try {
                const response = await fetch('/api/negotiations/' + requesterId);
                const data = await response.json();
                
                const neg = data.negotiations.find(n => n.id === negotiationId);
                if (neg) {
                    // Show new messages
                    if (neg.messages.length > lastMessageCount) {
                        const chatBox = document.getElementById('chat-box');
                        chatBox.innerHTML = '';
                        neg.messages.forEach(msg => addMessage(msg));
                        lastMessageCount = neg.messages.length;
                    }
                    
                    // Update status
                    const statusEl = document.getElementById('status');
                    if (neg.status === 'accepted') {
                        statusEl.textContent = 'Accepted ✅';
                        statusEl.className = 'status-accepted';
                    } else if (neg.status === 'rejected') {
                        statusEl.textContent = 'Rejected ❌';
                        statusEl.className = 'status-rejected';
                    }
                    
                    // Show winner actions if viewing as winner
                    if (isWinner && neg.status === 'pending') {
                        document.getElementById('winner-actions').style.display = 'flex';
                    }
                }
            } catch (err) {
                console.error('Poll error:', err);
            }
            
            // Poll every 3 seconds
            setTimeout(pollMessages, 3000);
        }
        
        // Enter key sends message
        document.getElementById('message-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
    </script>
</body>
</html>
    `);
});

// Battle result endpoint - called when game ends
app.post('/api/battle/result', (req, res) => {
    const { winnerId, loserId, plotId, winnerGems, loserGems } = req.body;
    
    const winner = getUser(winnerId);
    const loser = getUser(loserId);
    
    // Transfer gems
    winner.gems += winnerGems || 50;
    loser.gems = Math.max(0, loser.gems - (loserGems || 25));
    
    // Winner claims the plot
    if (plotId && !winner.ownedPlots.includes(plotId)) {
        winner.ownedPlots.push(plotId);
    }
    
    // Remove plot from loser if they had it
    if (plotId) {
        loser.ownedPlots = loser.ownedPlots.filter(p => p !== plotId);
    }
    
    // Update stats
    winner.battles++;
    winner.wins++;
    loser.battles++;
    
    saveUsers();
    
    res.json({ 
        success: true, 
        winner: { gems: winner.gems, ownedPlots: winner.ownedPlots },
        loser: { gems: loser.gems, ownedPlots: loser.ownedPlots }
    });
});

// ========== GAME ROOMS & MATCHMAKING ==========
const rooms = new Map();
const matchmakingQueue = []; // Queue of players waiting for a match

// Generate a simple 4-char room code
function generateRoomCode() {
    return Math.random().toString(36).substring(2, 6).toUpperCase();
}

// Try to match players in the queue
function tryMatchPlayers() {
    while (matchmakingQueue.length >= 2) {
        const player1 = matchmakingQueue.shift();
        const player2 = matchmakingQueue.shift();
        
        // Verify both sockets are still connected
        if (!player1.socket.connected) {
            if (player2.socket.connected) matchmakingQueue.unshift(player2);
            continue;
        }
        if (!player2.socket.connected) {
            matchmakingQueue.unshift(player1);
            continue;
        }
        
        // Create a room for them
        const roomCode = generateRoomCode();
        const room = {
            players: [
                { socketId: player1.socket.id, oderId: player1.userId },
                { socketId: player2.socket.id, oderId: player2.userId }
            ],
            playerUserIds: {
                [player1.socket.id]: player1.userId,
                [player2.socket.id]: player2.userId
            },
            playerSearchInfo: {
                [player1.socket.id]: { 
                    searchQuery: player1.searchQuery, 
                    plotId: player1.plotId,
                    resultTitle: player1.resultTitle || 'Search Result',
                    searchUrl: player1.searchUrl
                },
                [player2.socket.id]: { 
                    searchQuery: player2.searchQuery, 
                    plotId: player2.plotId,
                    resultTitle: player2.resultTitle || 'Search Result',
                    searchUrl: player2.searchUrl
                }
            },
            host: player1.socket.id,
            gameStarted: false,
            startTime: null,
            plotId: player1.plotId || player2.plotId,
            isBattleMode: player1.isBattleMode || player2.isBattleMode
        };
        
        rooms.set(roomCode, room);
        
        // Join both to the room
        player1.socket.join(roomCode);
        player2.socket.join(roomCode);
        player1.socket.roomCode = roomCode;
        player2.socket.roomCode = roomCode;
        
        // Notify both players they've been matched with search info
        io.to(roomCode).emit('match-found', {
            roomCode,
            isBattleMode: room.isBattleMode,
            players: [
                { 
                    id: player1.socket.id, 
                    searchQuery: player1.searchQuery,
                    resultTitle: player1.resultTitle || 'Search Result',
                    plotId: player1.plotId
                },
                { 
                    id: player2.socket.id, 
                    searchQuery: player2.searchQuery,
                    resultTitle: player2.resultTitle || 'Search Result',
                    plotId: player2.plotId
                }
            ]
        });
        
        // Auto-start the game after 5 seconds (more time for loading screen)
        setTimeout(() => {
            const r = rooms.get(roomCode);
            if (r && !r.gameStarted && r.players.length === 2) {
                r.gameStarted = true;
                r.startTime = Date.now() + 3000;
                io.to(roomCode).emit('game-start', {
                    startTime: r.startTime,
                    seed: Math.floor(Math.random() * 1000000)
                });
                console.log(`Game auto-started in room ${roomCode}`);
            }
        }, 2000);
        
        console.log(`🎮 Match found! ${player1.socket.id} vs ${player2.socket.id} in room ${roomCode}`);
    }
}

io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);
    
    // Store user info on socket
    socket.userId = null;
    socket.plotId = null;
    
    // Join matchmaking queue
    socket.on('find-match', (data = {}) => {
        socket.userId = data.userId || null;
        socket.plotId = data.plotId || null;
        socket.searchQuery = data.searchQuery || null;
        socket.searchUrl = data.searchUrl || null;
        socket.resultTitle = data.resultTitle || null;
        
        // Remove from queue if already in it
        const existingIndex = matchmakingQueue.findIndex(p => p.socket.id === socket.id);
        if (existingIndex !== -1) {
            matchmakingQueue.splice(existingIndex, 1);
        }
        
        // Add to queue with search info
        matchmakingQueue.push({
            socket,
            userId: data.userId,
            plotId: data.plotId,
            searchQuery: data.searchQuery || 'Unknown Search',
            resultTitle: data.resultTitle || 'Search Result',
            searchUrl: data.searchUrl || '',
            isBattleMode: data.mode === 'battle',
            joinedAt: Date.now()
        });
        
        socket.emit('queue-joined', { 
            position: matchmakingQueue.length,
            message: 'Searching for opponent...'
        });
        
        console.log(`Player ${socket.id} joined queue for "${data.searchQuery}" (position: ${matchmakingQueue.length})`);
        
        // Try to match immediately
        tryMatchPlayers();
    });
    
    // Leave matchmaking queue
    socket.on('cancel-queue', () => {
        const index = matchmakingQueue.findIndex(p => p.socket.id === socket.id);
        if (index !== -1) {
            matchmakingQueue.splice(index, 1);
            socket.emit('queue-left', { message: 'Left the queue' });
            console.log(`Player ${socket.id} left queue`);
        }
    });
    
    // Create a new room (with optional battle mode) - keep for private matches
    socket.on('create-room', (data = {}) => {
        const roomCode = generateRoomCode();
        socket.userId = data.userId || null;
        socket.plotId = data.plotId || null;
        
        rooms.set(roomCode, {
            players: [{ socketId: socket.id, oderId: socket.userId }],
            playerUserIds: { [socket.id]: socket.userId },
            host: socket.id,
            gameStarted: false,
            startTime: null,
            plotId: socket.plotId,
            isBattleMode: data.mode === 'battle'
        });
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.emit('room-created', { roomCode, isBattleMode: data.mode === 'battle' });
        console.log(`Room ${roomCode} created by ${socket.id} (user: ${socket.userId}, plot: ${socket.plotId})`);
    });
    
    // Join an existing room
    socket.on('join-room', (data) => {
        let roomCode, userId;
        
        // Handle both string and object input
        if (typeof data === 'string') {
            roomCode = data.toUpperCase();
        } else {
            roomCode = (data.roomCode || '').toUpperCase();
            userId = data.userId;
        }
        
        socket.userId = userId || null;
        const room = rooms.get(roomCode);
        
        if (!room) {
            socket.emit('error', { message: 'Room not found' });
            return;
        }
        
        if (room.players.length >= 2) {
            socket.emit('error', { message: 'Room is full' });
            return;
        }
        
        if (room.gameStarted) {
            socket.emit('error', { message: 'Game already in progress' });
            return;
        }
        
        room.players.push({ socketId: socket.id, oderId: socket.userId });
        room.playerUserIds[socket.id] = socket.userId;
        socket.join(roomCode);
        socket.roomCode = roomCode;
        
        socket.emit('room-joined', { roomCode, isBattleMode: room.isBattleMode, plotId: room.plotId });
        
        // Notify both players that room is ready
        io.to(roomCode).emit('room-ready', { 
            players: room.players.map(p => p.socketId || p),
            isBattleMode: room.isBattleMode,
            plotId: room.plotId
        });
        
        console.log(`Player ${socket.id} (user: ${socket.userId}) joined room ${roomCode}`);
    });
    
    // Start the game - sends synchronized timestamp to both clients
    socket.on('start-game', () => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        if (room.host !== socket.id) {
            socket.emit('error', { message: 'Only host can start the game' });
            return;
        }
        
        if (room.players.length < 2) {
            socket.emit('error', { message: 'Need 2 players to start' });
            return;
        }
        
        room.gameStarted = true;
        room.startTime = Date.now() + 3000; // Start in 3 seconds for countdown
        
        // Send synchronized start time to both players
        io.to(socket.roomCode).emit('game-start', { 
            startTime: room.startTime,
            seed: Math.floor(Math.random() * 1000000) // Random seed for note generation
        });
        
        console.log(`Game started in room ${socket.roomCode}`);
    });
    
    // Lightweight relay: Player hit a note (just relay type and score)
    socket.on('hit', (data) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        // Simply relay to opponent - no validation needed
        socket.to(roomCode).emit('opponent-hit', {
            type: data.type,
            score: data.score,
            combo: data.combo,
            noteId: data.noteId // Include note ID for precise sync
        });
    });
    
    // Lightweight relay: Player missed
    socket.on('miss', (data) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        socket.to(roomCode).emit('opponent-miss', {
            combo: data?.combo || 0
        });
    });
    
    // Game ended - determine winner and update gems (for battle mode)
    socket.on('game-end', async (data) => {
        const roomCode = socket.roomCode;
        if (!roomCode) return;
        
        const room = rooms.get(roomCode);
        if (!room || !room.isBattleMode) return;
        
        // Store this player's final score
        room.finalScores = room.finalScores || {};
        room.finalScores[socket.id] = data.score;
        
        // Wait for both players to report
        const playerSocketIds = room.players.map(p => p.socketId || p);
        if (Object.keys(room.finalScores).length === 2) {
            const [player1Id, player2Id] = playerSocketIds;
            const score1 = room.finalScores[player1Id];
            const score2 = room.finalScores[player2Id];
            
            const winnerId = score1 > score2 ? player1Id : player2Id;
            const loserId = score1 > score2 ? player2Id : player1Id;
            
            const winnerUserId = room.playerUserIds[winnerId];
            const loserUserId = room.playerUserIds[loserId];
            
            // Get search info for both players
            const winnerSearchInfo = room.playerSearchInfo?.[winnerId] || {};
            const loserSearchInfo = room.playerSearchInfo?.[loserId] || {};
            
            // Update gems in database
            if (winnerUserId && loserUserId) {
                const winner = getUser(winnerUserId);
                const loser = getUser(loserUserId);
                
                const gemsWon = 50;
                const gemsLost = 25;
                
                winner.gems += gemsWon;
                loser.gems = Math.max(0, loser.gems - gemsLost);
                winner.battles++;
                winner.wins++;
                loser.battles++;
                
                // Winner claims their plot (clears all gifts on their search)
                const winnerPlotId = winnerSearchInfo.plotId;
                const winnerPlotObj = {
                    id: winnerPlotId,
                    title: winnerSearchInfo.resultTitle || 'Search Result',
                    searchQuery: winnerSearchInfo.searchQuery || ''
                };
                // Check if plot not already owned (by ID)
                const alreadyOwned = winner.ownedPlots.some(p => 
                    (typeof p === 'string' ? p : p.id) === winnerPlotId
                );
                if (winnerPlotId && !alreadyOwned) {
                    winner.ownedPlots.push(winnerPlotObj);
                }
                
                // Loser gets their plot blocked (permanent cross) - store winner info for negotiation
                const loserPlotId = loserSearchInfo.plotId;
                const loserPlotObj = {
                    id: loserPlotId,
                    title: loserSearchInfo.resultTitle || 'Search Result',
                    searchQuery: loserSearchInfo.searchQuery || '',
                    wonBy: winnerUserId,  // Store who won this plot from them
                    lostAt: Date.now()
                };
                // Check if plot not already blocked (by ID)
                const alreadyBlocked = loser.blockedPlots.some(p => 
                    (typeof p === 'string' ? p : p.id) === loserPlotId
                );
                if (loserPlotId && !alreadyBlocked) {
                    loser.blockedPlots.push(loserPlotObj);
                }
                // Remove from owned if they had it
                if (loserPlotId) {
                    loser.ownedPlots = loser.ownedPlots.filter(p => 
                        (typeof p === 'string' ? p : p.id) !== loserPlotId
                    );
                }
                
                saveUsers();
                
                // Notify winner - their search is now cleared!
                io.to(winnerId).emit('battle-result', {
                    result: 'win',
                    gemsChange: gemsWon,
                    totalGems: winner.gems,
                    plotId: winnerPlotId,
                    ownedPlots: winner.ownedPlots,
                    blockedPlots: winner.blockedPlots,
                    searchQuery: winnerSearchInfo.searchQuery
                });
                
                // Notify loser - their search is now blocked!
                io.to(loserId).emit('battle-result', {
                    result: 'lose',
                    gemsChange: -gemsLost,
                    totalGems: loser.gems,
                    plotId: loserPlotId,
                    ownedPlots: loser.ownedPlots,
                    blockedPlots: loser.blockedPlots,
                    searchQuery: loserSearchInfo.searchQuery
                });
                
                console.log(`Battle ended! Winner: ${winnerUserId} (+${gemsWon}), Loser: ${loserUserId} (-${gemsLost}), Plot: ${room.plotId}`);
            }
        }
    });
    
    // Disconnect handling
    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);
        
        // Remove from matchmaking queue
        const queueIndex = matchmakingQueue.findIndex(p => p.socket.id === socket.id);
        if (queueIndex !== -1) {
            matchmakingQueue.splice(queueIndex, 1);
            console.log(`Player ${socket.id} removed from queue on disconnect`);
        }
        
        const roomCode = socket.roomCode;
        if (roomCode) {
            const room = rooms.get(roomCode);
            if (room) {
                socket.to(roomCode).emit('opponent-disconnected');
                room.players = room.players.filter(p => (p.socketId || p) !== socket.id);
                if (room.players.length === 0) {
                    rooms.delete(roomCode);
                    console.log(`Room ${roomCode} deleted (empty)`);
                }
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
