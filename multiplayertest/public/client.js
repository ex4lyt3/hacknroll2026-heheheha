// Connect to the server
const socket = io();

// Game State
const GAME_WIDTH = 1400;
const HIT_X = 80;
const NOTE_SPEED = 7;
const HIT_WINDOW = 80;
const GAME_DURATION_MS = 60000; // 1 minute game
const HOLD_NOTE_DURATION = 1500; // Hold notes last 1.5 seconds
const MIN_NOTE_GAP = 200; // Minimum gap between notes in pixels

// Difficulty scaling - note interval decreases over time
const DIFFICULTY_SETTINGS = {
    startInterval: 1500,   // Start slow (1.5s between notes)
    endInterval: 600,      // End fast (0.6s between notes)
    doubleNoteStart: 15000, // Double notes start appearing at 15s
    tripleNoteStart: 40000, // Triple notes start appearing at 40s
    holdNoteStart: 10000    // Hold notes start appearing at 10s
};

// Dynamic note interval based on game progress
function getCurrentNoteInterval() {
    if (!gameState.gameStartTime) return DIFFICULTY_SETTINGS.startInterval;
    const elapsed = Date.now() - gameState.gameStartTime;
    const progress = Math.min(1, elapsed / GAME_DURATION_MS);
    // Interpolate from start to end interval
    return DIFFICULTY_SETTINGS.startInterval - 
           (DIFFICULTY_SETTINGS.startInterval - DIFFICULTY_SETTINGS.endInterval) * progress;
}

let gameState = {
    isPlaying: false,
    scoreLocal: 0,
    scoreRemote: 0,
    comboLocal: 0,
    comboRemote: 0,
    notesLocal: [],
    notesRemote: [],
    frame: 0,
    isHost: false,
    roomCode: null,
    gameStartTime: null, // Synchronized start time from server
    lastNoteIndex: -1,   // Track which note index we last spawned
    lastNoteSpawnTime: 0, // Track actual spawn time for dynamic intervals
    currentExpression: null, // Current detected expression for hold notes
    activeHoldNote: null, // Currently active hold note being held
    timerInterval: null,   // Timer update interval
    // Battle mode properties
    userId: null,
    plotId: null,
    isBattleMode: false
};

// Parse URL parameters for battle mode
const urlParams = new URLSearchParams(window.location.search);
const battleUserId = urlParams.get('userId');
const battlePlotId = urlParams.get('plotId');
const battleMode = urlParams.get('mode') === 'battle';
const battleSearchQuery = urlParams.get('searchQuery');
const battleResultTitle = urlParams.get('resultTitle');

if (battleUserId) {
    gameState.userId = battleUserId;
    gameState.plotId = battlePlotId;
    gameState.isBattleMode = battleMode;
    gameState.searchQuery = battleSearchQuery || 'Unknown Search';
    gameState.resultTitle = battleResultTitle || 'Search Result';
    console.log('🎮 Battle Mode:', { userId: battleUserId, plotId: battlePlotId, searchQuery: battleSearchQuery, resultTitle: battleResultTitle });
}

// DOM Elements
const els = {
    setup: document.getElementById('setup-screen'),
    game: document.getElementById('game-container'),
    
    // Menus
    menuMain: document.getElementById('menu-main'),
    menuWaiting: document.getElementById('menu-waiting'),
    menuJoined: document.getElementById('menu-joined'),
    
    // Buttons
    createBtn: document.getElementById('create-btn'),
    joinBtn: document.getElementById('join-btn'),
    startBtn: document.getElementById('start-btn'),
    roomInput: document.getElementById('room-input'),
    
    // Display
    roomCodeDisplay: document.getElementById('room-code-display'),
    joinedRoomCode: document.getElementById('joined-room-code'),
    inviteLink: document.getElementById('invite-link'),
    copyLinkBtn: document.getElementById('copy-link-btn'),
    copyStatus: document.getElementById('copy-status'),
    status: document.getElementById('status'),
    
    // Game
    localNotes: document.getElementById('notes-container-local'),
    remoteNotes: document.getElementById('notes-container-remote'),
    scoreLocal: document.getElementById('score-local'),
    scoreRemote: document.getElementById('score-remote'),
    comboLocal: document.getElementById('combo-local'),
    comboRemote: document.getElementById('combo-remote'),
    emoteVideoContainer: document.getElementById('emote-video-container'),
    emoteVideo: document.getElementById('emote-video'),
    localHit: document.getElementById('local-hit-effect'),
    remoteHit: document.getElementById('remote-hit-effect'),
    localPreview: document.getElementById('local-preview'),
    remotePreview: document.getElementById('remote-preview'),
    
    // Results screen
    resultsScreen: document.getElementById('results-screen'),
    resultsWinner: document.getElementById('results-winner'),
    resultsLocalScore: document.getElementById('results-local-score'),
    resultsRemoteScore: document.getElementById('results-remote-score'),
    playAgainBtn: document.getElementById('play-again-btn'),
    backToMenuBtn: document.getElementById('back-to-menu-btn'),
    
    // Timer
    timerDisplay: document.getElementById('game-timer')
};

// Animated emote video sources (3 emote types only)
const EMOTE_VIDEOS_SRC = {
    'laugh': 'emotes/king_laugh.mp4',
    'goblin': 'emotes/goblin_cry.mp4',
    'clash': 'emotes/barbarian.mp4'
};

// Audio sources for each emote type
const EMOTE_AUDIO_SRC = {
    'laugh': 'audio/king_laugh.mp3',
    'goblin': 'audio/crying-goblin.mp3',
    'clash': 'audio/barbarian.mp3'
};

// Pre-load audio elements for low latency playback
const emoteAudios = {
    'laugh': new Audio('audio/king_laugh.mp3'),
    'goblin': new Audio('audio/crying-goblin.mp3'),
    'clash': new Audio('audio/barbarian.mp3'),
    'opening': new Audio('audio/opening.mp3')
};

// Set volume for all audio
Object.values(emoteAudios).forEach(audio => {
    audio.volume = 0.5;
    audio.preload = 'auto';
});

// Play emote audio when note is hit
function playEmoteAudio(type) {
    const audio = emoteAudios[type];
    if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {}); // Handle autoplay restrictions
    }
}

// Play opening music when game starts
function playOpeningMusic() {
    const opening = emoteAudios['opening'];
    if (opening) {
        opening.currentTime = 0;
        opening.play().catch(() => {});
    }
}

// ========== Socket Events ==========

socket.on('connect', () => {
    console.log('✅ Connected to server');
    els.status.textContent = '✅ Connected to server';
});

socket.on('disconnect', () => {
    console.log('❌ Disconnected from server');
    els.status.textContent = '❌ Disconnected - Reconnecting...';
});

// ========== Matchmaking Queue Events ==========
socket.on('queue-joined', (data) => {
    console.log('🔍 Joined matchmaking queue, position:', data.position);
    els.menuMain.style.display = 'none';
    els.menuWaiting.style.display = 'block';
    els.roomCodeDisplay.textContent = '🔍';
    els.status.textContent = `🔍 ${data.message} (Position: ${data.position})`;
    
    // Hide invite link container for queue mode
    const inviteContainer = document.getElementById('invite-link-container');
    if (inviteContainer) inviteContainer.style.display = 'none';
    
    // Change start button to cancel button
    els.startBtn.textContent = '❌ Cancel Search';
    els.startBtn.disabled = false;
    els.startBtn.onclick = () => {
        socket.emit('cancel-queue');
        els.menuMain.style.display = 'block';
        els.menuWaiting.style.display = 'none';
        els.startBtn.textContent = '🎮 Start Game';
        els.startBtn.onclick = () => socket.emit('start-game');
    };
});

socket.on('queue-left', (data) => {
    console.log('👋 Left queue:', data.message);
    els.status.textContent = data.message;
});

socket.on('match-found', (data) => {
    console.log('🎮 Match found!', data);
    gameState.roomCode = data.roomCode;
    gameState.isBattleMode = data.isBattleMode;
    
    // Store match info
    gameState.matchPlayers = data.players;
    
    // Find which player is us and which is opponent
    const myPlayer = data.players.find(p => p.id === socket.id);
    const opponent = data.players.find(p => p.id !== socket.id);
    
    gameState.mySearchQuery = myPlayer?.searchQuery || 'Your Search';
    gameState.myResultTitle = myPlayer?.resultTitle || 'Search Result';
    gameState.opponentSearchQuery = opponent?.searchQuery || 'Opponent Search';
    gameState.opponentResultTitle = opponent?.resultTitle || 'Search Result';
    
    // Show the VS loading screen
    showVsScreen(myPlayer, opponent);
});

// Show VS loading screen before game starts
function showVsScreen(myPlayer, opponent) {
    els.menuWaiting.style.display = 'none';
    els.menuMain.style.display = 'none';
    
    // Create VS screen overlay
    let vsScreen = document.getElementById('vs-screen');
    if (!vsScreen) {
        vsScreen = document.createElement('div');
        vsScreen.id = 'vs-screen';
        vsScreen.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(135deg, #1e3a5f 0%, #1e1b4b 50%, #4c1d95 100%);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            color: white;
            font-family: 'Inter', sans-serif;
        `;
        document.body.appendChild(vsScreen);
    }
    
    vsScreen.innerHTML = `
        <div style="text-align: center; animation: fadeIn 0.5s ease;">
            <h1 style="font-size: 32px; color: #fbbf24; margin-bottom: 40px;">⚔️ BATTLE STARTING ⚔️</h1>
            
            <div style="display: flex; align-items: center; justify-content: center; gap: 40px;">
                <!-- Player 1 (You) -->
                <div style="text-align: center; max-width: 250px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">🎮</div>
                    <div style="color: #22c55e; font-weight: bold; font-size: 14px;">YOU</div>
                    <div style="background: rgba(34, 197, 94, 0.2); border: 2px solid #22c55e; border-radius: 12px; padding: 15px; margin-top: 10px;">
                        <div style="font-size: 12px; color: #94a3b8;">Fighting for:</div>
                        <div style="font-size: 16px; font-weight: bold; color: white; margin-top: 5px; word-wrap: break-word;">
                            "${myPlayer?.resultTitle || myPlayer?.searchQuery || 'Your Search Result'}"
                        </div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 5px;">
                            🔍 ${myPlayer?.searchQuery || ''}
                        </div>
                    </div>
                </div>
                
                <!-- VS -->
                <div style="font-size: 64px; font-weight: 900; color: #ef4444; text-shadow: 0 0 30px rgba(239, 68, 68, 0.5);">
                    VS
                </div>
                
                <!-- Player 2 (Opponent) -->
                <div style="text-align: center; max-width: 250px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">👤</div>
                    <div style="color: #ef4444; font-weight: bold; font-size: 14px;">OPPONENT</div>
                    <div style="background: rgba(239, 68, 68, 0.2); border: 2px solid #ef4444; border-radius: 12px; padding: 15px; margin-top: 10px;">
                        <div style="font-size: 12px; color: #94a3b8;">Fighting for:</div>
                        <div style="font-size: 16px; font-weight: bold; color: white; margin-top: 5px; word-wrap: break-word;">
                            "${opponent?.resultTitle || opponent?.searchQuery || 'Their Search Result'}"
                        </div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 5px;">
                            🔍 ${opponent?.searchQuery || ''}
                        </div>
                    </div>
                </div>
            </div>
            
            <div style="margin-top: 50px;">
                <div style="font-size: 24px; color: #fbbf24;">🏆 Winner takes their search! 💀 Loser gets blocked!</div>
                <div style="font-size: 18px; color: #94a3b8; margin-top: 15px;" id="vs-countdown">Get ready...</div>
            </div>
        </div>
        
        <style>
            @keyframes fadeIn {
                from { opacity: 0; transform: scale(0.9); }
                to { opacity: 1; transform: scale(1); }
            }
        </style>
    `;
    
    vsScreen.style.display = 'flex';
}

// Hide VS screen when game starts
function hideVsScreen() {
    const vsScreen = document.getElementById('vs-screen');
    if (vsScreen) {
        vsScreen.style.display = 'none';
    }
}

// ========== Room Events (for private matches) ==========
socket.on('room-created', (data) => {
    console.log('🏠 Room created:', data.roomCode);
    gameState.roomCode = data.roomCode;
    gameState.isHost = true;
    els.roomCodeDisplay.textContent = data.roomCode;
    
    // Generate invite link
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${data.roomCode}`;
    els.inviteLink.value = inviteUrl;
    
    els.menuMain.style.display = 'none';
    els.menuWaiting.style.display = 'block';
    els.status.textContent = '⏳ Waiting for opponent...';
});

socket.on('room-joined', (data) => {
    console.log('🚪 Joined room:', data.roomCode);
    gameState.roomCode = data.roomCode;
    gameState.isHost = false;
    els.joinedRoomCode.textContent = data.roomCode;
    els.menuMain.style.display = 'none';
    els.menuJoined.style.display = 'block';
    els.status.textContent = '⏳ Waiting for host to start...';
});

socket.on('room-ready', (data) => {
    console.log('✅ Room ready with players:', data.players);
    els.status.textContent = '✅ Opponent joined! Ready to start';
    if (gameState.isHost) {
        els.startBtn.disabled = false;
    }
});

socket.on('game-start', (data) => {
    console.log('🎮 Game starting with sync time:', data.startTime);
    gameState.seed = data.seed || 0;
    gameState.syncStartTime = data.startTime;
    gameState.gameStartTime = data.startTime; // Store for time-based note spawning
    
    // Update VS screen countdown
    const vsCountdown = document.getElementById('vs-countdown');
    if (vsCountdown) {
        let countdown = 3;
        vsCountdown.textContent = `Starting in ${countdown}...`;
        const countdownInterval = setInterval(() => {
            countdown--;
            if (countdown > 0) {
                vsCountdown.textContent = `Starting in ${countdown}...`;
            } else {
                vsCountdown.textContent = 'GO!';
                clearInterval(countdownInterval);
            }
        }, 1000);
    }
    
    // Wait until synchronized start time
    const delay = Math.max(0, data.startTime - Date.now());
    setTimeout(() => {
        hideVsScreen();
        startGame();
    }, delay);
});

// Lightweight: opponent hit - just update score and show effect
socket.on('opponent-hit', (data) => {
    gameState.scoreRemote = data.score;
    gameState.comboRemote = data.combo;
    handleRemoteHit(data.type, data.noteId);
    updateUI();
});

// Lightweight: opponent missed
socket.on('opponent-miss', (data) => {
    gameState.comboRemote = data.combo || 0;
    flashCombo('remote');
    updateUI();
});

socket.on('opponent-disconnected', () => {
    alert('Opponent disconnected!');
    location.reload();
});

socket.on('error', (data) => {
    alert('Error: ' + data.message);
    els.status.textContent = '❌ ' + data.message;
});

// ========== Button Handlers ==========

els.createBtn.addEventListener('click', () => {
    // Find match via queue system (primary method)
    socket.emit('find-match', {
        userId: gameState.userId,
        plotId: gameState.plotId,
        searchQuery: gameState.searchQuery || 'Casual Match',
        resultTitle: gameState.resultTitle || 'Search Result',
        searchUrl: window.location.href,
        mode: gameState.isBattleMode ? 'battle' : 'normal'
    });
});

els.joinBtn.addEventListener('click', () => {
    const code = els.roomInput.value.trim();
    if (!code || code.length !== 4) {
        alert('Please enter a 4-character room code');
        return;
    }
    socket.emit('join-room', { roomCode: code, userId: gameState.userId });
});

els.startBtn.addEventListener('click', () => {
    socket.emit('start-game');
});

// Copy invite link button
els.copyLinkBtn.addEventListener('click', () => {
    els.inviteLink.select();
    navigator.clipboard.writeText(els.inviteLink.value).then(() => {
        els.copyStatus.textContent = '✅ Link copied!';
        setTimeout(() => {
            els.copyStatus.textContent = '';
        }, 2000);
    }).catch(() => {
        // Fallback for older browsers
        document.execCommand('copy');
        els.copyStatus.textContent = '✅ Link copied!';
    });
});

// Auto-join from URL parameter OR start battle mode
(function checkUrlForRoom() {
    const urlParams = new URLSearchParams(window.location.search);
    const roomCode = urlParams.get('room');
    const battleMode = urlParams.get('mode') === 'battle';
    const userId = urlParams.get('userId');
    const plotId = urlParams.get('plotId');
    
    if (battleMode && userId) {
        // Battle mode: Show battle UI and auto-create room
        console.log('⚔️ Battle Mode activated:', { userId, plotId });
        
        const handleConnect = () => {
            // Update UI to show battle mode
            const titleEl = document.querySelector('#setup-screen h1');
            if (titleEl) {
                titleEl.innerHTML = '⚔️ <span>BATTLE</span> ⚔️';
            }
            
            // Add battle mode info
            const battleInfo = document.createElement('div');
            battleInfo.innerHTML = `
                <p style="color: #ff6b6b; font-weight: bold; margin-bottom: 10px;">
                    🎯 Fighting for search result plot!
                </p>
            `;
            const menuMain = document.getElementById('menu-main');
            if (menuMain && !menuMain.querySelector('.battle-info')) {
                battleInfo.className = 'battle-info';
                menuMain.insertBefore(battleInfo, menuMain.querySelector('button'));
            }
        };
        
        socket.on('connect', handleConnect);
        if (socket.connected) handleConnect();
        
    } else if (roomCode && roomCode.length === 4) {
        console.log('🔗 Joining room from URL:', roomCode);
        
        // Store room code before any URL cleanup
        const roomToJoin = roomCode.toUpperCase();
        
        // Clean up URL first (before socket connects)
        window.history.replaceState({}, document.title, window.location.pathname);
        
        // Function to join the room
        const joinRoom = () => {
            els.status.textContent = '🔗 Joining room from invite link...';
            socket.emit('join-room', { roomCode: roomToJoin, userId });
        };
        
        // Wait for socket connection, then auto-join
        if (socket.connected) {
            joinRoom();
        } else {
            socket.once('connect', joinRoom);
        }
    }
})();

// ========== Game Logic ==========

// Song pattern: 
// 1=laugh, 2=goblin, 3=clash (normal notes)
// 'H1' = hold note (only for laugh)
// [1,2] = double notes (two at once)
const SONG_PATTERN = [
    1, 0, 2, 0, 3, 'H1', 0, 0,       // Intro with hold
    [1,2], 0, 3, 0, 1, 2, 3, 0,      // Double note
    0, 3, 1, 0, [2,3], 0, 'H1', 0,   // More variety with hold
    1, 2, 3, 0, [1,3], 0, 1, 0,      // Double combos
    'H1', 0, 0, 2, 3, [1,2], 0, 0,   // Hold + double
    1, 0, 2, 0, 3, 0, [1,2,3], 0     // Triple finale!
]; 
let songIndex = 0;

// Emote video sources (MP4s if available, otherwise null)
const EMOTE_VIDEOS = {
    'laugh': 'emotes/emote_king_laughing.mp4',
    'goblin': null, // Use image
    'clash': null   // Use image
};

// Play emote video when note is hit
function playEmoteVideo(type) {
    const videoSrc = EMOTE_VIDEOS[type];
    if (!videoSrc || !els.emoteVideo) return;
    
    els.emoteVideo.src = videoSrc;
    els.emoteVideoContainer.classList.add('playing');
    els.emoteVideo.currentTime = 0;
    els.emoteVideo.play();
    
    // Hide when video ends
    els.emoteVideo.onended = () => {
        els.emoteVideoContainer.classList.remove('playing');
    };
    
    // Fallback: hide after 2 seconds if video doesn't end properly
    setTimeout(() => {
        els.emoteVideoContainer.classList.remove('playing');
    }, 2000);
}

function startGame() {
    els.setup.style.display = 'none';
    els.game.style.display = 'block';
    
    // Play opening music
    playOpeningMusic();
    
    gameState.isPlaying = true;
    gameState.notesLocal = [];
    gameState.notesRemote = [];
    gameState.scoreLocal = 0;
    gameState.scoreRemote = 0;
    gameState.comboLocal = 0;
    gameState.comboRemote = 0;
    gameState.frame = 0;
    gameState.lastNoteIndex = -1; // Reset note index tracking
    gameState.lastNoteSpawnTime = 0; // Reset spawn time tracking
    gameState.gameStartTime = Date.now(); // Set to actual start time (both clients start at synchronized moment)
    songIndex = 0;
    
    els.localNotes.innerHTML = '';
    els.remoteNotes.innerHTML = '';
    
    // Start timer display
    updateTimerDisplay();
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.timerInterval = setInterval(updateTimerDisplay, 100);
    
    updateUI();
    gameLoop();
}

// Update timer display and check for game end
function updateTimerDisplay() {
    if (!gameState.gameStartTime || !gameState.isPlaying) return;
    
    const elapsed = Date.now() - gameState.gameStartTime;
    const remaining = Math.max(0, GAME_DURATION_MS - elapsed);
    const seconds = Math.ceil(remaining / 1000);
    
    if (els.timerDisplay) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        els.timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
        
        // Add urgency styling when low on time
        if (seconds <= 10) {
            els.timerDisplay.classList.add('urgent');
        } else {
            els.timerDisplay.classList.remove('urgent');
        }
    }
    
    // End game when timer runs out
    if (remaining <= 0) {
        endGame();
    }
}

// End the game and show results
function endGame() {
    gameState.isPlaying = false;
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
    
    // Clear remaining notes
    gameState.notesLocal = [];
    gameState.notesRemote = [];
    els.localNotes.innerHTML = '';
    els.remoteNotes.innerHTML = '';
    
    // Notify server and show results
    socket.emit('game-end', { score: gameState.scoreLocal });
    showResults();
}

// Generate note based on current difficulty
function generateNoteForDifficulty() {
    const elapsed = Date.now() - gameState.gameStartTime;
    
    // Base note types
    const noteTypes = [1, 2, 3]; // laugh, goblin, clash
    
    // Random chance for different note types based on difficulty
    const random = Math.random();
    
    // Hold notes (only type 1 - laugh)
    if (elapsed >= DIFFICULTY_SETTINGS.holdNoteStart && random < 0.12) {
        return 'H1';
    }
    
    // Triple notes
    if (elapsed >= DIFFICULTY_SETTINGS.tripleNoteStart && random < 0.08) {
        return [1, 2, 3];
    }
    
    // Double notes
    if (elapsed >= DIFFICULTY_SETTINGS.doubleNoteStart && random < 0.2) {
        const n1 = noteTypes[Math.floor(Math.random() * 3)];
        let n2 = noteTypes[Math.floor(Math.random() * 3)];
        while (n2 === n1) n2 = noteTypes[Math.floor(Math.random() * 3)];
        return [n1, n2];
    }
    
    // Rest beats (gaps) - more gaps at the start, fewer as difficulty increases
    const gapChance = 0.3 - (elapsed / GAME_DURATION_MS) * 0.2; // 30% -> 10%
    if (random < gapChance) {
        return 0;
    }
    
    // Regular single note
    return noteTypes[Math.floor(Math.random() * 3)];
}

// Time-based note spawning with dynamic difficulty
function spawnNote() {
    const now = Date.now();
    const elapsedMs = now - gameState.gameStartTime;
    
    // Don't spawn notes in the last 2 seconds (let existing notes clear)
    if (elapsedMs > GAME_DURATION_MS - 2000) return;
    
    // Get current interval based on difficulty
    const currentInterval = getCurrentNoteInterval();
    
    // Check if enough time has passed since last spawn
    if (now - gameState.lastNoteSpawnTime < currentInterval) return;
    
    // Check minimum gap - don't spawn if the last note is too close
    const lastLocalNote = gameState.notesLocal[gameState.notesLocal.length - 1];
    if (lastLocalNote && lastLocalNote.x > GAME_WIDTH - MIN_NOTE_GAP) {
        return; // Wait for more space
    }
    
    // Generate note based on current difficulty
    const noteData = generateNoteForDifficulty();
    const noteId = Date.now(); // Use timestamp as unique ID
    
    if (noteData === 0) {
        // Rest beat - still update spawn time
        gameState.lastNoteSpawnTime = now;
        return;
    }
    
    // Handle different note types
    if (Array.isArray(noteData)) {
        // Double/Triple notes - spawn multiple at once
        noteData.forEach((n, idx) => {
            const id = noteId + idx;
            const typeString = n === 1 ? 'laugh' : n === 2 ? 'goblin' : 'clash';
            createNote(id, typeString, 'local', false);
            createNote(id, typeString, 'remote', false);
        });
    } else if (typeof noteData === 'string' && noteData.startsWith('H')) {
        // Hold note
        createNote(noteId, noteData, 'local', true);
        createNote(noteId, noteData, 'remote', true);
    } else {
        // Regular note
        const typeString = noteData === 1 ? 'laugh' : noteData === 2 ? 'goblin' : 'clash';
        createNote(noteId, typeString, 'local', false);
        createNote(noteId, typeString, 'remote', false);
    }
    
    gameState.lastNoteSpawnTime = now;
}

function createNote(id, type, player, isHold = false) {
    const baseType = type.replace('H', ''); // Remove H prefix for hold notes
    const actualType = baseType === '1' ? 'laugh' : baseType === '2' ? 'goblin' : baseType === '3' ? 'clash' : type;
    
    const note = {
        id: id,
        type: actualType,
        x: GAME_WIDTH,
        hit: false,
        isHold: isHold,
        holdProgress: 0,
        holdComplete: false,
        holdStarted: false,
        element: document.createElement('div')
    };
    
    // Create video element for animated emote
    const video = document.createElement('video');
    video.src = EMOTE_VIDEOS_SRC[actualType];
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    note.element.appendChild(video);
    video.play().catch(() => {}); // Auto-play may be blocked
    
    // Add hold note tail
    if (isHold) {
        const tail = document.createElement('div');
        tail.className = 'note-tail';
        note.element.appendChild(tail);
        
        const progressBar = document.createElement('div');
        progressBar.className = 'note-tail-progress';
        tail.appendChild(progressBar);
        note.progressBar = progressBar;
    }
    
    note.element.className = `note ${actualType}${isHold ? ' hold-note' : ''}`;
    note.element.style.left = `${GAME_WIDTH}px`;
    note.element.style.transform = `translateX(0px)`;
    note.element.style.top = '60px';
    
    if (player === 'local') {
        gameState.notesLocal.push(note);
        els.localNotes.appendChild(note.element);
    } else {
        gameState.notesRemote.push(note);
        els.remoteNotes.appendChild(note.element);
    }
}

function updateNotes(notes, isLocal) {
    for (let i = notes.length - 1; i >= 0; i--) {
        const note = notes[i];
        
        note.x -= NOTE_SPEED;
        // Use transform for smoother animation (GPU accelerated)
        note.element.style.transform = `translateX(${note.x - GAME_WIDTH}px)`;
        
        // Handle hold note progress
        if (note.isHold && note.holdStarted && !note.holdComplete && isLocal) {
            // Check if still holding the correct expression
            if (gameState.currentExpression === note.type) {
                note.holdProgress += 16; // ~60fps
                const progress = Math.min(100, (note.holdProgress / HOLD_NOTE_DURATION) * 100);
                if (note.progressBar) {
                    note.progressBar.style.width = `${progress}%`;
                }
                
                if (note.holdProgress >= HOLD_NOTE_DURATION) {
                    // Hold complete!
                    note.holdComplete = true;
                    note.element.classList.add('hold-complete');
                    gameState.scoreLocal += 200; // Bonus for completing hold
                    gameState.comboLocal++;
                    triggerHitEffect('local');
                    flashCombo('local');
                    updateUI();
                    socket.emit('hold-complete', { 
                        noteId: note.id, 
                        score: gameState.scoreLocal,
                        combo: gameState.comboLocal
                    });
                }
            } else {
                // Dropped the hold - fail it
                note.element.classList.add('hold-failed');
                note.holdStarted = false;
                gameState.activeHoldNote = null;
            }
        }

        // Remove notes that went off screen
        const removeX = note.isHold ? -200 : -50;
        if (note.x < removeX) {
            if (!note.hit && isLocal && !note.isHold) {
                if (gameState.comboLocal > 0) {
                    gameState.comboLocal = 0;
                    socket.emit('miss', { combo: 0 });
                    flashCombo('local');
                }
            }
            // Failed hold note
            if (note.isHold && !note.holdComplete && isLocal) {
                gameState.comboLocal = 0;
                socket.emit('miss', { combo: 0 });
                flashCombo('local');
            }
            note.element.remove();
            notes.splice(i, 1);
        }
    }
    
    // Update preview emote on hit box
    updatePreview(notes, isLocal);
}

// Show transparent preview of next note on hit box
function updatePreview(notes, isLocal) {
    const preview = isLocal ? els.localPreview : els.remotePreview;
    if (!preview) return;
    
    const video = preview.querySelector('video');
    
    // Find the first non-hit note that's approaching the hit zone
    let nextNote = null;
    for (const note of notes) {
        if (note.hit) continue;
        if (!nextNote || note.x < nextNote.x) {
            nextNote = note;
        }
    }
    
    if (nextNote && nextNote.x < GAME_WIDTH - 100) {
        // Show preview
        preview.classList.remove('hidden');
        
        // Update video source if different
        const expectedSrc = EMOTE_VIDEOS_SRC[nextNote.type];
        if (!video.src.includes(expectedSrc)) {
            video.src = expectedSrc;
            video.play().catch(() => {});
        }
    } else {
        // Hide preview when no note approaching
        preview.classList.add('hidden');
    }
}

function gameLoop() {
    if (!gameState.isPlaying) return;

    gameState.frame++;
    spawnNote();
    updateNotes(gameState.notesLocal, true);
    updateNotes(gameState.notesRemote, false);
    
    requestAnimationFrame(gameLoop);
}

// ========== Input Handling (Facial Detection) ==========

// Facial detection state
let latestHands = [];
let currentEmote = null;
let lastEmote = null;
let emoteHoldTime = 0;
const EMOTE_THRESHOLD = 150; // ms to hold an expression before triggering

// DOM elements for webcam
const webcamEls = {
    video: document.getElementById('webcam'),
    canvas: document.getElementById('webcam-overlay'),
    label: document.getElementById('expression-label'),
    status: document.getElementById('camera-status')
};

// Initialize facial detection
async function initFaceDetection() {
    try {
        webcamEls.status.textContent = 'Loading models...';
        
        // Load face-api models
        await faceapi.nets.tinyFaceDetector.loadFromUri('./models');
        await faceapi.nets.faceExpressionNet.loadFromUri('./models');
        await faceapi.nets.faceLandmark68Net.loadFromUri('./models');
        
        webcamEls.status.textContent = 'Starting camera...';
        
        // Start webcam
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        webcamEls.video.srcObject = stream;
        await new Promise(resolve => webcamEls.video.onloadedmetadata = resolve);
        
        // Initialize hand detection
        initHandDetection();
        
        webcamEls.status.style.display = 'none';
        webcamEls.label.textContent = 'Ready!';
        
        // Start detection loop
        startFaceDetectionLoop();
        
    } catch (err) {
        console.error('Face detection init error:', err);
        webcamEls.status.textContent = 'Camera error: ' + err.message;
    }
}

function initHandDetection() {
    const hands = new Hands({
        locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
    });

    hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7
    });

    hands.onResults((results) => {
        latestHands = results.multiHandLandmarks || [];
    });

    const camera = new Camera(webcamEls.video, {
        onFrame: async () => await hands.send({ image: webcamEls.video }),
        width: 640,
        height: 480
    });

    camera.start();
    console.log('Hand detection initialized');
}

// ========== Emote Classification (cr-extension algorithm) ==========

function getDominantExpression(expressions) {
    if (!expressions) return 'unknown';
    const entries = Object.entries(expressions);
    const dominant = entries.reduce((max, curr) => curr[1] > max[1] ? curr : max);
    return dominant[0];
}

function detectTwoHandsUp(hands, faceBox) {
    if (!hands || hands.length !== 2 || !faceBox) return false;

    const leftWrist = hands[0][0];
    const rightWrist = hands[1][0];
    const headY = faceBox.y;

    return leftWrist.y < headY && rightWrist.y < headY;
}

function detectThumbsUp(hands) {
    if (!hands || hands.length !== 2) return false;

    const leftThumb = hands[0][4];
    const leftIndex = hands[0][8];
    const rightThumb = hands[1][4];
    const rightIndex = hands[1][8];

    return leftThumb.y < leftIndex.y && rightThumb.y < rightIndex.y;
}

function getDistance(point1, point2) {
    const dx = point1.x - point2.x;
    const dy = point1.y - point2.y;
    return Math.sqrt(dx * dx + dy * dy);
}

function isPalmOpen(handLandmarks) {
    if (!handLandmarks) return false;

    // Indices for fingertips: 8 (index), 12 (middle), 16 (ring), 20 (pinky)
    // Indices for MCP joints (knuckles): 5, 9, 13, 17
    const fingerTips = [8, 12, 16, 20];
    const fingerMCPs = [5, 9, 13, 17];

    let openFingers = 0;
    for (let i = 0; i < fingerTips.length; i++) {
        // In screen coordinates, lower Y means higher in the air
        if (handLandmarks[fingerTips[i]].y < handLandmarks[fingerMCPs[i]].y) {
            openFingers++;
        }
    }

    // We consider it an open palm if at least 3 fingers are extended
    return openFingers >= 3;
}

function classifyEmote(faceDetection, hands) {
    const expression = getDominantExpression(faceDetection?.expressions);
    const faceBox = faceDetection?.detection?.box;

    const twoHandsUp = detectTwoHandsUp(hands, faceBox);
    const thumbsUp = detectThumbsUp(hands);
    const bothPalmsOpen = hands.length === 2 && isPalmOpen(hands[0]) && isPalmOpen(hands[1]);

    // Priority order from cr-extension:
    // 1. The Barbarian (clash): both palms open
    if (bothPalmsOpen) {
        return 'clash';
    }

            // 3. Crying Goblin (goblin): two hands up + sad/neutral expression
    if (twoHandsUp && (expression === 'sad' || expression === 'neutral')) {
        return 'goblin';
    }

    // 2. The Happy King (laugh): two hands up + thumbs up + happy/neutral expression
    if (twoHandsUp && thumbsUp && (expression === 'happy' || expression === 'neutral')) {
        return 'laugh';
    }

    return null;
}

// ========== Detection Loop ==========

function startFaceDetectionLoop() {
    const options = new faceapi.TinyFaceDetectorOptions({
        inputSize: 224,
        scoreThreshold: 0.5
    });

    setInterval(async () => {
        // Only trigger hits during game
        const shouldTriggerHits = gameState.isPlaying;
        
        // Detect face
        const faceDetection = await faceapi
            .detectSingleFace(webcamEls.video, options)
            .withFaceLandmarks()
            .withFaceExpressions();
        
        // Classify emote
        const emote = classifyEmote(faceDetection, latestHands);
        
        // Update expression label
        if (emote) {
            webcamEls.label.textContent = emote.toUpperCase();
        } else {
            webcamEls.label.textContent = 'Ready';
        }
        
        // Update current expression state for hold notes
        if (shouldTriggerHits) {
            if (emote) {
                gameState.currentExpression = emote;
            } else {
                gameState.currentExpression = null;
            }
        }
        
        // Trigger hit on emote change (edge detection) - only during game
        if (shouldTriggerHits && emote && emote !== lastEmote) {
            checkHit(emote);
            lastEmote = emote;
            
            // Reset after a short delay to allow re-triggering
            setTimeout(() => {
                if (lastEmote === emote) lastEmote = null;
            }, 500);
        }
        
    }, 100); // 100ms = 10 FPS for better hold note responsiveness
}

// Also keep keyboard as backup (3 emotes: Q=laugh, W=goblin, E=clash)
// Hold keys for hold notes
let heldKeys = new Set();

window.addEventListener('keydown', (e) => {
    if (!gameState.isPlaying || e.repeat) return;
    
    let emote = null;
    if (e.key === 'q' || e.key === 'Q') emote = 'laugh';
    if (e.key === 'w' || e.key === 'W') emote = 'goblin';
    if (e.key === 'e' || e.key === 'E') emote = 'clash';
    
    if (emote) {
        heldKeys.add(emote);
        gameState.currentExpression = emote;
        checkHit(emote);
    }
});

window.addEventListener('keyup', (e) => {
    let emote = null;
    if (e.key === 'q' || e.key === 'Q') emote = 'laugh';
    if (e.key === 'w' || e.key === 'W') emote = 'goblin';
    if (e.key === 'e' || e.key === 'E') emote = 'clash';
    
    if (emote) {
        heldKeys.delete(emote);
        // Only clear if no other keys held
        if (heldKeys.size === 0) {
            gameState.currentExpression = null;
        } else {
            // Set to another held key
            gameState.currentExpression = [...heldKeys][0];
        }
    }
});


// Initialize face detection on page load
initFaceDetection();

function checkHit(type) {
    // Update current expression for hold notes
    gameState.currentExpression = type;
    
    let targetNote = null;
    let minDist = Infinity;

    for (let note of gameState.notesLocal) {
        if (note.hit) continue;
        if (note.isHold && note.holdStarted) continue; // Skip already-started holds
        
        const center = note.x + 55;
        const hitCenter = HIT_X + 55;
        const dist = Math.abs(center - hitCenter);
        
        if (dist < HIT_WINDOW && dist < minDist) {
            minDist = dist;
            targetNote = note;
        }
    }

    if (targetNote) {
        if (targetNote.type === type) {
            if (targetNote.isHold) {
                // Start hold note
                targetNote.holdStarted = true;
                targetNote.element.classList.add('hold-active');
                gameState.activeHoldNote = targetNote;
                gameState.scoreLocal += 50; // Partial score for starting hold
                gameState.comboLocal++;
                
                // Play emote audio when hold starts
                playEmoteAudio(type);
                
                triggerHitEffect('local');
                flashCombo('local');
                updateUI();
                socket.emit('hold-start', { 
                    type: type, 
                    score: gameState.scoreLocal, 
                    combo: gameState.comboLocal,
                    noteId: targetNote.id
                });
            } else {
                // Regular note hit
                targetNote.hit = true;
                targetNote.element.style.opacity = '0';
                targetNote.element.style.transform = 'scale(1.5)';
                
                gameState.scoreLocal += 100;
                gameState.comboLocal++;
                
                // Hide preview emote on successful hit (both disappear together)
                els.localPreview.classList.add('hidden');
                
                // Play emote video and audio on successful hit
                playEmoteVideo(type);
                playEmoteAudio(type);
                
                triggerHitEffect('local');
                flashCombo('local');
                updateUI();
                
                // Single optimized socket event with all data including note ID for sync
                socket.emit('hit', { 
                    type: type, 
                    score: gameState.scoreLocal, 
                    combo: gameState.comboLocal,
                    noteId: targetNote.id
                });
            }
        } else {
            gameState.comboLocal = 0;
            flashCombo('local');
            updateUI();
            socket.emit('miss', { combo: gameState.comboLocal });
        }
    }
}

// Clear expression when no longer detected (for hold notes)
function clearExpression() {
    gameState.currentExpression = null;
}

// Handle opponent hit - use note ID for precise synchronization
function handleRemoteHit(type, noteId) {
    // First try to find the exact note by ID
    for (let note of gameState.notesRemote) {
        if (note.id === noteId && !note.hit) {
            note.hit = true;
            note.element.style.opacity = '0';
            note.element.style.transform = 'scale(1.5)';
            triggerHitEffect('remote');
            flashCombo('remote');
            return;
        }
    }
    
    // Fallback: find the closest unhit note of the same type
    for (let note of gameState.notesRemote) {
        if (note.hit || note.type !== type) continue;
        
        note.hit = true;
        note.element.style.opacity = '0';
        note.element.style.transform = 'scale(1.5)';
        break;
    }
    triggerHitEffect('remote');
    flashCombo('remote');
}

function triggerHitEffect(who) {
    const el = who === 'local' ? els.localHit : els.remoteHit;
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 100);
}

function flashCombo(who) {
    const el = who === 'local' ? els.comboLocal : els.comboRemote;
    const combo = who === 'local' ? gameState.comboLocal : gameState.comboRemote;
    
    el.classList.remove('show');
    void el.offsetWidth;
    
    if (combo > 1) {
        el.textContent = `${combo} COMBO`;
        el.classList.add('show');
    } else {
        el.textContent = ''; 
    }
}

function updateUI() {
    els.scoreLocal.textContent = gameState.scoreLocal;
    els.scoreRemote.textContent = gameState.scoreRemote;
}

// ========== Results Screen ==========

function showResults() {
    gameState.isPlaying = false;
    
    els.resultsLocalScore.textContent = gameState.scoreLocal;
    els.resultsRemoteScore.textContent = gameState.scoreRemote;
    
    const winnerEl = els.resultsWinner;
    winnerEl.classList.remove('win', 'lose', 'tie');
    
    if (gameState.scoreLocal > gameState.scoreRemote) {
        winnerEl.textContent = '🏆 You Win!';
        winnerEl.classList.add('win');
    } else if (gameState.scoreRemote > gameState.scoreLocal) {
        winnerEl.textContent = '😢 You Lost';
        winnerEl.classList.add('lose');
    } else {
        winnerEl.textContent = '🤝 It\'s a Tie!';
        winnerEl.classList.add('tie');
    }
    
    els.resultsScreen.classList.add('show');
}

// Results screen buttons
if (els.playAgainBtn) {
    els.playAgainBtn.addEventListener('click', () => {
        els.resultsScreen.classList.remove('show');
        socket.emit('start-game');
    });
}

if (els.backToMenuBtn) {
    els.backToMenuBtn.addEventListener('click', () => {
        els.resultsScreen.classList.remove('show');
        els.game.style.display = 'none';
        els.setup.style.display = 'block';
        els.menuMain.style.display = 'block';
        els.menuWaiting.style.display = 'none';
        els.menuJoined.style.display = 'none';
        gameState.roomCode = null;
    });
}

// Listen for game end event from server
socket.on('game-end', (data) => {
    showResults();
});

// Listen for battle results (gems won/lost)
socket.on('battle-result', (data) => {
    console.log('⚔️ Battle Result:', data);
    
    // Create battle result overlay
    const overlay = document.createElement('div');
    overlay.className = 'battle-result-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.9);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        color: white;
        font-family: 'Poppins', sans-serif;
    `;
    
    const isWin = data.result === 'win';
    const emoji = isWin ? '🏆' : '💀';
    const title = isWin ? 'VICTORY!' : 'DEFEAT!';
    const gemText = isWin 
        ? `+${data.gemsChange} gems earned!` 
        : `${data.gemsChange} gems lost...`;
    const gemColor = isWin ? '#00ff00' : '#ff4444';
    
    overlay.innerHTML = `
        <div style="font-size: 80px; margin-bottom: 20px;">${emoji}</div>
        <h1 style="font-size: 48px; margin: 0; color: ${isWin ? '#ffd700' : '#ff4444'};">${title}</h1>
        <p style="font-size: 24px; color: ${gemColor}; margin: 20px 0;">💎 ${gemText}</p>
        <p style="font-size: 18px; color: #888;">Total gems: ${data.totalGems}</p>
        ${isWin && data.plotId ? `<p style="font-size: 16px; color: #66ff66; margin-top: 10px;">🎯 Search result claimed!</p>` : ''}
        <button id="battle-back-btn" style="
            margin-top: 40px;
            padding: 15px 40px;
            font-size: 18px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border: none;
            border-radius: 30px;
            color: white;
            cursor: pointer;
            font-weight: bold;
        ">
            Return to Search
        </button>
    `;
    
    document.body.appendChild(overlay);
    
    // Handle return button - redirect back with result info
    document.getElementById('battle-back-btn').addEventListener('click', () => {
        // Construct return URL with result parameters
        const returnUrl = `https://www.google.com?battle-result=${data.result}&gems-won=${data.gemsChange}&plot-id=${encodeURIComponent(data.plotId || '')}`;
        window.location.href = returnUrl;
    });
});
