# 🚀 Quick Deployment Guide - Hack&Roll 2026

**5-Minute Setup for Judges & Demo**

---

## 🎯 What You'll Deploy

1. **Backend Server** → Render.com (Free)
2. **Chrome Extension** → Load Unpacked (Instant)

---

## ⚡ Step 1: Backend Deployment (3 minutes)

### Option A: Use Existing Server (Fastest)

✅ **Already deployed**: `https://multiplayertest-3z0w.onrender.com`

**Just verify it's working:**
```bash
curl https://multiplayertest-3z0w.onrender.com/
```

If it returns HTML, you're good to go! Skip to Step 2.

---

### Option B: Deploy Your Own (5 minutes)

1. **Sign up at Render.com**
   - Go to https://render.com
   - Sign in with GitHub (instant)

2. **Create Web Service**
   - Click "New +" → "Web Service"
   - Connect GitHub repo: `hacknroll2026-heheheha`
   - Select branch: `main` or `master`

3. **Configure Service**
   ```
   Name: multiplayertest-demo
   Root Directory: multiplayertest
   Environment: Node
   Build Command: npm install
   Start Command: npm start
   Instance Type: Free
   ```

4. **Deploy**
   - Click "Create Web Service"
   - Wait 2-3 minutes for deployment
   - Copy the URL (e.g., `https://multiplayertest-demo.onrender.com`)

5. **Test It**
   ```bash
   curl https://YOUR-URL.onrender.com/
   ```

---

## 🧩 Step 2: Chrome Extension (1 minute)

### Quick Load

1. **Open Chrome**
   ```
   chrome://extensions/
   ```

2. **Enable Developer Mode**
   - Toggle switch in top-right corner

3. **Load Extension**
   - Click "Load unpacked"
   - Select folder: `hacknroll2026-heheheha/heheheha`
   - Extension should appear with icon

4. **Verify Installation**
   - Click extension icon in toolbar
   - Should show:
     - 💎 Gems: 100
     - 🎮 Battles: 0
     - Your unique User ID

---

## 🔧 Step 3: Connect Extension to Server (30 seconds)

### If Using Existing Server

✅ **Already configured!** Extension points to:
```
https://multiplayertest-3z0w.onrender.com
```

### If You Deployed Your Own Server

Update these two files with your Render URL:

**File 1: `heheheha/background.js` (line 5)**
```javascript
const SERVER_URL = "https://YOUR-SERVER.onrender.com";
```

**File 2: `heheheha/popup.js` (line 3)**
```javascript
const SERVER_URL = "https://YOUR-SERVER.onrender.com";
```

Then **reload the extension**:
- Go to `chrome://extensions/`
- Click reload icon on your extension

---

## 🎮 Step 4: Test the System (1 minute)

### Quick Test

1. **Search Google**
   ```
   Open Google.com
   Search: "best pizza near me"
   ```

2. **Start a Battle**
   - Click any search result
   - Dialog appears: "Battle for this plot?"
   - Click "Start Battle"

3. **Play the Game**
   - Browser opens battle interface
   - Wait for opponent (or open in 2nd tab)
   - Play rhythm game

4. **Check Results**
   - Click extension icon
   - Check owned/blocked plots
   - Verify gem balance changed

---

## ✅ Verification Checklist

**Backend:**
- [ ] Server URL returns HTML page
- [ ] URL is publicly accessible
- [ ] No 404 or 500 errors

**Extension:**
- [ ] Icon appears in Chrome toolbar
- [ ] Popup shows gem balance (100)
- [ ] User ID is displayed
- [ ] "Sync from Server" button works

**Integration:**
- [ ] Clicking search results shows battle prompt
- [ ] Battle interface loads
- [ ] Gems decrease after battle
- [ ] Plots appear in popup after win/loss

---

## 🐛 Quick Troubleshooting

### "Server not responding"

**Render Free Tier sleeps after 15 min inactivity**

**Solution:**
```bash
# Wake it up
curl https://YOUR-SERVER.onrender.com/
# Wait 30 seconds and try again
```

### "Extension not loading"

**Check:**
1. Developer mode is enabled
2. You selected the `heheheha` folder (not parent)
3. No errors in Chrome console (`Ctrl+Shift+J`)

**Fix:**
```
chrome://extensions/ → Remove → Reload unpacked
```

### "Battle not starting"

**Check server URL:**
1. Open `background.js` → Verify `SERVER_URL`
2. Open browser console → Look for network errors
3. Test server: `curl SERVER_URL`

**Quick fix:**
```javascript
// Use the public server
const SERVER_URL = "https://multiplayertest-3z0w.onrender.com";
```

### "Gems not syncing"

**Solution:**
1. Click extension icon
2. Click "🔄 Sync from Server"
3. Wait 2 seconds
4. Refresh page

---

## 📋 Pre-Demo Checklist

**30 Minutes Before Demo:**

- [ ] Test backend is awake (curl SERVER_URL)
- [ ] Load extension in fresh Chrome window
- [ ] Test a full battle flow
- [ ] Verify gem system works
- [ ] Test negotiation system
- [ ] Prepare 2 browser tabs for multiplayer
- [ ] Close unnecessary tabs
- [ ] Clear Chrome console errors

**5 Minutes Before Demo:**

- [ ] Wake up Render server (visit URL)
- [ ] Reload extension
- [ ] Open Google in demo tab
- [ ] Have extension popup ready
- [ ] Test internet connection

---

## 🎬 Demo Flow (3 minutes)

### Script

**1. Introduction (15 sec)**
> "Search Monopoly makes web search competitive. You battle for results using rhythm games."

**2. Show Extension (15 sec)**
- Click icon
- "Everyone starts with 100 gems"
- Show empty plots

**3. Start Battle (45 sec)**
- Search Google: "best pizza"
- Click result → Battle prompt
- "Costs 10 gems to battle"
- Start game

**4. Multiplayer Demo (60 sec)**
- Open 2nd tab simultaneously
- Show matchmaking
- Play rhythm game
- Show emotes
- Declare winner

**5. Show Results (30 sec)**
- Winner: Show owned plot
- Loser: Show blocked plot
- Explain negotiation system

**6. Wrap Up (15 sec)**
> "Winners own search results. Losers must negotiate with gems to regain access."

---

## 💾 Backup Plans

### If Render Server is Down

**Use localhost:**
```bash
cd multiplayertest
npm install
npm start
```

**Update extension:**
```javascript
const SERVER_URL = "http://localhost:3000";
```

**Demo on same machine**

### If Extension Breaks

**Have backup Chrome profile:**
1. Create new Chrome profile
2. Pre-load extension
3. Switch if needed

### If Internet Fails

**Use video recording:**
- Record demo beforehand
- Show video as backup
- Explain live during playback

---

## 🔗 Quick Links

| Resource | URL |
|----------|-----|
| **Live Server** | https://multiplayertest-3z0w.onrender.com |
| **Render Dashboard** | https://dashboard.render.com |
| **Chrome Extensions** | chrome://extensions/ |
| **GitHub Repo** | https://github.com/YOUR_USERNAME/hacknroll2026-heheheha |

---

## 📞 Emergency Contacts

**During Hackathon:**
- Check Render logs for server errors
- Check Chrome console for extension errors
- Restart server if needed
- Reload extension if needed

**Common Issues:**
1. Render free tier sleeps → Wake with curl
2. Extension cache → Reload in chrome://extensions
3. CORS errors → Check server logs
4. WebSocket fail → Verify Socket.IO version

---

## ✨ Success Criteria

**You're ready to demo when:**
- ✅ Server responds to curl
- ✅ Extension shows in toolbar
- ✅ Can start a battle
- ✅ Gems sync correctly
- ✅ Plots appear after battle
- ✅ No console errors

---

## 🎯 Final Tips

1. **Test 3 times** before demo
2. **Keep Render dashboard open** (monitor logs)
3. **Have backup tabs ready** for multiplayer
4. **Clear browser cache** before demo
5. **Use incognito mode** for fresh state
6. **Keep extension popup open** to show live updates

---

**Good luck with your demo!** 🚀

*Questions? Check the full READMEs:*
- [Main README](README.md)
- [Extension README](heheheha/README.md)
- [Backend README](multiplayertest/README.md)

---

**Team heheheha - Hack&Roll 2026** 🎮💎
