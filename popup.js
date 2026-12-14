
const entry = document.getElementById("entry");
const addButton = document.getElementById("add");
const list = document.getElementById("blocked");
const count = document.getElementById("count");
const empty = document.getElementById("empty");
const status = document.getElementById("status");

function clean(value) {
  return value.trim().replace(/^@/, "").toLowerCase();
}

async function getBlocked() {
  const result = await chrome.storage.sync.get({
    blockedItems: []
  });

  return result.blockedItems;
}

async function render() {
  const items = await getBlocked();

  list.replaceChildren();

  count.textContent = String(items.length);
  empty.hidden = items.length > 0;

  items.forEach(item => {
    const li = document.createElement("li");
    const label = document.createElement("span");

    label.textContent = "@" + item;

    li.appendChild(label);
    list.appendChild(li);
  });
}

async function addItem() {
  const value = clean(entry.value);

  if (!value) {
    status.textContent = "Enter an Instagram username.";
    return;
  }

  if (!/^[a-z0-9._]+$/.test(value)) {
    status.textContent = "Enter a valid Instagram username.";
    return;
  }

  const items = await getBlocked();

  if (items.includes(value)) {
    status.textContent = "This account is already blocked.";
    return;
  }

  await chrome.storage.sync.set({
    blockedItems: [...items, value]
  });

  entry.value = "";

  status.textContent = "Account permanently added to blocklist.";

  render();
}

addButton.addEventListener("click", addItem);

entry.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    addItem();
  }
});

render();
