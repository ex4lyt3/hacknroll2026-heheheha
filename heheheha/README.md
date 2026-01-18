# heheheha - Search Monopoly Chrome Extension 🎮💎

**A gamified Chrome extension that turns search results into a competitive rhythm game experience!**

## 🎯 Project Overview

Search Monopoly (heheheha) is a Chrome extension that overlays search results with a battle system. Users can spend gems to challenge for search result "plots" and must win rhythm games to claim them. Blocked results force players into a negotiation system where they can trade gems to regain access.

## ✨ Features

- 🎪 **Search Result Battles**: Click any search result to start a rhythm game battle
- 💎 **Gem Economy**: Earn and spend gems to battle for results
- 🏆 **Plot Ownership**: Win battles to permanently own search results
- 🚫 **Plot Blocking**: Lose battles and get permanently blocked from accessing results
- 🤝 **Negotiation System**: Trade gems with plot owners to regain access
- 📊 **Stats Tracking**: Monitor your battles, wins, and owned plots

## 🛠️ Tech Stack

- **Chrome Extension Manifest V3**
- **JavaScript** (ES6+)
- **Chrome Storage API** for local data persistence
- **REST API** integration with Node.js backend
- **WebSocket** connection for real-time multiplayer battles

## 📦 Installation for Testing

### Quick Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/hacknroll2026-heheheha.git
   cd hacknroll2026-heheheha/heheheha
   ```

2. **Load the extension in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in top-right corner)
   - Click **Load unpacked**
   - Select the `heheheha` folder

3. **Verify installation**
   - The extension icon should appear in your Chrome toolbar
   - Click the icon to see your gem balance and stats

## 🎮 How to Use

1. **Perform a Google search** (or any search engine)
2. **Click on any search result** - You'll be prompted to battle for it (costs 10 gems)
3. **Play the rhythm game** - Win to own the plot, lose and get blocked
4. **Manage your plots** - Click the extension icon to see owned/blocked results
5. **Negotiate blocked plots** - Request access from winners by offering gems

## 🚀 Deployment for Hackathon Submission

### Option 1: Chrome Web Store (Recommended for Production)

⚠️ **Note**: This process takes 1-3 days for review, so plan accordingly!

1. **Prepare the extension package**
   ```bash
   cd heheheha
   # Create a ZIP file of all extension files
   # On Windows PowerShell:
   Compress-Archive -Path * -DestinationPath heheheha-extension.zip
   ```

2. **Create a Chrome Web Store Developer Account**
   - Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/)
   - Pay the one-time $5 registration fee

3. **Upload the extension**
   - Click "New Item"
   - Upload `heheheha-extension.zip`
   - Fill in:
     - **Detailed description**: Copy from this README
     - **Category**: Fun
     - **Language**: English
     - **Screenshots**: 1280x800 or 640x400 screenshots
     - **Icon**: 128x128 PNG

4. **Submit for review**
   - Click "Submit for review"
   - Wait for approval (1-3 days)

### Option 2: Manual Installation (For Judges/Demo)

**For hackathon judges and immediate testing:**

1. **Package the extension**
   ```bash
   cd heheheha
   # Create ZIP file
   Compress-Archive -Path * -DestinationPath heheheha-demo.zip
   ```

2. **Share the package**
   - Upload `heheheha-demo.zip` to Google Drive or GitHub Releases
   - Share the link with judges

3. **Installation instructions for judges**
   ```
   1. Download and extract heheheha-demo.zip
   2. Open Chrome → chrome://extensions/
   3. Enable "Developer mode"
   4. Click "Load unpacked"
   5. Select the extracted folder
   ```

### Option 3: Developer Mode Installation (Easiest for Demo)

**Best for live demos during hackathon:**

1. **Clone the repo on demo machine**
   ```bash
   git clone https://github.com/YOUR_USERNAME/hacknroll2026-heheheha.git
   ```

2. **Load unpacked in Chrome** (see Installation section above)

## 🔧 Configuration

### Server URL Configuration

The extension connects to the backend server. Update the server URL in these files if needed:

- [background.js](background.js) - Line 5
- [popup.js](popup.js) - Line 3

```javascript
const SERVER_URL = "https://multiplayertest-3z0w.onrender.com";
```

## 📁 Project Structure

```
heheheha/
├── manifest.json       # Extension configuration (Manifest V3)
├── background.js       # Service worker for gem sync & user management
├── content.js          # Content script injected into search pages
├── popup.html          # Extension popup UI
├── popup.js            # Popup logic and stats display
├── index.html          # Battle overlay interface
└── README.md           # This file
```

## 🎯 Key Files Explanation

- **manifest.json**: Defines permissions and entry points
- **background.js**: Manages user ID, gem balance, and server sync
- **content.js**: Injects battle buttons into search results
- **popup.html/js**: Shows user stats, owned plots, and blocked plots
- **index.html**: Battle interface loaded in iframes

## 🔐 Permissions Used

- `scripting`: To inject content scripts into web pages
- `storage`: To save user data (gems, plots) locally
- `host_permissions: <all_urls>`: To inject on any search engine

## 📊 Data Storage

The extension uses:
- **Chrome Local Storage**: For offline gem balance and plot ownership
- **Backend Server**: For syncing data across devices and multiplayer battles

## 🤝 Backend Integration

This extension requires the backend server (see [multiplayertest README](../multiplayertest/README.md)):
- User registration and gem management
- Multiplayer battle matchmaking
- Plot ownership verification
- Negotiation system

## 🐛 Troubleshooting

**Extension not loading:**
- Make sure Developer mode is enabled
- Check Chrome console for errors (`Ctrl+Shift+J`)

**Battles not starting:**
- Verify server URL is correct and server is running
- Check network tab for failed requests

**Gems not syncing:**
- Click "Sync from Server" in the popup
- Check server status

## 📝 Hackathon Submission Checklist

- [ ] Test extension on fresh Chrome install
- [ ] Verify server URL is production URL (Render)
- [ ] Take screenshots for demo
- [ ] Record video demo (2-3 minutes)
- [ ] Package extension as ZIP
- [ ] Update GitHub README with demo links
- [ ] Test installation instructions with teammate
- [ ] Prepare live demo script

## 🎬 Demo Script

1. Open Chrome with extension installed
2. Search for "best pizza near me"
3. Click a result → Battle prompt appears
4. Show gem balance (100 gems initially)
5. Start battle → Play rhythm game
6. Win → Show plot ownership in popup
7. Try to access same result → Opens directly (owned)
8. Demonstrate blocking → Lose a battle
9. Show negotiation system for blocked plots

## 📄 License

MIT License - Built for Hack&Roll 2026

## 👥 Team

**Team heheheha** - Hack&Roll 2026

---

**For Backend Setup**: See [multiplayertest README](../multiplayertest/README.md)

