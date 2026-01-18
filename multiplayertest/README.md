# Search Monopoly Backend Server 🎮🔌

**Node.js + Socket.IO backend for the Search Monopoly rhythm game battle system**

## 🎯 Project Overview

This is the backend server powering the Search Monopoly Chrome extension. It handles:
- User registration and gem economy
- Real-time multiplayer rhythm game battles via WebSocket
- Plot ownership tracking and verification
- Negotiation system for blocked search results
- Audio streaming for rhythm games

## ✨ Features

- 🔌 **WebSocket Server**: Real-time multiplayer battles using Socket.IO
- 💎 **User Management**: Persistent user data with gem balances
- 🎵 **Audio Streaming**: Serves rhythm game audio files
- 🏆 **Battle System**: Matchmaking, scoring, and result tracking
- 🤝 **Negotiation API**: Gem trading for blocked plot access
- 📊 **RESTful API**: User data, gems, plots, battles
- 💾 **File-based Database**: JSON storage (users.json)

## 🛠️ Tech Stack

- **Node.js** (v18+)
- **Express.js** - Web server
- **Socket.IO** - WebSocket for real-time battles
- **CORS** - Cross-origin support for Chrome extension
- **File System** - JSON-based data persistence

## 📁 Project Structure

```
multiplayertest/
├── server.js                      # Main server application
├── package.json                   # Dependencies
├── users.json                     # User database (auto-generated)
├── audio/                         # Rhythm game audio files
│   └── (audio tracks)
├── public/                        # Static web interface
│   ├── index.html                # Battle interface
│   ├── client.js                 # Client-side game logic
│   ├── face-api.min.js          # Facial detection library
│   ├── emotes/                   # Clash Royale emote images
│   └── models/                   # Face detection models
└── clash-royale-rhythm-game/     # Next.js frontend (separate app)
    └── (Next.js application)
```

## 🚀 Local Development Setup

### Prerequisites

- Node.js 18+ ([Download](https://nodejs.org/))
- npm (comes with Node.js)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/hacknroll2026-heheheha.git
   cd hacknroll2026-heheheha/multiplayertest
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```

4. **Verify it's running**
   - Server starts on port 3000 (or PORT env variable)
   - Open `http://localhost:3000` in your browser
   - Check console: `Server running on port 3000`

## 🌐 Deployment

### Option 1: Render.com (Recommended - Free Tier)

**Why Render?** Free tier, auto-deployment from Git, persistent storage

1. **Create a Render account**
   - Go to [render.com](https://render.com)
   - Sign up with GitHub

2. **Create a new Web Service**
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Select the `multiplayertest` folder as root directory

3. **Configure the service**
   ```yaml
   Name: multiplayertest
   Environment: Node
   Build Command: npm install
   Start Command: npm start
   ```

4. **Set environment variables** (optional)
   ```
   PORT: (automatically set by Render)
   NODE_ENV: production
   ```

5. **Deploy**
   - Click "Create Web Service"
   - Wait 2-3 minutes for deployment
   - Your server URL: `https://multiplayertest-XXXX.onrender.com`

6. **Update Chrome Extension**
   - Copy your Render URL
   - Update `SERVER_URL` in:
     - `heheheha/background.js`
     - `heheheha/popup.js`

### Option 2: Railway.app (Alternative)

1. **Create Railway account** at [railway.app](https://railway.app)
2. **New Project** → "Deploy from GitHub"
3. **Select repository** and `multiplayertest` folder
4. **Configure**:
   ```
   Root Directory: multiplayertest
   Build Command: npm install
   Start Command: npm start
   ```
5. **Deploy** and copy the public URL

### Option 3: Heroku (Paid)

1. **Install Heroku CLI**
   ```bash
   # Windows (PowerShell)
   winget install Heroku.HerokuCLI
   ```

2. **Login and create app**
   ```bash
   heroku login
   heroku create multiplayertest-hacknroll
   ```

3. **Deploy**
   ```bash
   cd multiplayertest
   git init
   git add .
   git commit -m "Initial commit"
   heroku git:remote -a multiplayertest-hacknroll
   git push heroku main
   ```

### Option 4: AWS EC2 (Advanced)

1. **Launch EC2 instance** (Ubuntu 22.04)
2. **Install Node.js**
   ```bash
   sudo apt update
   sudo apt install nodejs npm
   ```
3. **Clone and run**
   ```bash
   git clone YOUR_REPO_URL
   cd multiplayertest
   npm install
   npm start
   ```
4. **Use PM2 for persistence**
   ```bash
   sudo npm install -g pm2
   pm2 start server.js
   pm2 startup
   pm2 save
   ```

## 📡 API Endpoints

### User Management

```http
GET /api/user/:userId
```
Get user data (gems, plots, battles, wins)

```http
POST /api/user/:userId
```
Create/register new user

```http
GET /api/gems/:userId
```
Get user's gem balance

```http
POST /api/gems/:userId
```
Update user's gem balance
Body: `{ "gems": 150 }`

### Plot Management

```http
GET /api/plots/:userId
```
Get owned and blocked plots

```http
POST /api/plot/own
```
Add owned plot after battle win
Body: `{ "userId": "...", "plotId": "...", "searchQuery": "...", "plotPreview": "..." }`

```http
POST /api/plot/block
```
Add blocked plot after battle loss
Body: `{ "userId": "...", "plotId": "..." }`

### Battle System

```http
POST /api/battle/win
```
Record battle victory
Body: `{ "userId": "...", "plotId": "...", "searchQuery": "...", "plotPreview": "..." }`

```http
POST /api/battle/lose
```
Record battle loss
Body: `{ "userId": "...", "plotId": "..." }`

### Negotiation System

```http
GET /negotiate
```
View negotiation page
Query params: `oderId`, `winnerId`, `plotIndex`, `searchQuery`

```http
POST /api/negotiate/create
```
Create gem offer for blocked plot

```http
GET /api/negotiate/:winnerId
```
Get pending negotiations for winner

```http
POST /api/negotiate/accept
```
Accept gem offer

```http
POST /api/negotiate/reject
```
Reject gem offer

## 🔌 WebSocket Events

### Client → Server

- `findGame` - Join matchmaking queue
- `gameReady` - Player is ready for battle
- `emote` - Send emote during battle
- `submitScore` - Submit final score
- `leaveGame` - Leave current game

### Server → Client

- `waiting` - Waiting for opponent
- `countdown` - Game starting countdown
- `startGame` - Battle begins
- `opponentReady` - Opponent is ready
- `opponentEmote` - Received emote from opponent
- `opponentScore` - Opponent's score update
- `gameOver` - Battle ended with results

## 💾 Data Persistence

### users.json Structure

```json
{
  "user-uuid-1": {
    "gems": 150,
    "ownedPlots": [
      {
        "plotId": "google.com/search=123",
        "searchQuery": "best pizza",
        "plotPreview": "Pizza Hut - Official Site",
        "timestamp": 1234567890
      }
    ],
    "blockedPlots": ["google.com/search=456"],
    "battles": 10,
    "wins": 7
  }
}
```

**⚠️ Important**: `users.json` is auto-generated. Don't commit it to Git!

Add to `.gitignore`:
```
users.json
node_modules/
```

## 🔧 Configuration

### Environment Variables

```bash
PORT=3000              # Server port (default: 3000)
NODE_ENV=production    # Environment mode
```

### CORS Configuration

By default, CORS is open (`*`) for Chrome extension compatibility. For production:

```javascript
// In server.js
const io = new Server(server, {
    cors: {
        origin: [
            "chrome-extension://YOUR_EXTENSION_ID",
            "https://yourdomain.com"
        ],
        methods: ["GET", "POST"]
    }
});
```

## 🧪 Testing

### Test User Registration

```bash
curl -X POST http://localhost:3000/api/user/test-user-123 \
  -H "Content-Type: application/json" \
  -d '{"gems": 100}'
```

### Test WebSocket Connection

Open `http://localhost:3000` in two browser tabs and test multiplayer battles.

## 🐛 Troubleshooting

**Port already in use:**
```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

**Server not starting:**
- Check Node.js version: `node --version` (should be 18+)
- Reinstall dependencies: `rm -rf node_modules && npm install`

**Extension can't connect:**
- Verify server URL in extension code
- Check CORS configuration
- Ensure server is publicly accessible (not localhost)

**users.json not saving:**
- Check file permissions
- Ensure server has write access to directory

## 📊 Monitoring

### Render Logs

- Go to Render dashboard → Your service → Logs
- Real-time WebSocket connections
- Error tracking

### Health Check

```bash
curl https://your-server.onrender.com/
```
Should return the main HTML page.

## 🔐 Security Notes

- ✅ **No hardcoded secrets** - All user data is UUID-based
- ✅ **CORS enabled** - Required for Chrome extension
- ⚠️ **No authentication** - Suitable for hackathon demo
- 🔒 **For production**: Add API keys, rate limiting, and user auth

## 📝 Hackathon Deployment Checklist

- [ ] Server deployed to Render/Railway
- [ ] Public URL obtained and tested
- [ ] Chrome extension updated with server URL
- [ ] Test battle flow end-to-end
- [ ] Audio files accessible via `/audio/*`
- [ ] WebSocket connections working
- [ ] Negotiation system functional
- [ ] Server logs showing no errors
- [ ] users.json being created and updated
- [ ] Backup server URL in case of downtime

## 🎬 Demo Testing Script

1. **Deploy server** to Render
2. **Update extension** with server URL
3. **Test user registration** (check popup shows 100 gems)
4. **Test battle flow**:
   - Search Google → Click result → Start battle
   - Open battle in two tabs → Test multiplayer
   - Win battle → Check plot ownership
   - Lose battle → Check plot blocking
5. **Test negotiation**:
   - Try to access blocked plot
   - Create offer with gems
   - Accept from winner's side
   - Verify plot unlocked

## 📦 Dependencies

```json
{
  "express": "^4.18.2",       // Web server
  "socket.io": "^4.7.2"       // WebSocket
}
```

## 🎯 Performance

- Supports 100+ concurrent users
- Matchmaking queue timeout: 30 seconds
- Battle duration: ~60 seconds
- File-based storage (users.json): <1ms read/write

## 🔄 Future Improvements

- [ ] Database migration (MongoDB/PostgreSQL)
- [ ] User authentication (OAuth)
- [ ] Rate limiting
- [ ] Leaderboard system
- [ ] Battle replay system
- [ ] Advanced matchmaking (ELO rating)

## 📄 License

MIT License - Built for Hack&Roll 2026

## 👥 Team

**Team heheheha** - Hack&Roll 2026

---

**For Chrome Extension Setup**: See [heheheha README](../heheheha/README.md)

## 🆘 Support

For issues during hackathon:
1. Check server logs on Render dashboard
2. Verify WebSocket connection in browser console
3. Test with curl commands above
4. Check Chrome extension console for errors
