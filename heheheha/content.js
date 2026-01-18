// Search Monopoly - Content Script
// Transforms search results into gift boxes that require gems to unlock

const SERVER_URL = "https://multiplayertest-3z0w.onrender.com"; // Render production server
const UNLOCK_COST = 50; // Gems needed to unlock a gift box

// Gift colors for the wrapped boxes
const giftColors = [
  { background: "#ff6666", border: "#b22222" }, // red
  { background: "#66ccff", border: "#004080" }, // blue
  { background: "#ffcc66", border: "#b27300" }, // yellow
  { background: "#99ff99", border: "#228822" }, // green
  { background: "#cc99ff", border: "#6600cc" }  // purple
];

// User state (synced from background)
let gems = 0;
let userId = null;
let ownedPlots = [];   // Array of {id, searchQuery, title} or just searchQuery strings
let blockedPlots = []; // Array of {id, searchQuery, title} or just searchQuery strings
let currentSearchQuery = null; // The search query for this page
let pageIsOwned = false;   // Is this entire search page owned?
let pageIsBlocked = false; // Is this entire search page blocked?

// Get current search query from URL
function getSearchQuery() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('q') || urlParams.get('query') || document.title || 'Unknown Search';
}

// Initialize: Get user data from background script
async function initUserData() {
  // Get the current search query for this page
  currentSearchQuery = getSearchQuery().toLowerCase().trim();
  
  try {
    const response = await chrome.runtime.sendMessage({ type: "GET_USER_DATA" });
    gems = response.gems ?? 0;
    userId = response.userId;
    ownedPlots = response.ownedPlots || [];
    blockedPlots = response.blockedPlots || [];
    updateGemCounter();
    
    // Also sync from server on page load - WAIT for this to complete
    const syncResponse = await chrome.runtime.sendMessage({ type: "SYNC_FROM_SERVER" });
    if (syncResponse.success) {
      gems = syncResponse.gems;
      ownedPlots = syncResponse.ownedPlots || [];
      blockedPlots = syncResponse.blockedPlots || [];
      updateGemCounter();
    }
    
    // Check if this page's search query is owned or blocked
    pageIsOwned = isSearchQueryOwned(currentSearchQuery);
    pageIsBlocked = isSearchQueryBlocked(currentSearchQuery);
    console.log("🔄 Page status:", { currentSearchQuery, pageIsOwned, pageIsBlocked, ownedPlots, blockedPlots });
    
  } catch (e) {
    console.log("Failed to get user data:", e);
    gems = 0;
  }
}

// Check if a search query is in the owned list
function isSearchQueryOwned(query) {
  const q = query.toLowerCase().trim();
  return ownedPlots.some(p => {
    const searchQuery = typeof p === 'string' ? p : (p.searchQuery || '');
    return searchQuery.toLowerCase().trim() === q;
  });
}

// Check if a search query is in the blocked list
function isSearchQueryBlocked(query) {
  const q = query.toLowerCase().trim();
  return blockedPlots.some(p => {
    const searchQuery = typeof p === 'string' ? p : (p.searchQuery || '');
    return searchQuery.toLowerCase().trim() === q;
  });
}

// Update gem counter (now just updates internal state, no UI)
function updateGemCounter() {
  // Gems are now only shown in the popup, not on the page
}

// Generate a unique plot ID based on element content/position
function generatePlotId(el) {
  const text = el.textContent?.slice(0, 50) || "";
  const rect = el.getBoundingClientRect();
  const hash = `${text}-${Math.round(rect.top)}-${Math.round(rect.left)}`;
  // Simple hash function
  let hashCode = 0;
  for (let i = 0; i < hash.length; i++) {
    hashCode = ((hashCode << 5) - hashCode) + hash.charCodeAt(i);
    hashCode = hashCode & hashCode;
  }
  return `plot_${Math.abs(hashCode).toString(36)}`;
}

// Extract the search result title from an element (e.g., "Wikipedia - Cats")
function extractResultTitle(el) {
  // Try to find a link with text (usually the main result title)
  const link = el.querySelector('a h3') || el.querySelector('h3') || el.querySelector('a[href]');
  if (link) {
    const text = link.textContent?.trim();
    if (text && text.length > 2) return text.slice(0, 100);
  }
  // Fallback to first meaningful text
  const text = el.textContent?.trim().slice(0, 100) || 'Search Result';
  return text.split('\n')[0]; // Just first line
}

// Updated top-level elements to replace
const topElements = [
  "div.N54PNb",            // Google search result card
  "div.mXwfNd",                   // small badges like AI Mode
  "div.B2VR9",             // other nested card types
  "div[jsname='tX7jT']",   // Google video result card
  "div.JCZQSb",                   // Google knowledge panel (About/Description)
  "div.lSfe4c.O5OgBe.M9rH0b",     // Google news / card results (generalized)
  "div.srKDX",     // leaf elements
  "div.qCr3Hd.vwPXuf",
  "div[jsname='pcRaIe']",
  "div.lSfe4c",
  "div[jsname='OU0aGd']",
  "div.e6hL7d",
  "div.V9tjod",
  "div.fzUZNc",
  "div.rIRoqf",
  "span.V9tjod",
  "div.IuoSj",
  "div.KsRP6",
  "div.oIk2Cb",
  "a.NDNGvf",
  "div.pWvJNd",
  "div.thODed",
  "div.cdNhQd",
  "div.PZPZlf",
  "div.vLK3gc",
  "div.VttTV",
  "div.VwiC3b",
  "div[jsname='n0dxQc']",
  "div[jsname='s2gQvd']",
  "div[jsmodel='Wn3aEc']",
  "div.xYkm8c",
  "div.w6SxZb",
];

// Function to create a gift box with unwrap animation
function makeGiftBox(el, text = "") {
  if (!el || el.classList.contains("gift-box")) return;

  const rect = el.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;

  const box = document.createElement("div");
  box.className = "gift-box";
  box.style.position = "relative";
  box.style.width = rect.width + "px";
  box.style.height = rect.height + "px";
  box.style.display = "flex";
  box.style.alignItems = "center";
  box.style.justifyContent = "center";
  box.style.fontWeight = "bold";
  box.style.color = "white";
  box.style.textTransform = "uppercase";
  box.style.transition = "transform 0.5s ease, opacity 0.5s ease"; // animation
  box.style.transformOrigin = "center center";

  if (rect.width > 50 && rect.height > 20) box.textContent = text;

  // Pick random color
  const randomColor = giftColors[Math.floor(Math.random() * giftColors.length)];

  // Base gift box + criss-cross
  Object.assign(box.style, {
    boxSizing: "border-box",
    border: `2px solid ${randomColor.border}`,
    backgroundColor: randomColor.background,
    backgroundImage: `
      linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%, rgba(255,255,255,0.2)),
      linear-gradient(-45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.2) 75%, rgba(255,255,255,0.2))
    `,
    backgroundSize: "20px 20px",
    cursor: "pointer",
    pointerEvents: "all",
    overflow: "hidden"
  });

  // Horizontal ribbon
  const hLine = document.createElement("div");
  Object.assign(hLine.style, {
    position: "absolute",
    top: "50%",
    left: "0",
    width: "100%",
    height: "4px",
    backgroundColor: randomColor.border,
    transform: "translateY(-50%)",
    pointerEvents: "none"
  });
  box.appendChild(hLine);

  // Vertical ribbon
  const vLine = document.createElement("div");
  Object.assign(vLine.style, {
    position: "absolute",
    top: "0",
    left: "50%",
    width: "4px",
    height: "100%",
    backgroundColor: randomColor.border,
    transform: "translateX(-50%)",
    pointerEvents: "none"
  });
  box.appendChild(vLine);

  // Bow in the center
  const bow = document.createElement("div");
  bow.style.position = "absolute";
  bow.style.top = "50%";
  bow.style.left = "50%";
  bow.style.width = Math.min(rect.width / 3, 30) + "px";
  bow.style.height = Math.min(rect.height / 3, 30) + "px";
  bow.style.transform = "translate(-50%, -50%)";
  bow.style.pointerEvents = "none";

  const leftLoop = document.createElement("div");
  const rightLoop = document.createElement("div");
  const knot = document.createElement("div");

  Object.assign(leftLoop.style, {
    position: "absolute",
    width: "50%",
    height: "70%",
    backgroundColor: randomColor.border,
    borderRadius: "50% 50% 0 0",
    transform: "rotate(-45deg)",
    top: "0",
    left: "0"
  });
  Object.assign(rightLoop.style, {
    position: "absolute",
    width: "50%",
    height: "70%",
    backgroundColor: randomColor.border,
    borderRadius: "50% 50% 0 0",
    transform: "rotate(45deg)",
    top: "0",
    left: "50%"
  });
  Object.assign(knot.style, {
    position: "absolute",
    width: "35%",
    height: "35%",
    backgroundColor: randomColor.border,
    borderRadius: "50%",
    top: "30%",
    left: "32%"
  });

  bow.appendChild(leftLoop);
  bow.appendChild(rightLoop);
  bow.appendChild(knot);
  box.appendChild(bow);

  // Preserve margin
  const computed = getComputedStyle(el);
  box.style.margin = computed.margin;

  // Store original element for unwrap
  box._originalElement = el.cloneNode(true);
  box._plotId = generatePlotId(el);
  // Extract the search result title (first link text or heading)
  box._resultTitle = extractResultTitle(el);

  // Check if this entire search page is OWNED (WON - show original content)
  if (pageIsOwned) {
    console.log("✅ Page is OWNED - showing result:", currentSearchQuery);
    // Already owned - show unlocked state immediately
    el.style.border = "2px solid #22c55e";
    el.style.borderRadius = "8px";
    el.style.boxShadow = "0 0 10px rgba(34, 197, 94, 0.3)";
    return; // Don't replace with gift box
  }

  // Check if this entire search page is BLOCKED (LOST - show permanent cross)
  if (pageIsBlocked) {
    console.log("❌ Page is BLOCKED - blocking result:", currentSearchQuery);
    // Create blocked overlay with big X
    const blockedOverlay = document.createElement("div");
    blockedOverlay.className = "blocked-plot";
    Object.assign(blockedOverlay.style, {
      position: "relative",
      width: rect.width + "px",
      height: rect.height + "px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0, 0, 0, 0.85)",
      border: "3px solid #ef4444",
      borderRadius: "8px",
      margin: computed.margin,
      overflow: "hidden"
    });
    
    // Big red X
    blockedOverlay.innerHTML = `
      <div style="
        font-size: ${Math.min(rect.width, rect.height) * 0.6}px;
        color: #ef4444;
        font-weight: 900;
        text-shadow: 0 0 20px rgba(239, 68, 68, 0.5);
        user-select: none;
        pointer-events: none;
      ">✕</div>
      <div style="
        position: absolute;
        bottom: 5px;
        left: 50%;
        transform: translateX(-50%);
        font-size: 10px;
        color: #ef4444;
        font-weight: bold;
        white-space: nowrap;
      ">LOST IN BATTLE</div>
    `;
    
    el.replaceWith(blockedOverlay);
    return; // Don't process further
  }

  box.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const plotId = box._plotId;

    if (gems >= UNLOCK_COST) {
      // Enough gems → spend and unwrap
      const result = await chrome.runtime.sendMessage({ 
        type: "SPEND_GEMS", 
        amount: UNLOCK_COST 
      });
      
      if (result.success) {
        gems = result.gems;
        updateGemCounter();
        
        // Unwrap animation
        box.style.transform = "scale(0)";
        box.style.opacity = "0";
        
        setTimeout(() => {
          box.replaceWith(box._originalElement);
        }, 500);
      }
    } else {
      // Not enough gems → redirect to battle arena!
      const searchQuery = getSearchQuery();
      const resultTitle = box._resultTitle || 'Search Result';
      const battleData = await chrome.runtime.sendMessage({ 
        type: "GET_BATTLE_URL", 
        plotId: plotId,
        searchQuery: searchQuery,
        resultTitle: resultTitle
      });
      
      // Show "BATTLE FOR IT!" message briefly
      box.textContent = "⚔️ BATTLE TIME!";
      box.style.fontSize = "18px";
      box.style.animation = "pulse 0.5s ease-in-out";
      
      setTimeout(() => {
        window.open(battleData.url, "_blank", "noopener,noreferrer");
      }, 300);
    }
  });

  el.replaceWith(box);
}

// Initialize user data and process elements
initUserData().then(() => {
  // Loop through each selector
  topElements.forEach(selector => {
    document.querySelectorAll(selector).forEach(el => makeGiftBox(el));
  });
  
  // Set up observer for dynamic content
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          topElements.forEach(selector => {
            if (node.matches?.(selector)) {
              makeGiftBox(node);
            }
            node.querySelectorAll?.(selector).forEach(el => makeGiftBox(el));
          });
        }
      });
    });
  });
  
  observer.observe(document.body, { childList: true, subtree: true });
});

// Listen for messages from background (e.g., after battle results)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GEMS_UPDATED") {
    gems = message.gems;
    ownedPlots = message.ownedPlots || ownedPlots;
    updateGemCounter();
  }
});
