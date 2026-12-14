const entry = document.getElementById("entry");
const addButton = document.getElementById("add");
const list = document.getElementById("blocked");
const count = document.getElementById("count");
const empty = document.getElementById("empty");
const status = document.getElementById("status");

function clean(value) {
  return value.trim().replace(/^@/, "").toLocaleLowerCase();
}
async function getBlocked() {
  const result = await chrome.storage.sync.get({ blockedItems: [] });
  return result.blockedItems;
}
async function render() {
  const items = await getBlocked();
  list.replaceChildren();
  count.textContent = String(items.length);
  empty.hidden = items.length > 0;
  for (const item of items) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = item;
    const remove = document.createElement("button");
    remove.textContent = "Unblock";
    remove.addEventListener("click", async () => {
      const current = await getBlocked();
      await chrome.storage.sync.set({ blockedItems: current.filter(x => x !== item) });
      render();
    });
    li.append(label, remove);
    list.append(li);
  }
}
async function addItem() {
  const value = clean(entry.value);
  if (!value) {
    status.textContent = "Enter a name or username first.";
    return;
  }
  const items = await getBlocked();
  if (items.includes(value)) {
    status.textContent = "Already in your blocked list.";
    return;
  }
  await chrome.storage.sync.set({ blockedItems: [...items, value] });
  entry.value = "";
  status.textContent = "Added to blocked list.";
  render();
}
addButton.addEventListener("click", addItem);
entry.addEventListener("keydown", event => { if (event.key === "Enter") addItem(); });
render();