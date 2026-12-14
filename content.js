
(() => {
  const STYLE_ID = "instagram-extension-style";
  const OVERLAY_ID = "instagram-extension-home-overlay";

  const RESERVED = new Set([
    "explore", "direct", "accounts", "about",
    "developer", "legal", "reels", "stories", "p"
  ]);

  const normalize = value =>
    (value || "").trim().replace(/^@/, "").toLowerCase();

  function getCurrentUsername() {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return "";

    const username = normalize(parts[0]);
    return RESERVED.has(username) ? "" : username;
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
        gap: 16px !important;
        background: #080808 !important;
        color: white !important;
        visibility: visible !important;
        font-family: Arial, sans-serif !important;
      }

      #${OVERLAY_ID} * {
        visibility: visible !important;
      }

      #${OVERLAY_ID} .ig-title {
        font-size: 28px;
        font-weight: 700;
        margin: 0;
      }

      #${OVERLAY_ID} .ig-message {
        color: #aaa;
        font-size: 14px;
        margin: 0 15px;
        text-align: center;
      }

      #${OVERLAY_ID} button {
        border: none;
        border-radius: 10px;
        padding: 14px 24px;
        background: linear-gradient(100deg,#833ab4,#e1306c,#fd1d1d);
        color: white;
        font-size: 15px;
        font-weight: bold;
        cursor: pointer;
      }

      #${OVERLAY_ID} button:hover {
        opacity: .85;
      }
    `;

    document.head.appendChild(style);
  }

  function showBlockedScreen(username) {
    document.body.classList.add("ig-extension-profile-blocked");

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

    // Append outside body so the hidden-page CSS cannot hide this screen.
    document.documentElement.appendChild(overlay);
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

    const { blockedItems = [] } =
      await chrome.storage.sync.get({ blockedItems: [] });

    const blocked = new Set(blockedItems.map(normalize));

    const currentUsername = getCurrentUsername();

    if (currentUsername && blocked.has(currentUsername)) {
      showBlockedScreen(currentUsername);
      return;
    }

    removeBlockedScreen();

    document.querySelectorAll("a[href]").forEach(anchor => {
      try {
        const url = new URL(anchor.href, location.origin);

        if (url.origin !== location.origin) return;

        const parts = url.pathname.split("/").filter(Boolean);
        if (parts.length !== 1) return;

        const username = normalize(parts[0]);

        if (RESERVED.has(username)) return;

        if (blocked.has(username)) {
          getHideContainer(anchor)?.setAttribute(
            "data-ig-extension-blocked",
            "true"
          );
        }
      } catch (error) {
        // Ignore invalid URLs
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

  let previousUrl = location.href;

  setInterval(() => {
    if (location.href !== previousUrl) {
      previousUrl = location.href;
      scheduleApply();
    }
  }, 500);

  applyBlocks();
})();
