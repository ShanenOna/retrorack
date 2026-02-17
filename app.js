// RetroRack – vintage clothing inventory (localStorage)
const STORAGE_KEY = "retrorack_inventory_v2";
const THEME_KEY = "retrorack_theme";

/**
 * @typedef {Object} InventoryItem
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} era
 * @property {string} size
 * @property {number|null} price
 * @property {string} status
 * @property {string} [imageUrl]
 * @property {string} [imageData]
 * @property {number} createdAt
 */

/** @type {InventoryItem[]} */
let inventory = [];

const refs = {};

function $(id) {
  return document.getElementById(id);
}

function initRefs() {
  refs.toggleThemeBtn = $("toggleThemeBtn");
  refs.addItemBtn = $("addItemBtn");
  refs.emptyAddItemBtn = $("emptyAddItemBtn");
  refs.clearAllBtn = $("clearAllBtn");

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

  refs.itemModalOverlay = $("itemModalOverlay");
  refs.itemModalTitle = $("itemModalTitle");
  refs.itemModalSubtitle = $("itemModalSubtitle");
  refs.closeItemModalBtn = $("closeItemModalBtn");
  refs.cancelItemBtn = $("cancelItemBtn");
  refs.itemForm = $("itemForm");

  refs.itemIdInput = $("itemIdInput");
  refs.nameInput = $("nameInput");
  refs.imageUrlInput = $("imageUrlInput");
  refs.imageFileInput = $("imageFileInput");
  refs.imageFileHint = $("imageFileHint");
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
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw && STORAGE_KEY === "retrorack_inventory_v2") {
      raw = localStorage.getItem("retrorack_inventory_v1");
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) {
            const migrated = parsed.map((item) => ({
              ...item,
              imageUrl: item.imageUrl || "",
              imageData: item.imageData || "",
            }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
            raw = localStorage.getItem(STORAGE_KEY);
          }
        } catch (_) {}
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const status =
        item.status === "in_stock" || item.status === "reserved"
          ? "available"
          : item.status || "available";
      return {
        ...item,
        status,
        price:
          item.price === null || item.price === undefined
            ? null
            : Number(item.price),
        imageUrl: item.imageUrl || "",
        imageData: item.imageData || "",
      };
    });
  } catch {
    return [];
  }
}

function saveInventory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
  } catch (_) {}
}

function loadTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    document.documentElement.setAttribute("data-theme", value || "light");
  } catch (_) {}
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (_) {}
}

// ---------- Helpers ----------
function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return "$" + Number(value).toFixed(2);
}

function humanStatus(status) {
  return status === "available" ? "Available" : status === "sold" ? "Sold" : status || "—";
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

// ---------- Modal ----------
function openModal(mode, item) {
  refs.itemForm.reset();
  refs.formError.textContent = "";
  if (refs.imageFileHint) refs.imageFileHint.textContent = "Replaces URL if chosen.";

  if (mode === "edit" && item) {
    refs.itemModalTitle.textContent = "Edit item";
    refs.itemModalSubtitle.textContent = "Update details for this piece.";
    refs.itemIdInput.value = item.id;
    refs.nameInput.value = item.name || "";
    refs.imageUrlInput.value = item.imageUrl || "";
    refs.categoryInput.value = item.category || "";
    refs.eraInput.value = item.era || "";
    refs.sizeInput.value = item.size || "";
    refs.priceInput.value =
      item.price != null && !Number.isNaN(item.price) ? String(item.price) : "";
    refs.statusInput.value = item.status || "available";
  } else {
    refs.itemModalTitle.textContent = "Add item";
    refs.itemModalSubtitle.textContent = "Add a new piece to your inventory.";
    refs.itemIdInput.value = "";
    refs.statusInput.value = "available";
  }

  refs.itemModalOverlay.classList.add("open");
  refs.itemModalOverlay.setAttribute("aria-hidden", "false");
  refs.nameInput.focus();
}

function closeModal() {
  refs.itemModalOverlay.classList.remove("open");
  refs.itemModalOverlay.setAttribute("aria-hidden", "true");
}

// ---------- CRUD ----------
/**
 * @param {Partial<InventoryItem> & { imageUrl?: string; imageData?: string }} values
 */
function addItem(values) {
  const item = {
    id: createId(),
    name: String(values.name || "").trim(),
    category: String(values.category || ""),
    era: String(values.era || ""),
    size: String(values.size || ""),
    price:
      values.price !== null && values.price !== undefined && values.price !== ""
        ? Number(values.price)
        : null,
    status: values.status === "sold" ? "sold" : "available",
    imageUrl: values.imageUrl || "",
    imageData: values.imageData || "",
    createdAt: Date.now(),
  };
  inventory.push(item);
  saveInventory();
  render();
}

/**
 * @param {string} id
 * @param {Partial<InventoryItem> & { imageUrl?: string; imageData?: string }} updates
 */
function updateItem(id, updates) {
  const idx = inventory.findIndex((i) => i.id === id);
  if (idx === -1) return;
  const existing = inventory[idx];
  const price =
    updates.price !== undefined && updates.price !== null && updates.price !== ""
      ? Number(updates.price)
      : updates.price === null || updates.price === ""
        ? null
        : existing.price;
  inventory[idx] = {
    ...existing,
    ...updates,
    price: Number.isNaN(price) ? existing.price : price,
    imageUrl: updates.imageUrl !== undefined ? updates.imageUrl : existing.imageUrl,
    imageData: updates.imageData !== undefined ? updates.imageData : existing.imageData,
  };
  saveInventory();
  render();
}

function deleteItem(id) {
  const idx = inventory.findIndex((i) => i.id === id);
  if (idx === -1) return;
  if (!window.confirm("Remove this item from your inventory? This cannot be undone.")) return;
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
  if (!inventory.length) return;
  if (!window.confirm("Clear all items from your inventory? This cannot be undone.")) return;
  inventory = [];
  saveInventory();
  render();
}

// ---------- Filtering ----------
function getFilteredAndSorted() {
  const search = (refs.searchInput && refs.searchInput.value.trim()) || "";
  const era = (refs.eraFilter && refs.eraFilter.value) || "";
  const size = (refs.sizeFilter && refs.sizeFilter.value) || "";
  const status = (refs.statusFilter && refs.statusFilter.value) || "";

  let list = [...inventory];

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (item) =>
        (item.name || "").toLowerCase().includes(q) ||
        (item.era || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
    );
  }
  if (era) list = list.filter((item) => (item.era || "").toLowerCase() === era);
  if (size) list = list.filter((item) => (item.size || "").toUpperCase() === size);
  if (status) list = list.filter((item) => item.status === status);

  list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return list;
}

// ---------- Rendering ----------
function renderSummary(list) {
  const total = inventory.length;
  const filtered = list.length;
  const available = inventory.filter((i) => i.status === "available").length;
  const sold = inventory.filter((i) => i.status === "sold").length;
  const totalRevenue = inventory.reduce((sum, item) => {
    if (item.status !== "sold" || item.price == null || Number.isNaN(item.price)) return sum;
    return sum + Number(item.price);
  }, 0);

  const text =
    `${filtered} item${filtered === 1 ? "" : "s"}` +
    (filtered !== total ? ` (of ${total})` : "") +
    ` · Available: ${available} · Sold: ${sold}`;
  if (refs.inventorySummary) refs.inventorySummary.textContent = text;

  if (refs.statTotalItems) refs.statTotalItems.textContent = String(total);
  if (refs.statAvailableItems) refs.statAvailableItems.textContent = String(available);
  if (refs.statSold) refs.statSold.textContent = String(sold);
  if (refs.statTotalRevenue) {
    refs.statTotalRevenue.textContent = totalRevenue > 0 ? formatMoney(totalRevenue) : "—";
  }
}

function getItemImageSrc(item) {
  if (item.imageData) return item.imageData;
  if (item.imageUrl && item.imageUrl.trim()) return item.imageUrl.trim();
  return null;
}

function renderCards(list) {
  const container = refs.inventoryCardsContainer;
  const emptyEl = refs.emptyState;
  if (!container) return;

  container.innerHTML = "";

  if (!list.length) {
    if (emptyEl) {
      emptyEl.style.display = "flex";
      emptyEl.classList.add("empty-visible");
    }
    return;
  }

  if (emptyEl) {
    emptyEl.style.display = "none";
    emptyEl.classList.remove("empty-visible");
  }

  const fragment = document.createDocumentFragment();

  list.forEach((item) => {
    const card = document.createElement("article");
    card.className = "inventory-card-item" + (item.status === "sold" ? " is-sold" : "");
    card.setAttribute("data-id", item.id);

    const imgSrc = getItemImageSrc(item);
    const imgWrap = document.createElement("div");
    imgWrap.className = "card-image-wrap";
    if (imgSrc) {
      const img = document.createElement("img");
      img.className = "card-image";
      img.src = imgSrc;
      img.alt = item.name || "Item";
      img.loading = "lazy";
      img.onerror = function () {
        this.style.display = "none";
        const pl = imgWrap.querySelector(".card-image-placeholder");
        if (pl) pl.classList.add("visible");
      };
      imgWrap.appendChild(img);
      const placeholder = document.createElement("div");
      placeholder.className = "card-image-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.textContent = "No image";
      imgWrap.appendChild(placeholder);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "card-image-placeholder visible";
      placeholder.textContent = "No image";
      imgWrap.appendChild(placeholder);
    }
    card.appendChild(imgWrap);

    const header = document.createElement("div");
    header.className = "card-header";
    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = item.name || "Untitled";
    const meta = document.createElement("p");
    meta.className = "card-meta";
    const metaParts = [];
    if (item.era) metaParts.push(item.era.toUpperCase());
    if (item.size) metaParts.push("Size " + item.size.toUpperCase());
    meta.textContent = metaParts.length ? metaParts.join(" · ") : "—";
    const priceEl = document.createElement("div");
    priceEl.className = "card-price";
    priceEl.textContent = formatMoney(item.price);
    header.appendChild(title);
    header.appendChild(meta);
    header.appendChild(priceEl);
    card.appendChild(header);

    const footer = document.createElement("div");
    footer.className = "card-footer";
    const statusPill = document.createElement("span");
    statusPill.className =
      "pill " +
      (item.status === "available" ? "pill-available" : "pill-sold");
    statusPill.textContent = humanStatus(item.status);
    footer.appendChild(statusPill);
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "ghost-btn btn-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", (e) => {
      e.preventDefault();
      openModal("edit", item);
    });
    const soldBtn = document.createElement("button");
    soldBtn.type = "button";
    soldBtn.className = "ghost-btn btn-sm";
    soldBtn.textContent = item.status === "sold" ? "Sold" : "Mark sold";
    soldBtn.disabled = item.status === "sold";
    soldBtn.addEventListener("click", (e) => {
      e.preventDefault();
      markAsSold(item.id);
    });
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "ghost-btn btn-sm btn-danger-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", (e) => {
      e.preventDefault();
      deleteItem(item.id);
    });
    actions.append(editBtn, soldBtn, delBtn);
    footer.appendChild(actions);
    card.appendChild(footer);

    if (item.status === "sold") {
      const badge = document.createElement("span");
      badge.className = "sold-badge";
      badge.textContent = "SOLD";
      card.appendChild(badge);
    }

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

function render() {
  const list = getFilteredAndSorted();
  renderSummary(list);
  renderCards(list);
}

// ---------- Form submit ----------
async function onFormSubmit(e) {
  e.preventDefault();
  if (!refs.formError) return;
  refs.formError.textContent = "";

  const name = (refs.nameInput && refs.nameInput.value || "").trim();
  if (!name) {
    refs.formError.textContent = "Item name is required.";
    if (refs.nameInput) refs.nameInput.focus();
    return;
  }

  const isEdit = !!(refs.itemIdInput && refs.itemIdInput.value);
  const id = refs.itemIdInput ? refs.itemIdInput.value : "";
  const existing = isEdit ? inventory.find((i) => i.id === id) : null;

  let imageUrl = (refs.imageUrlInput && refs.imageUrlInput.value || "").trim();
  let imageData = "";
  const fileInput = refs.imageFileInput && refs.imageFileInput.files && refs.imageFileInput.files[0];
  if (fileInput) {
    try {
      imageData = await readFileAsDataURL(fileInput);
      imageUrl = "";
    } catch (_) {
      refs.formError.textContent = "Could not read image file.";
      return;
    }
  } else if (isEdit && existing) {
    imageData = existing.imageData || "";
    if (!imageUrl) imageUrl = existing.imageUrl || "";
  }

  const priceVal = refs.priceInput && refs.priceInput.value.trim();
  const price = priceVal === "" ? null : Number(priceVal);
  if (priceVal !== "" && (Number.isNaN(price) || price < 0)) {
    refs.formError.textContent = "Enter a valid price.";
    if (refs.priceInput) refs.priceInput.focus();
    return;
  }

  const values = {
    name,
    category: (refs.categoryInput && refs.categoryInput.value) || "",
    era: (refs.eraInput && refs.eraInput.value) || "",
    size: (refs.sizeInput && refs.sizeInput.value) || "",
    price,
    status: (refs.statusInput && refs.statusInput.value) || "available",
    imageUrl,
    imageData,
  };

  if (isEdit) {
    updateItem(id, values);
  } else {
    addItem(values);
  }
  closeModal();
}

// ---------- Events ----------
function attachEventListeners() {
  if (refs.toggleThemeBtn) refs.toggleThemeBtn.addEventListener("click", toggleTheme);

  const openAdd = () => openModal("create", null);
  if (refs.addItemBtn) refs.addItemBtn.addEventListener("click", openAdd);
  if (refs.emptyAddItemBtn) refs.emptyAddItemBtn.addEventListener("click", openAdd);

  if (refs.clearAllBtn) refs.clearAllBtn.addEventListener("click", clearAll);

  if (refs.closeItemModalBtn) refs.closeItemModalBtn.addEventListener("click", closeModal);
  if (refs.cancelItemBtn) refs.cancelItemBtn.addEventListener("click", closeModal);
  if (refs.itemModalOverlay) {
    refs.itemModalOverlay.addEventListener("click", (ev) => {
      if (ev.target === refs.itemModalOverlay) closeModal();
    });
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && refs.itemModalOverlay && refs.itemModalOverlay.classList.contains("open")) {
      closeModal();
    }
  });

  if (refs.itemForm) refs.itemForm.addEventListener("submit", onFormSubmit);

  [refs.searchInput, refs.eraFilter, refs.sizeFilter, refs.statusFilter].forEach((el) => {
    if (!el) return;
    el.addEventListener(el === refs.searchInput ? "input" : "change", render);
  });

  if (refs.imageFileInput) {
    refs.imageFileInput.addEventListener("change", () => {
      if (!refs.imageFileHint) return;
      refs.imageFileHint.textContent =
        refs.imageFileInput.files && refs.imageFileInput.files[0]
          ? "Image will replace URL on save."
          : "Replaces URL if chosen.";
    });
  }
}

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", () => {
  initRefs();
  loadTheme();
  inventory = loadInventory();
  attachEventListeners();
  render();
});
