
(() => {
  const STYLE_ID = "instagram-extension-style";
  const OVERLAY_ID = "instagram-extension-home-overlay";

  function normalize(value) {
    return (value || "").trim().replace(/^@/, "").toLowerCase();
  }

  function getBlockedList() {
    return chrome.storage.sync.get({ blockedItems: [] });
  }

  function getCurrentUsername() {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return "";

    const reserved = [
      "explore", "direct", "accounts", "about",
      "developer", "legal", "reels", "stories", "p"
    ];

    const username = normalize(parts[0]);
    return reserved.includes(username) ? "" : username;
  }

  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;

    style.textContent = `
      [data-ig-extension-blocked="true"] {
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
        gap: 18px !important;
        background: #080808 !important;
        color: white !important;
        font-family: Arial, sans-serif !important;
      }

      #${OVERLAY_ID} button {
        border: none;
        border-radius: 9px;
        padding: 13px 25px;
        background: linear-gradient(100deg,#833ab4,#e1306c,#fd1d1d);
        color: white;
        font-size: 15px;
        font-weight: bold;
        cursor: pointer;
      }
    `;

    document.head.appendChild(style);
  }

  function showBlockedScreen(username) {
    document.body.classList.add("ig-extension-profile-blocked");

    if (document.getElementById(OVERLAY_ID)) return;

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;

    const title = document.createElement("h2");
    title.textContent = "Profile Blocked";

    const message = document.createElement("p");
    message.textContent = `@${username} is on your blocked list.`;

    const button = document.createElement("button");
    button.textContent = "← Back to Instagram Home";

    button.onclick = () => {
      location.href = "https://www.instagram.com/";
    };

    overlay.append(title, message, button);
    document.body.appendChild(overlay);
  }

  function removeBlockedScreen() {
    document.body.classList.remove("ig-extension-profile-blocked");
    document.getElementById(OVERLAY_ID)?.remove();
  }

  function getHideContainer(anchor) {
    return (
      anchor.closest("article") ||
      anchor.closest('[role="listitem"]') ||
      anchor.closest("li") ||
      anchor.parentElement?.parentElement ||
      anchor
    );
  }

  async function applyBlocks() {
    if (!document.body || !document.head) return;

    installStyle();

    const { blockedItems = [] } = await getBlockedList();

    const blocked = new Set(
      blockedItems.map(normalize).filter(Boolean)
    );

    // Block currently opened profile
    const currentUsername = getCurrentUsername();

    if (currentUsername && blocked.has(currentUsername)) {
      showBlockedScreen(currentUsername);
      return;
    }

    removeBlockedScreen();

    // Hide matching profiles and account links
    document.querySelectorAll("a[href]").forEach(anchor => {
      try {
        const url = new URL(anchor.href, location.origin);

        if (url.origin !== location.origin) return;

        const parts = url.pathname.split("/").filter(Boolean);

        if (parts.length !== 1) return;

        const username = normalize(parts[0]);

        const reserved = [
          "explore", "direct", "accounts", "about",
          "developer", "legal", "reels", "stories", "p"
        ];

        if (reserved.includes(username)) return;

        if (blocked.has(username)) {
          getHideContainer(anchor)?.setAttribute(
            "data-ig-extension-blocked",
            "true"
          );
        }
      } catch (error) {
        // Ignore invalid links
      }
    });
  }

  let timer;

  function scheduleApply() {
    clearTimeout(timer);
    timer = setTimeout(applyBlocks, 300);
  }

  const observer = new MutationObserver(scheduleApply);

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.blockedItems) {
      document.querySelectorAll(
        '[data-ig-extension-blocked="true"]'
      ).forEach(element => {
        element.removeAttribute("data-ig-extension-blocked");
      });

      scheduleApply();
    }
  });

  // Detect Instagram SPA navigation
  let previousUrl = location.href;

  setInterval(() => {
    if (location.href !== previousUrl) {
      previousUrl = location.href;
      scheduleApply();
    }
  }, 500);

  applyBlocks();
})();
