// Search Monopoly - Popup Script

const SERVER_URL = "https://multiplayertest-3z0w.onrender.com";

// Store current user ID for reclaim functionality
let currentUserId = null;

// DOM Elements
const gemsCount = document.getElementById('gems-count');
const battlesCount = document.getElementById('battles-count');
const winsCount = document.getElementById('wins-count');
const winrate = document.getElementById('winrate');
const ownedCount = document.getElementById('owned-count');
const blockedCount = document.getElementById('blocked-count');
const requestsCount = document.getElementById('requests-count');
const ownedList = document.getElementById('owned-list');
const blockedList = document.getElementById('blocked-list');
const requestsList = document.getElementById('requests-list');
const userId = document.getElementById('user-id');
const refreshBtn = document.getElementById('refresh-btn');

// Open negotiation page to reclaim a blocked plot
function openNegotiationPage(plotIndex, searchQuery, winnerId) {
  const negotiateUrl = `${SERVER_URL}/negotiate?oderId=${encodeURIComponent(currentUserId)}&winnerId=${encodeURIComponent(winnerId)}&plotIndex=${plotIndex}&searchQuery=${encodeURIComponent(searchQuery)}`;
  chrome.tabs.create({ url: negotiateUrl });
}

// Open negotiation page as the winner (to respond to request)
function openNegotiationAsWinner(negId, requesterId, searchQuery, plotIndex) {
  const negotiateUrl = `${SERVER_URL}/negotiate?oderId=${encodeURIComponent(requesterId)}&winnerId=${encodeURIComponent(currentUserId)}&plotIndex=${plotIndex}&searchQuery=${encodeURIComponent(searchQuery)}&viewAs=${encodeURIComponent(currentUserId)}&negId=${encodeURIComponent(negId)}`;
  chrome.tabs.create({ url: negotiateUrl });
}

// Load user data on popup open
async function loadUserData() {
  try {
    // Get data from storage
    const data = await chrome.storage.local.get([
      'userId', 'gems', 'ownedPlots', 'blockedPlots', 'battles', 'wins'
    ]);
    
    updateUI(data);
    
    // Also try to sync from server for latest data
    if (data.userId) {
      syncFromServer(data.userId);
    }
  } catch (e) {
    console.error('Failed to load user data:', e);
  }
}

// Sync from server
async function syncFromServer(userIdValue) {
  try {
    refreshBtn.textContent = '⏳ Syncing...';
    refreshBtn.disabled = true;
    
    const response = await fetch(`${SERVER_URL}/api/user/${userIdValue}`);
    if (response.ok) {
      const serverData = await response.json();
      
      // Update local storage
      await chrome.storage.local.set({
        gems: serverData.gems,
        ownedPlots: serverData.ownedPlots || [],
        blockedPlots: serverData.blockedPlots || [],
        battles: serverData.battles || 0,
        wins: serverData.wins || 0
      });
      
      // Update UI
      updateUI({
        userId: userIdValue,
        gems: serverData.gems,
        ownedPlots: serverData.ownedPlots || [],
        blockedPlots: serverData.blockedPlots || [],
        battles: serverData.battles || 0,
        wins: serverData.wins || 0
      });
      
      // Also fetch pending negotiations where this user is the winner
      await fetchPendingRequests(userIdValue);
      
      refreshBtn.textContent = '✅ Synced!';
      setTimeout(() => {
        refreshBtn.textContent = '🔄 Sync from Server';
        refreshBtn.disabled = false;
      }, 1500);
    } else {
      throw new Error('Server error');
    }
  } catch (e) {
    console.error('Sync failed:', e);
    refreshBtn.textContent = '❌ Sync Failed';
    setTimeout(() => {
      refreshBtn.textContent = '🔄 Sync from Server';
      refreshBtn.disabled = false;
    }, 1500);
  }
}

// Fetch pending negotiation requests where user is the winner
async function fetchPendingRequests(userIdValue) {
  try {
    const response = await fetch(`${SERVER_URL}/api/negotiations/${userIdValue}`);
    if (response.ok) {
      const data = await response.json();
      // Filter for requests where user is the winner and status is pending
      const pendingRequests = (data.negotiations || []).filter(neg => 
        neg.winnerId === userIdValue && neg.status === 'pending'
      );
      updateRequestsUI(pendingRequests);
    }
  } catch (e) {
    console.error('Failed to fetch negotiations:', e);
  }
}

// Update pending requests UI
function updateRequestsUI(requests) {
  requestsCount.textContent = requests.length;
  
  if (requests.length > 0) {
    requestsList.innerHTML = requests.map(neg => {
      const searchQuery = neg.searchQuery || 'Unknown';
      const lastMessage = neg.messages && neg.messages.length > 0 
        ? neg.messages[neg.messages.length - 1].text.slice(0, 30) + '...'
        : 'New request';
      return `<div class="plot-item request">
        <span class="plot-text">📨 "${escapeHtml(searchQuery)}"<br><small style="color:#94a3b8">${escapeHtml(lastMessage)}</small></span>
        <button class="view-btn" data-neg-id="${neg.id}" data-requester="${neg.requesterId}" data-query="${escapeHtml(searchQuery)}" data-plot-index="${neg.plotIndex}">👀 View</button>
      </div>`;
    }).join('');
    
    // Add click handlers
    requestsList.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const negId = btn.dataset.negId;
        const requesterId = btn.dataset.requester;
        const query = btn.dataset.query;
        const plotIndex = parseInt(btn.dataset.plotIndex);
        openNegotiationAsWinner(negId, requesterId, query, plotIndex);
      });
    });
  } else {
    requestsList.innerHTML = '<div class="empty-message">No pending negotiation requests.</div>';
  }
}

// Update UI with data
function updateUI(data) {
  // Gems
  gemsCount.textContent = data.gems ?? 0;
  
  // Stats
  const battles = data.battles || 0;
  const wins = data.wins || 0;
  battlesCount.textContent = battles;
  winsCount.textContent = wins;
  winrate.textContent = battles > 0 ? Math.round((wins / battles) * 100) + '%' : '0%';
  
  // User ID (shortened)
  if (data.userId) {
    userId.textContent = data.userId.substring(0, 8) + '...';
    userId.title = data.userId; // Full ID on hover
  }
  
  // Store userId for reclaim buttons
  currentUserId = data.userId;
  
  // Owned plots
  const owned = data.ownedPlots || [];
  ownedCount.textContent = owned.length;
  if (owned.length > 0) {
    ownedList.innerHTML = owned.map(plot => 
      `<div class="plot-item owned">✅ ${formatPlot(plot)}</div>`
    ).join('');
  } else {
    ownedList.innerHTML = '<div class="empty-message">No plots owned yet. Win battles to claim!</div>';
  }
  
  // Blocked plots with negotiate buttons
  const blocked = data.blockedPlots || [];
  blockedCount.textContent = blocked.length;
  if (blocked.length > 0) {
    blockedList.innerHTML = blocked.map((plot, index) => {
      const searchQuery = typeof plot === 'string' ? plot : (plot.searchQuery || 'unknown');
      const winnerId = typeof plot === 'object' ? (plot.wonBy || '') : '';
      return `<div class="plot-item blocked">
        <span class="plot-text">✕ ${formatPlot(plot)}</span>
        <button class="reclaim-btn" data-index="${index}" data-query="${escapeHtml(searchQuery)}" data-winner="${escapeHtml(winnerId)}">🤝 Ask</button>
      </div>`;
    }).join('');
    
    // Add click handlers for negotiate buttons
    blockedList.querySelectorAll('.reclaim-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index);
        const query = btn.dataset.query;
        const winnerId = btn.dataset.winner;
        if (!winnerId) {
          alert('Winner info not available for this plot. It may be from an older battle.');
          return;
        }
        openNegotiationPage(index, query, winnerId);
      });
    });
  } else {
    blockedList.innerHTML = '<div class="empty-message">No blocked plots. Keep winning!</div>';
  }
}

// Format plot for display - shows search query prominently
function formatPlot(plot) {
  if (typeof plot === 'string') {
    // Old format: just a string (could be ID or search query)
    if (plot.startsWith('plot_')) {
      return plot.replace('plot_', 'Plot #');
    }
    return `🔍 "${escapeHtml(plot)}"`;
  }
  // New format: object with {id, title, searchQuery}
  const query = plot.searchQuery || 'Unknown Search';
  const title = plot.title || '';
  if (title) {
    return `🔍 "${escapeHtml(query)}" - ${escapeHtml(title)}`;
  }
  return `🔍 "${escapeHtml(query)}"`;
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Refresh button handler
refreshBtn.addEventListener('click', async () => {
  const data = await chrome.storage.local.get(['userId']);
  if (data.userId) {
    syncFromServer(data.userId);
  }
});

// Load data when popup opens
loadUserData();
