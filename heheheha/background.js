// Search Monopoly - Background Service Worker
// Handles user identity, gem storage, and server synchronization

const SERVER_URL = "https://multiplayertest-3z0w.onrender.com"; // Render production server

// Generate a unique user ID on first install
chrome.runtime.onInstalled.addListener(async () => {
  const { userId } = await chrome.storage.local.get("userId");
  if (!userId) {
    const newUserId = crypto.randomUUID();
    await chrome.storage.local.set({ userId: newUserId, gems: 100 });
    console.log("🎮 Search Monopoly: New user created:", newUserId);
    
    // Register with server
    try {
      await fetch(`${SERVER_URL}/api/user/${newUserId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gems: 100 })
      });
    } catch (e) {
      console.log("Server not available, will sync later");
    }
  }
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_USER_DATA") {
    handleGetUserData().then(sendResponse);
    return true; // Keep channel open for async response
  }
  
  if (message.type === "SPEND_GEMS") {
    handleSpendGems(message.amount).then(sendResponse);
    return true;
  }
  
  if (message.type === "SYNC_FROM_SERVER") {
    syncFromServer().then(sendResponse);
    return true;
  }
  
  if (message.type === "GET_BATTLE_URL") {
    handleGetBattleUrl(message.plotId, message.searchQuery, message.plotPreview, message.resultTitle).then(sendResponse);
    return true;
  }
});

// Get user data from local storage
async function handleGetUserData() {
  const data = await chrome.storage.local.get(["userId", "gems", "ownedPlots", "blockedPlots"]);
  return {
    userId: data.userId || null,
    gems: data.gems ?? 100,
    ownedPlots: data.ownedPlots || [],
    blockedPlots: data.blockedPlots || []
  };
}

// Spend gems locally and sync with server
async function handleSpendGems(amount) {
  const { userId, gems } = await chrome.storage.local.get(["userId", "gems"]);
  const currentGems = gems ?? 100;
  
  if (currentGems < amount) {
    return { success: false, gems: currentGems, error: "Not enough gems" };
  }
  
  const newGems = currentGems - amount;
  await chrome.storage.local.set({ gems: newGems });
  
  // Sync with server
  try {
    await fetch(`${SERVER_URL}/api/gems/${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gems: newGems })
    });
  } catch (e) {
    console.log("Server sync failed, will retry later");
  }
  
  return { success: true, gems: newGems };
}

// Sync gems from server (called after battles)
async function syncFromServer() {
  const { userId } = await chrome.storage.local.get("userId");
  if (!userId) return { success: false, error: "No user ID" };
  
  try {
    const response = await fetch(`${SERVER_URL}/api/user/${userId}`);
    if (response.ok) {
      const data = await response.json();
      await chrome.storage.local.set({ 
        gems: data.gems,
        ownedPlots: data.ownedPlots || [],
        blockedPlots: data.blockedPlots || []
      });
      return { 
        success: true, 
        gems: data.gems, 
        ownedPlots: data.ownedPlots,
        blockedPlots: data.blockedPlots
      };
    }
  } catch (e) {
    console.log("Failed to sync from server:", e);
  }
  
  return { success: false, error: "Server unavailable" };
}

// Generate battle URL with user ID, plot info, and search query
async function handleGetBattleUrl(plotId, searchQuery, plotPreview, resultTitle) {
  const { userId } = await chrome.storage.local.get("userId");
  const params = new URLSearchParams({
    userId: userId,
    plotId: plotId,
    mode: 'battle',
    searchQuery: searchQuery || '',
    plotPreview: plotPreview || '',
    resultTitle: resultTitle || 'Search Result'
  });
  const battleUrl = `${SERVER_URL}?${params.toString()}`;
  return { url: battleUrl, userId };
}

// Listen for tab updates to detect returning from battle
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url && changeInfo.url.includes("battle-result=")) {
    // Parse battle result from URL
    const url = new URL(changeInfo.url);
    const result = url.searchParams.get("battle-result");
    const gemsWon = parseInt(url.searchParams.get("gems-won") || "0");
    const plotId = url.searchParams.get("plot-id");
    
    if (result === "win") {
      // Sync from server to get updated gems and owned plots
      await syncFromServer();
      console.log(`🏆 Battle won! Gained ${gemsWon} gems for plot: ${plotId}`);
    } else if (result === "lose") {
      // Add to blocked plots
      const { blockedPlots } = await chrome.storage.local.get("blockedPlots");
      const blocked = blockedPlots || [];
      if (plotId && !blocked.includes(plotId)) {
        blocked.push(plotId);
        await chrome.storage.local.set({ blockedPlots: blocked });
      }
      await syncFromServer();
      console.log(`💀 Battle lost! Plot blocked: ${plotId}`);
    }
  }
});
