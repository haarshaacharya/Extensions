(() => {
  const STYLE_ID = "instagram-extension-hide-style";
  const processed = new WeakSet();

  function normalize(value) {
    return (value || "").trim().replace(/^@/, "").toLocaleLowerCase();
  }

  function profileUsernameFromLink(link) {
    try {
      const url = new URL(link.href, location.origin);
      if (url.origin !== location.origin) return "";
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length !== 1) return "";
      const reserved = new Set(["explore", "direct", "accounts", "about", "developer", "legal", "reels", "stories", "p"]);
      const candidate = normalize(parts[0]);
      return reserved.has(candidate) ? "" : candidate;
    } catch {
      return "";
    }
  }

  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      [data-ig-extension-blocked="true"] { display: none !important; }
      body.ig-extension-profile-blocked { visibility: hidden !important; }
    `;
    document.documentElement.appendChild(style);
  }

  function collectCandidates(root) {
    const found = new Set();
    if (root.nodeType === Node.ELEMENT_NODE && root.matches("a[href]")) found.add(root);
    root.querySelectorAll?.("a[href]").forEach(a => found.add(a));
    return found;
  }

  function findHideContainer(anchor) {
    // Instagram changes its markup often; use a nearby card/list container conservatively.
    return anchor.closest("article") ||
      anchor.closest('[role="dialog"]') ||
      anchor.closest('[role="listitem"]') ||
      anchor.closest("li") ||
      anchor.parentElement?.parentElement ||
      anchor;
  }

  async function applyBlocks() {
    installStyle();
    const { blockedItems = [] } = await chrome.storage.sync.get({ blockedItems: [] });
    const blocked = new Set(blockedItems.map(normalize).filter(Boolean));
    const currentPath = location.pathname.split("/").filter(Boolean);
    if (currentPath.length === 1 && blocked.has(normalize(currentPath[0]))) {
      document.body.classList.add("ig-extension-profile-blocked");
    } else {
      document.body.classList.remove("ig-extension-profile-blocked");
    }

    for (const anchor of collectCandidates(document)) {
      const username = profileUsernameFromLink(anchor);
      if (!username || !blocked.has(username)) continue;
      const container = findHideContainer(anchor);
      container?.setAttribute("data-ig-extension-blocked", "true");
    }

    // Also hide visible labels matching an exact blocked display name.
    // This is intentionally exact matching to avoid hiding unrelated words.
    const nameItems = [...blocked].filter(item => item.includes(" "));
    if (nameItems.length) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      for (const node of textNodes) {
        const text = normalize(node.nodeValue);
        if (!text) continue;
        if (nameItems.includes(text)) {
          const parent = node.parentElement;
          const container = parent?.closest("article,[role='listitem'],li") || parent?.parentElement;
          container?.setAttribute("data-ig-extension-blocked", "true");
        }
      }
    }
  }

  let scheduled = false;
  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      applyBlocks();
    }, 250);
  }

  const observer = new MutationObserver(scheduleApply);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.blockedItems) {
      document.querySelectorAll('[data-ig-extension-blocked="true"]').forEach(el => el.removeAttribute("data-ig-extension-blocked"));
      scheduleApply();
    }
  });
  applyBlocks();
})();