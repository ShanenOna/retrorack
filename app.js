// Simple inventory manager for RetroRack
// Data is stored in localStorage under this key:
const STORAGE_KEY = "retrorack_inventory_v1";
const THEME_KEY = "retrorack_theme";

/**
 * @typedef {Object} InventoryItem
 * @property {string} id
 * @property {string} name
 * @property {string} brand
 * @property {string} category
 * @property {string} era
 * @property {string} size
 * @property {string} condition
 * @property {string} location
 * @property {number|null} cost
 * @property {number|null} price
 * @property {string} status
 * @property {string} notes
 * @property {number} createdAt
 */

/** @type {InventoryItem[]} */
let inventory = [];

// UI state
let currentSort = "createdAt_desc";

// DOM refs
const refs = {};

function $(id) {
  return document.getElementById(id);
}

function initRefs() {
  refs.toggleThemeBtn = $("toggleThemeBtn");
  refs.addItemBtn = $("addItemBtn");
  refs.emptyAddItemBtn = $("emptyAddItemBtn");
  refs.clearAllBtn = $("clearAllBtn");

  // Dashboard stats
  refs.statTotalItems = $("statTotalItems");
  refs.statAvailableItems = $("statAvailableItems");
  refs.statSold = $("statSold");
  refs.statTotalRevenue = $("statTotalRevenue");

  refs.searchInput = $("searchInput");
  refs.eraFilter = $("eraFilter");
  refs.sizeFilter = $("sizeFilter");
  refs.statusFilter = $("statusFilter");

  refs.inventoryCardsContainer = $("inventoryCardsContainer");
  refs.emptyState = $("emptyState");
  refs.inventorySummary = $("inventorySummary");

  // Modal + form
  refs.itemModalOverlay = $("itemModalOverlay");
  refs.itemModalTitle = $("itemModalTitle");
  refs.itemModalSubtitle = $("itemModalSubtitle");
  refs.closeItemModalBtn = $("closeItemModalBtn");
  refs.cancelItemBtn = $("cancelItemBtn");
  refs.itemForm = $("itemForm");

  refs.itemIdInput = $("itemIdInput");
  refs.nameInput = $("nameInput");
  refs.categoryInput = $("categoryInput");
  refs.eraInput = $("eraInput");
  refs.sizeInput = $("sizeInput");
  refs.priceInput = $("priceInput");
  refs.statusInput = $("statusInput");
  refs.formError = $("formError");
}

// ---------- Storage ----------
function loadInventory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const mappedStatus =
        item.status === "in_stock" || item.status === "reserved"
          ? "available"
          : item.status || "available";
      return {
        ...item,
        status: mappedStatus,
        cost:
          item.cost === null || item.cost === undefined
            ? null
            : Number(item.cost),
        price:
          item.price === null || item.price === undefined
            ? null
            : Number(item.price),
      };
    });
  } catch {
    return [];
  }
}

function saveInventory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
  } catch {
    // ignore storage errors
  }
}

function loadTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (!value) {
      // Default to light, with optional toggle to a deeper, cozy dark mode.
      document.documentElement.setAttribute("data-theme", "light");
      return;
    }
    document.documentElement.setAttribute("data-theme", value);
  } catch {
    // ignore
  }
}

function toggleTheme() {
  const current =
    document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // ignore
  }
}

// ---------- Helpers ----------
function createId() {
  return (
    Date.now().toString(36) + Math.random().toString(36).substring(2, 8)
  );
}

function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return "$" + value.toFixed(2);
}

function humanStatus(status) {
  switch (status) {
    case "available":
      return "Available";
    case "sold":
      return "Sold";
    default:
      return status;
  }
}

function humanCondition(condition) {
  if (!condition) return "—";
  return condition[0].toUpperCase() + condition.slice(1);
}

// ---------- Modal ----------
function openModal(mode, item) {
  refs.itemForm.reset();
  refs.formError.textContent = "";

  if (mode === "edit" && item) {
    refs.itemModalTitle.textContent = "Edit item";
    refs.itemModalSubtitle.textContent =
      "Update details for this vintage piece.";
    refs.itemIdInput.value = item.id;
    refs.nameInput.value = item.name || "";
    refs.categoryInput.value = item.category || "";
    refs.eraInput.value = item.era || "";
    refs.sizeInput.value = item.size || "";
    refs.priceInput.value =
      item.price === null || item.price === undefined ? "" : item.price;
    refs.statusInput.value = item.status || "available";
  } else {
    refs.itemModalTitle.textContent = "Add item";
    refs.itemModalSubtitle.textContent =
      "Capture the essentials of your piece.";
    refs.itemIdInput.value = "";
    refs.statusInput.value = "available";
  }

  refs.itemModalOverlay.classList.add("open");
  refs.nameInput.focus();
}

function closeModal() {
  refs.itemModalOverlay.classList.remove("open");
}

// ---------- Inventory operations ----------
/**
 * @param {Partial<InventoryItem>} values
 */
function addItem(values) {
  const now = Date.now();
  const item = {
    id: createId(),
    name: values.name || "",
    category: values.category || "",
    era: values.era || "",
    size: values.size || "",
    price:
      values.price === null || values.price === undefined
        ? null
        : Number(values.price),
    status: values.status || "available",
    notes: values.notes || "",
    createdAt: now,
  };
  inventory.push(item);
  saveInventory();
  render();
}

/**
 * @param {string} id
 * @param {Partial<InventoryItem>} updates
 */
function updateItem(id, updates) {
  const idx = inventory.findIndex((i) => i.id === id);
  if (idx === -1) return;
  const existing = inventory[idx];
  inventory[idx] = {
    ...existing,
    ...updates,
    cost:
      updates.cost === undefined
        ? existing.cost
        : updates.cost === null || updates.cost === ""
        ? null
        : Number(updates.cost),
    price:
      updates.price === undefined
        ? existing.price
        : updates.price === null || updates.price === ""
        ? null
        : Number(updates.price),
  };
  saveInventory();
  render();
}

function deleteItem(id) {
  const idx = inventory.findIndex((i) => i.id === id);
  if (idx === -1) return;
  if (
    !window.confirm(
      "Remove this item from your inventory? This cannot be undone."
    )
  ) {
    return;
  }
  inventory.splice(idx, 1);
  saveInventory();
  render();
}

function markAsSold(id) {
  const item = inventory.find((i) => i.id === id);
  if (!item || item.status === "sold") return;
  updateItem(id, { status: "sold" });
}

function clearAll() {
  if (
    !inventory.length ||
    !window.confirm(
      "Clear all items from your inventory? This cannot be undone."
    )
  ) {
    return;
  }
  inventory = [];
  saveInventory();
  render();
}

// ---------- Filtering + sorting ----------
function getFilteredAndSorted() {
  const search = refs.searchInput.value.trim().toLowerCase();
  const era = refs.eraFilter.value;
  const size = refs.sizeFilter.value;
  const status = refs.statusFilter.value;

  let list = [...inventory];

  if (search) {
    list = list.filter((item) => {
      const target =
        (item.name || "") +
        " " +
        (item.notes || "") +
        " " +
        (item.era || "");
      return target.toLowerCase().includes(search);
    });
  }

  if (size) {
    list = list.filter((item) => (item.size || "").toUpperCase() === size);
  }
  if (era) {
    list = list.filter((item) => (item.era || "").toLowerCase() === era);
  }
  if (status) {
    list = list.filter((item) => item.status === status);
  }

  // Always show newest pieces first
  list.sort((a, b) => b.createdAt - a.createdAt);

  return list;
}

// ---------- Rendering ----------
function renderSummary(list) {
  const total = inventory.length;
  const filtered = list.length;
  const available = inventory.filter((i) => i.status === "available").length;
  const sold = inventory.filter((i) => i.status === "sold").length;
  const totalRevenue = inventory.reduce((sum, item) => {
    if (item.status !== "sold" || item.price == null || Number.isNaN(item.price)) {
      return sum;
    }
    return sum + Number(item.price);
  }, 0);

  let text = `${filtered} item${filtered === 1 ? "" : "s"}`;
  if (filtered !== total) {
    text += ` (of ${total})`;
  }
  text += ` • Available: ${available}`;
  text += ` • Sold: ${sold}`;

  refs.inventorySummary.textContent = text;

  // Update dashboard tiles if present
  if (refs.statTotalItems) {
    refs.statTotalItems.textContent = String(total);
  }
  if (refs.statAvailableItems) {
    refs.statAvailableItems.textContent = String(available);
  }
  if (refs.statSold) {
    refs.statSold.textContent = String(sold);
  }
  if (refs.statTotalRevenue) {
    refs.statTotalRevenue.textContent =
      totalRevenue > 0 ? formatMoney(totalRevenue) : "—";
  }
}

function renderTableRows(list) {
  const container = refs.inventoryCardsContainer;
  container.innerHTML = "";

  if (!list.length) {
    refs.emptyState.style.display = "flex";
    return;
  }

  refs.emptyState.style.display = "none";

  const fragment = document.createDocumentFragment();

  list.forEach((item) => {
    const card = document.createElement("article");
    card.className = "inventory-card-item";
    if (item.status === "sold") {
      card.classList.add("is-sold");
    }

    const image = document.createElement("div");
    image.className = "card-image-placeholder";
    image.textContent = "Image coming soon";
    card.appendChild(image);

    const header = document.createElement("div");
    header.className = "card-header";

    const titleBox = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = item.name || "Untitled piece";

    const meta = document.createElement("p");
    meta.className = "card-meta";
    const metaParts = [];
    if (item.era) metaParts.push(item.era.toUpperCase());
    if (item.size) metaParts.push(`Size ${item.size.toUpperCase()}`);
    meta.textContent = metaParts.join(" • ");

    titleBox.appendChild(title);
    if (metaParts.length) {
      titleBox.appendChild(meta);
    }

    const price = document.createElement("div");
    price.className = "card-price";
    price.textContent = formatMoney(item.price);

    header.appendChild(titleBox);
    header.appendChild(price);
    card.appendChild(header);

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const statusPill = document.createElement("span");
    const pillClasses = ["pill"];
    if (item.status === "available") {
      pillClasses.push("pill-success");
    } else if (item.status === "sold") {
      pillClasses.push("pill-danger");
    } else {
      pillClasses.push("pill-soft");
    }
    statusPill.className = pillClasses.join(" ");
    statusPill.textContent = humanStatus(item.status);

    const actions = document.createElement("div");
    actions.className = "cell-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "ghost-btn btn-ghost-small";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openModal("edit", item));

    const soldBtn = document.createElement("button");
    soldBtn.type = "button";
    soldBtn.className = "ghost-btn btn-ghost-small";
    soldBtn.textContent = item.status === "sold" ? "Sold" : "Mark as sold";
    soldBtn.disabled = item.status === "sold";
    soldBtn.addEventListener("click", () => markAsSold(item.id));

    actions.appendChild(editBtn);
    actions.appendChild(soldBtn);

    footer.appendChild(statusPill);
    footer.appendChild(actions);
    card.appendChild(footer);

    if (item.status === "sold") {
      const soldOverlay = document.createElement("span");
      soldOverlay.className = "sold-badge-overlay";
      soldOverlay.textContent = "SOLD";
      card.appendChild(soldOverlay);
    }

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

function render() {
  const list = getFilteredAndSorted();
  renderSummary(list);
  renderTableRows(list);
}

// ---------- Event wiring ----------
function onFormSubmit(event) {
  event.preventDefault();
  refs.formError.textContent = "";

  const name = refs.nameInput.value.trim();
  if (!name) {
    refs.formError.textContent = "Name is required.";
    refs.nameInput.focus();
    return;
  }

  const isEdit = !!refs.itemIdInput.value;
  const values = {
    name,
    brand: refs.brandInput.value.trim(),
    category: refs.categoryInput.value,
    size: refs.sizeInput.value.trim(),
    condition: refs.conditionInput.value,
    location: refs.locationInput.value.trim(),
    cost: refs.costInput.value ? Number(refs.costInput.value) : null,
    price: refs.priceInput.value ? Number(refs.priceInput.value) : null,
    status: refs.statusInput.value,
    notes: refs.notesInput.value.trim(),
  };

  if (isEdit) {
    updateItem(refs.itemIdInput.value, values);
  } else {
    addItem(values);
  }

  closeModal();
}

function attachEventListeners() {
  refs.toggleThemeBtn.addEventListener("click", toggleTheme);

  const openAdd = () => openModal("create", null);
  refs.addItemBtn.addEventListener("click", openAdd);
  refs.emptyAddItemBtn.addEventListener("click", openAdd);

  refs.clearAllBtn.addEventListener("click", clearAll);

  refs.closeItemModalBtn.addEventListener("click", closeModal);
  refs.cancelItemBtn.addEventListener("click", closeModal);
  refs.itemModalOverlay.addEventListener("click", (e) => {
    if (e.target === refs.itemModalOverlay) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && refs.itemModalOverlay.classList.contains("open")) {
      closeModal();
    }
  });

  refs.itemForm.addEventListener("submit", onFormSubmit);

  const filterInputs = [
    refs.searchInput,
    refs.sizeFilter,
    refs.eraFilter,
    refs.statusFilter,
  ];
  filterInputs.forEach((el) => {
    const eventName = el === refs.searchInput ? "input" : "change";
    el.addEventListener(eventName, render);
  });

  refs.sortBySelect.addEventListener("change", () => {
    currentSort = refs.sortBySelect.value;
    render();
  });
}

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", () => {
  initRefs();
  loadTheme();
  inventory = loadInventory();
  attachEventListeners();
  render();
});

