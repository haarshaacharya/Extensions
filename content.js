
(() => {
  "use strict";

  const STYLE_ID = "instagram-extension-style";
  const OVERLAY_ID = "instagram-extension-home-overlay";
  const BLOCKED_ATTR = "data-ig-extension-blocked";

  const RESERVED = new Set([
    "explore",
    "direct",
    "accounts",
    "about",
    "developer",
    "legal",
    "reels",
    "stories",
    "p",
    "challenge"
  ]);

  let blockedUsers = new Set();
  let scanTimer = null;
  let previousUrl = location.href;
  let scanRunning = false;

  // Normalize usernames
  function normalize(value) {
    return (value || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
  }

  // Extract Instagram username from profile URL
  function getUsernameFromUrl(urlValue) {
    try {
      const url = new URL(urlValue, location.origin);

      if (url.origin !== location.origin) return "";

      const parts = url.pathname.split("/").filter(Boolean);

      if (parts.length !== 1) return "";

      const username = normalize(parts[0]);

      if (RESERVED.has(username)) return "";

      if (!/^[a-z0-9._]+$/.test(username)) return "";

      return username;
    } catch {
      return "";
    }
  }

  // Current profile username
  function getCurrentUsername() {
    return getUsernameFromUrl(location.href);
  }

  // Install CSS
  function installStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;

    style.textContent = `
      [${BLOCKED_ATTR}="true"] {
        display: none !important;
      }

      body.ig-extension-profile-blocked > * {
        visibility: hidden !important;
      }

      #${OVERLAY_ID} {
        position: fixed !important;
        inset: 0 !important;
        z-index: 2147483647 !important;

        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        flex-direction: column !important;

        gap: 17px !important;
        background: #080808 !important;
        color: white !important;

        font-family: Arial, sans-serif !important;
        text-align: center !important;
      }

      #${OVERLAY_ID} .ig-title {
        font-size: 28px !important;
        font-weight: 700 !important;
        margin: 0 !important;
      }

      #${OVERLAY_ID} .ig-message {
        color: #aaa !important;
        font-size: 14px !important;
        margin: 0 20px !important;
      }

      #${OVERLAY_ID} button {
        border: none !important;
        border-radius: 10px !important;
        padding: 14px 25px !important;

        background: linear-gradient(
          100deg,
          #833ab4,
          #e1306c,
          #fd1d1d
        ) !important;

        color: white !important;
        font-size: 15px !important;
        font-weight: bold !important;
        cursor: pointer !important;
      }

      #${OVERLAY_ID} button:hover {
        opacity: .85 !important;
      }
    `;

    document.head.appendChild(style);
  }

  // Show blocked profile screen
  function showBlockedScreen(username) {
    document.body.classList.add(
      "ig-extension-profile-blocked"
    );

    if (document.getElementById(OVERLAY_ID)) return;

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;

    const title = document.createElement("h1");
    title.className = "ig-title";
    title.textContent = "Profile Blocked";

    const message = document.createElement("p");
    message.className = "ig-message";
    message.textContent =
      `@${username} is permanently blocked by Instagram Extension.`;

    const button = document.createElement("button");
    button.textContent = "← Back to Instagram Home";

    button.addEventListener("click", () => {
      location.href = "https://www.instagram.com/";
    });

    overlay.append(title, message, button);

    // Keep overlay outside the hidden page body.
    document.documentElement.appendChild(overlay);
  }

  function removeBlockedScreen() {
    document.body.classList.remove(
      "ig-extension-profile-blocked"
    );

    document.getElementById(OVERLAY_ID)?.remove();
  }

  // Find the relevant Instagram content card
  function findContentContainer(anchor) {
    const semanticContainer = anchor.closest(
      'article, [role="listitem"], li'
    );

    if (semanticContainer) {
      return semanticContainer;
    }

    // Fallback for search and suggested-account layouts.
    let current = anchor;

    for (let i = 0; i < 4; i++) {
      if (!current.parentElement) break;

      current = current.parentElement;

      if (
        current.querySelectorAll("a[href]").length > 0 &&
        current.children.length > 0
      ) {
        return current;
      }
    }

    return anchor;
  }

  // Remove old hidden markers before a fresh scan
  function clearOldMarkers() {
    document.querySelectorAll(
      `[${BLOCKED_ATTR}="true"]`
    ).forEach(element => {
      element.removeAttribute(BLOCKED_ATTR);
    });
  }

  // Block account links and related content
  function scanInstagramPage() {
    if (scanRunning || !document.body) return;

    scanRunning = true;

    try {
      const currentUsername = getCurrentUsername();

      // Entire blocked profile page
      if (
        currentUsername &&
        blockedUsers.has(currentUsername)
      ) {
        showBlockedScreen(currentUsername);
        return;
      }

      removeBlockedScreen();

      // Search, Explore, Reels, Feed and suggestions
      const anchors = document.querySelectorAll("a[href]");

      anchors.forEach(anchor => {
        const username = getUsernameFromUrl(anchor.href);

        if (!username) return;

        if (!blockedUsers.has(username)) return;

        const container = findContentContainer(anchor);

        if (container) {
          container.setAttribute(BLOCKED_ATTR, "true");
        }
      });

    } finally {
      scanRunning = false;
    }
  }

  // Load blocklist from Chrome storage
  async function loadBlockedUsers() {
    try {
      const result = await chrome.storage.sync.get({
        blockedItems: []
      });

      blockedUsers = new Set(
        result.blockedItems
          .map(normalize)
          .filter(Boolean)
      );

      scanInstagramPage();

    } catch (error) {
      console.error(
        "Instagram Extension: Storage error",
        error
      );
    }
  }

  // Schedule a scan
  function scheduleScan() {
    clearTimeout(scanTimer);

    scanTimer = setTimeout(() => {
      scanInstagramPage();
    }, 350);
  }

  // Prevent opening blocked profiles from links
  document.addEventListener(
    "click",
    event => {
      const anchor = event.target.closest("a[href]");

      if (!anchor) return;

      const username = getUsernameFromUrl(anchor.href);

      if (!username || !blockedUsers.has(username)) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      scheduleScan();
    },
    true
  );

  // Watch Instagram dynamic content
  const observer = new MutationObserver(() => {
    scheduleScan();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  // Listen for changes in blocklist
  chrome.storage.onChanged.addListener(
    (changes, area) => {
      if (
        area === "sync" &&
        changes.blockedItems
      ) {
        blockedUsers = new Set(
          (changes.blockedItems.newValue || [])
            .map(normalize)
            .filter(Boolean)
        );

        clearOldMarkers();
        scheduleScan();
      }
    }
  );

  // Detect Instagram single-page navigation
  setInterval(() => {
    if (location.href !== previousUrl) {
      previousUrl = location.href;
      scheduleScan();
    }
  }, 500);

  // Start extension
  installStyles();
  loadBlockedUsers();

})();
