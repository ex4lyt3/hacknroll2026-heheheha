# Search Monopoly - Hack&Roll 2026 🎮💎

**Team heheheha**

A gamified Chrome extension that transforms search results into competitive multiplayer rhythm game battles!

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [Quick Start](#-quick-start)
- [Project Structure](#-project-structure)
- [Chrome Extension Setup](#-chrome-extension-setup)
- [Backend Server Setup](#-backend-server-setup)
- [How to Play](#-how-to-play)
- [API Documentation](#-api-documentation)
- [Deployment Guide](#-deployment-guide)
- [Security & Data](#-security--data)
- [Troubleshooting](#-troubleshooting)
- [Demo Guide](#-demo-guide)

---

## 🎯 Project Overview

Search Monopoly is a two-part hackathon project that makes web search competitive and fun:

1. **Chrome Extension** (`heheheha/`) - Injects battle overlays on search results
2. **Backend Server** (`multiplayertest/`) - Handles multiplayer battles and data persistence

### How It Works

1. 🔍 Search on Google (or any engine)
2. 💎 Click a result → Spend 10 gems to battle
3. 🎮 Play a rhythm game against another player
4. 🏆 **Win** → Own the plot forever (free access)
5. 🚫 **Lose** → Get blocked from that result
6. 🤝 **Negotiate** → Trade gems to regain access to blocked plots

## 🎥 Quick Start

### For Judges & Testers

**Try the extension in 2 minutes:**

1. Install the Chrome Extension:
   ```bash
   cd heheheha
   # Load unpacked in chrome://extensions/
   ```

2. The backend is already deployed at:
   ```
   https://multiplayertest-3z0w.onrender.com
   ```

3. Search on Google and click any result to start battling!

## 📁 Project Structure

```
hacknroll2026-heheheha/
├── heheheha/                          # Chrome Extension (Frontend)
│   ├── manifest.json                 # Extension config
│   ├── background.js                 # User & gem management
│   ├── content.js                    # Inject battle UI
│   ├── popup.html/js                 # Stats dashboard
│   └── README.md                     # Extension docs
│
├── multiplayertest/                   # Backend Server
│   ├── server.js                     # Express + Socket.IO server
│   ├── package.json                  # Dependencies
│   ├── users.json                    # User database (gitignored)
│   ├── public/                       # Battle interface
│   │   ├── index.html               # Rhythm game UI
│   │   ├── client.js                # WebSocket client
│   │   └── emotes/                  # Clash Royale emotes
│   ├── audio/                        # Game music tracks
│   └── README.md                     # Backend docs
│
└── README.md                          # This file
```

## 🚀 Full Installation

### Prerequisites

- Node.js 18+ ([Download](https://nodejs.org/))
- Chrome Browser
- Git

### Setup Both Components

```bash
# 1. Clone the repository
git clone https://github.com/ex4lyt3/hacknroll2026-heheheha.git
cd hacknroll2026-heheheha

# 2. Install backend dependencies
cd multiplayertest
npm install
npm start
# Server runs at http://localhost:3000

# 3. Load Chrome Extension (in another terminal)
# - Open Chrome → chrome://extensions/
# - Enable "Developer mode"
# - Click "Load unpacked"
# - Select the heheheha/ folder

# 4. Update server URL (if using localhost)
# Edit these files:
# - heheheha/background.js (line 5)
# - heheheha/popup.js (line 3)
# Change to: const SERVER_URL = "http://localhost:3000";
```

## 🎮 How to Play

### Basic Flow

1. **Get Gems**: Start with 100 gems
2. **Battle for Plots**: Click any search result (costs 10 gems)
3. **Win/Lose**: 
   - Win → Unlock that result permanently
   - Lose → Get blocked from accessing it
4. **Negotiate**: Trade gems to unlock blocked results

### Game Controls

- 🎵 **Rhythm Game**: Click emotes in sync with music
- 😂 **Send Emotes**: Distract your opponent during battle
- 📊 **Check Stats**: Click extension icon for dashboard

## 🏆 Features

### Chrome Extension
- ✨ Search result overlay system
- 💎 Gem economy & wallet
- 📊 Stats tracking (battles, wins, plots)
- 🔐 Plot ownership management
- 🤝 Negotiation interface

### Backend Server
- 🔌 Real-time multiplayer (Socket.IO)
- 👥 Matchmaking system
- 💾 User data persistence (JSON)
- 🎵 Audio streaming
- 🤝 Gem trading API

## 🛠️ Tech Stack

| Component | Technologies |
|-----------|-------------|
| **Extension** | Chrome Manifest V3, JavaScript ES6, Chrome Storage API |
| **Backend** | Node.js, Express.js, Socket.IO, File System |
| **Frontend** | HTML5, CSS3, JavaScript, WebSocket Client |
| **Deployment** | Render.com (Backend), Chrome Web Store (Extension) |

## 📦 Deployment for Hackathon

### Backend (Already Deployed)

✅ **Live at**: `https://multiplayertest-3z0w.onrender.com`

To deploy your own:
1. Sign up at [Render.com](https://render.com)
2. Create Web Service → Connect GitHub
3. Root: `multiplayertest`, Build: `npm install`, Start: `npm start`
4. Deploy → Get public URL

**Detailed instructions**: See [multiplayertest/README.md](multiplayertest/README.md)

### Chrome Extension

**Option 1: Manual Installation (Fastest)**
```bash
cd heheheha
# Load unpacked in chrome://extensions/
```

**Option 2: Chrome Web Store (Production)**
- Package as ZIP
- Submit to Chrome Web Store
- Wait 1-3 days for review
- Requires $5 developer fee

**Detailed instructions**: See [heheheha/README.md](heheheha/README.md)

## 🔐 Security Audit

✅ **No sensitive data found**
- No API keys hardcoded
- No passwords or secrets
- Server URL is public-facing (by design)
- User IDs are anonymous UUIDs
- `users.json` is gitignored

### Protected Files
- ✅ `users.json` - Added to `.gitignore`
- ✅ `node_modules/` - Ignored
- ✅ `.env` files - Ignored

## 🧪 Testing

### Test the Extension

```bash
# 1. Search on Google
# 2. Click any result
# 3. Should see battle prompt
# 4. Check gem balance (click extension icon)
```

### Test the Backend

```bash
# Health check
curl https://multiplayertest-3z0w.onrender.com/

# Create test user
curl -X POST http://localhost:3000/api/user/test123 \
  -H "Content-Type: application/json" \
  -d '{"gems": 100}'

# Get user data
curl http://localhost:3000/api/user/test123
```

### Test Multiplayer

1. Open `http://localhost:3000` (or Render URL)
2. Open in 2 browser tabs
3. Click "Find Game" in both
4. Battle starts automatically

## 🐛 Troubleshooting

### Extension Issues

**"Battles not starting"**
- Check server URL in `background.js` and `popup.js`
- Verify server is running
- Check browser console for errors

**"Gems not updating"**
- Click "Sync from Server" in popup
- Check Chrome Storage: `chrome.storage.local.get(console.log)`

### Backend Issues

**"Server not responding"**
- Check if server is running: `npm start`
- Verify port 3000 is available
- Check Render logs if deployed

**"WebSocket not connecting"**
- Ensure CORS is enabled
- Check Socket.IO version compatibility
- Test with browser console: `io.connect(SERVER_URL)`

## 📊 Demo Script for Judges

1. **Show extension** (30 sec)
   - Click icon → Show gem balance (100)
   - Show empty owned/blocked plots

2. **Demonstrate battle** (2 min)
   - Search "best pizza"
   - Click result → Battle prompt
   - Play rhythm game
   - Win → Show plot ownership

3. **Show blocking** (1 min)
   - Lose a battle (demo)
   - Try accessing → Blocked
   - Show negotiation interface

4. **Multiplayer** (1 min)
   - Open battle in 2 tabs
   - Show real-time emotes
   - Show synchronized gameplay

## 📈 Project Stats

- **Lines of Code**: ~2,500+
- **Files**: 100+
- **Dependencies**: 2 (backend), 0 (extension)
- **Development Time**: 24 hours
- **Coffee Consumed**: ∞

## 🎯 Hackathon Submission Checklist

- [x] Code committed to GitHub
- [x] Backend deployed to Render
- [x] README files complete
- [x] Sensitive data protected
- [x] `.gitignore` files added
- [x] Installation tested
- [x] Demo script prepared
- [ ] Video demo recorded (if required)
- [ ] Presentation slides created
- [ ] Live demo tested

## 🔗 Useful Links

- **Backend Server**: https://multiplayertest-3z0w.onrender.com
- **GitHub Repo**: https://github.com/ex4lyt3/hacknroll2026-heheheha
- **Chrome Extension Guide**: https://developer.chrome.com/docs/extensions/
- **Socket.IO Docs**: https://socket.io/docs/

## 🤝 Contributing

This is a hackathon project, but PRs welcome!

1. Fork the repo
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request

## 📝 License

MIT License - Feel free to use for learning!

## 👥 Team

**Team heheheha** - Hack&Roll 2026

- Role 1: Extension Development
- Role 2: Backend & WebSocket
- Role 3: UI/UX & Game Design
- Role 4: Testing & Documentation

---

## 📚 Additional Documentation

- **Chrome Extension**: [heheheha/README.md](heheheha/README.md)
- **Backend Server**: [multiplayertest/README.md](multiplayertest/README.md)

## 🎉 Acknowledgments

- Hack&Roll 2026 organizers
- Clash Royale for emote inspiration
- Chrome Extensions team for documentation
- Socket.IO community

---

**Built with ❤️ in 24 hours for Hack&Roll 2026**

Good luck to all teams! 🚀
