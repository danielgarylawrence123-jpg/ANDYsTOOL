import { allMakes, carCatalog } from "./data/cars.js";
import { translations } from "./data/translations.js";

const STORAGE_KEY = "provo-body-shop-estimates";
const CUSTOMER_STORAGE_KEY = "provo-body-shop-customers";
const SETTINGS_KEY = "provo-body-shop-settings";

const form = document.querySelector("#estimateForm");
const previewCard = document.querySelector("#previewCard");
const customerList = document.querySelector("#customerList");
const estimateList = document.querySelector("#estimateList");
const savedSearch = document.querySelector("#savedSearch");
const languageSelect = document.querySelector("#languageSelect");
const themeToggle = document.querySelector("#themeToggle");
const makeOptions = document.querySelector("#makeOptions");
const modelOptions = document.querySelector("#modelOptions");
const lineItemTemplate = document.querySelector("#lineItemTemplate");

const partsList = document.querySelector("#partsList");
const laborList = document.querySelector("#laborList");

const fields = {
  firstName: document.querySelector("#firstName"),
  lastName: document.querySelector("#lastName"),
  phoneNumber: document.querySelector("#phoneNumber"),
  emailAddress: document.querySelector("#emailAddress"),
  invoiceNumber: document.querySelector("#invoiceNumber"),
  estimateDate: document.querySelector("#estimateDate"),
  customerNotes: document.querySelector("#customerNotes"),
  vehicleMake: document.querySelector("#vehicleMake"),
  vehicleModel: document.querySelector("#vehicleModel"),
  vehicleYear: document.querySelector("#vehicleYear"),
  vehicleColor: document.querySelector("#vehicleColor"),
  vinNumber: document.querySelector("#vinNumber"),
  licensePlate: document.querySelector("#licensePlate"),
  vehicleDetails: document.querySelector("#vehicleDetails"),
  estimateNotes: document.querySelector("#estimateNotes")
};

const state = {
  language: "en",
  theme: "light",
  editingId: null
};

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(value || 0));
}

function uid() {
  return `EST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function readJsonStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getCopy(key) {
  return translations[state.language][key] ?? translations.en[key] ?? key;
}

function populateCarData() {
  makeOptions.innerHTML = "";
  modelOptions.innerHTML = "";

  allMakes.forEach((make) => {
    const option = document.createElement("option");
    option.value = make;
    makeOptions.append(option);
  });

  Object.values(carCatalog)
    .flat()
    .sort((left, right) => left.localeCompare(right))
    .forEach((model) => {
      const option = document.createElement("option");
      option.value = model;
      modelOptions.append(option);
    });
}

function buildLineItem(type, item = { description: "", price: "" }) {
  const fragment = lineItemTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".line-item-card");
  const descriptionInput = fragment.querySelector(".item-description-input");
  const priceInput = fragment.querySelector(".item-price-input");
  const removeButton = fragment.querySelector(".remove-item-button");
  const descriptionLabel = fragment.querySelector(".item-description-label");
  const priceLabel = fragment.querySelector(".item-price-label");

  card.dataset.itemType = type;
  descriptionInput.value = item.description || "";
  priceInput.value = item.price || "";
  descriptionLabel.textContent = getCopy("itemDescription");
  priceLabel.textContent = getCopy("itemPrice");
  removeButton.textContent = getCopy("remove");

  [descriptionInput, priceInput].forEach((input) => {
    input.addEventListener("input", renderPreview);
  });

  removeButton.addEventListener("click", () => {
    card.remove();
    renderPreview();
  });

  return fragment;
}

function addLineItem(type, item) {
  const target = type === "parts" ? partsList : laborList;
  target.append(buildLineItem(type, item));
  renderPreview();
}

function collectItems(type) {
  const target = type === "parts" ? partsList : laborList;
  return [...target.querySelectorAll(".line-item-card")]
    .map((card) => ({
      description: card.querySelector(".item-description-input").value.trim(),
      price: Number(card.querySelector(".item-price-input").value || 0)
    }))
    .filter((item) => item.description || item.price);
}

function getFormData() {
  const data = Object.fromEntries(new FormData(form).entries());
  return {
    id: state.editingId ?? uid(),
    documentType: data.documentType || "estimate",
    firstName: data.firstName?.trim() || "",
    lastName: data.lastName?.trim() || "",
    phoneNumber: data.phoneNumber?.trim() || "",
    emailAddress: data.emailAddress?.trim() || "",
    invoiceNumber: data.invoiceNumber?.trim() || "",
    estimateDate: data.estimateDate || todayIso(),
    customerNotes: data.customerNotes?.trim() || "",
    vehicleMake: data.vehicleMake?.trim() || "",
    vehicleModel: data.vehicleModel?.trim() || "",
    vehicleYear: data.vehicleYear?.trim() || "",
    vehicleColor: data.vehicleColor?.trim() || "",
    vinNumber: data.vinNumber?.trim() || "",
    licensePlate: data.licensePlate?.trim() || "",
    vehicleDetails: data.vehicleDetails?.trim() || "",
    estimateNotes: data.estimateNotes?.trim() || "",
    parts: collectItems("parts"),
    labor: collectItems("labor"),
    language: state.language,
    updatedAt: new Date().toISOString()
  };
}

function applyFormData(estimate) {
  state.editingId = estimate.id || null;

  Object.entries(fields).forEach(([key, element]) => {
    element.value = estimate[key] ?? "";
  });

  partsList.innerHTML = "";
  laborList.innerHTML = "";

  (estimate.parts?.length ? estimate.parts : [{ description: "", price: "" }]).forEach((item) =>
    addLineItem("parts", item)
  );
  (estimate.labor?.length ? estimate.labor : [{ description: "", price: "" }]).forEach((item) =>
    addLineItem("labor", item)
  );

  renderPreview();
}

function resetForm() {
  state.editingId = null;
  form.reset();
  document.querySelector("#documentType").value = "estimate";
  fields.estimateDate.value = todayIso();
  fields.invoiceNumber.value = uid();
  partsList.innerHTML = "";
  laborList.innerHTML = "";
  addLineItem("parts");
  addLineItem("labor");
  renderPreview();
}

function estimateDisplayName(estimate) {
  const fullName = `${estimate.firstName || ""} ${estimate.lastName || ""}`.trim();
  return fullName || estimate.invoiceNumber || getCopy("customerNameFallback");
}

function getCustomerStorage() {
  return readJsonStorage(CUSTOMER_STORAGE_KEY, []);
}

function saveCustomerProfile() {
  const estimate = getFormData();
  const hasName = estimate.firstName || estimate.lastName;

  if (!hasName) {
    window.alert(getCopy("customerSaveError"));
    return;
  }

  const customers = getCustomerStorage();
  const customerId = `${estimate.firstName}-${estimate.lastName}-${estimate.phoneNumber}`.toLowerCase();
  const customerRecord = {
    id: customerId,
    ...estimate,
    updatedAt: new Date().toISOString()
  };

  writeJsonStorage(
    CUSTOMER_STORAGE_KEY,
    [customerRecord, ...customers.filter((entry) => entry.id !== customerId)]
  );
  renderSavedLists();
  window.alert(getCopy("customerSaved"));
}

function renderSavedLists() {
  const estimates = readJsonStorage(STORAGE_KEY, []);
  const customers = getCustomerStorage();
  const query = savedSearch.value.trim().toLowerCase();
  const filteredEstimates = estimates.filter((estimate) => {
    const haystack = [
      estimateDisplayName(estimate),
      estimate.invoiceNumber,
      estimate.phoneNumber,
      estimate.vehicleMake,
      estimate.vehicleModel
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  const filteredCustomers = customers.filter((customer) => {
    const haystack = [
      estimateDisplayName(customer),
      customer.phoneNumber,
      customer.emailAddress,
      customer.vehicleMake,
      customer.vehicleModel
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  customerList.innerHTML = "";
  estimateList.innerHTML = "";

  if (!filteredCustomers.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = getCopy("savedHelp");
    customerList.append(empty);
  }

  filteredCustomers
    .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
    .forEach((customer) => {
      const card = document.createElement("article");
      card.className = "saved-card";
      card.innerHTML = `
        <h3>${escapeHtml(estimateDisplayName(customer))}</h3>
        <p class="saved-card-meta">${escapeHtml(customer.phoneNumber || "-")}</p>
        <p class="saved-card-meta">${getCopy("savedOn")}: ${new Date(customer.updatedAt).toLocaleString()}</p>
      `;

      const button = document.createElement("button");
      button.className = "ghost-button compact-button";
      button.type = "button";
      button.textContent = getCopy("savedCustomers");
      button.addEventListener("click", () => {
        applyFormData(customer);
        closeSavedDrawer();
      });

      card.append(button);
      customerList.append(card);
    });

  if (!filteredEstimates.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = getCopy("savedHelp");
    estimateList.append(empty);
    return;
  }

  filteredEstimates
    .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
    .forEach((estimate) => {
      const card = document.createElement("article");
      card.className = "saved-card";
      card.innerHTML = `
        <h3>${escapeHtml(estimateDisplayName(estimate))}</h3>
        <p class="saved-card-meta">${escapeHtml(estimate.invoiceNumber || getCopy("estimate"))} - ${escapeHtml(estimate.documentType === "invoice" ? getCopy("invoice") : getCopy("estimate"))}</p>
        <p class="saved-card-meta">${getCopy("savedOn")}: ${new Date(estimate.updatedAt).toLocaleString()}</p>
      `;

      const button = document.createElement("button");
      button.className = "ghost-button compact-button";
      button.type = "button";
      button.textContent = getCopy("loadEstimate");
      button.addEventListener("click", () => {
        applyFormData(estimate);
        openTab("previewTab");
        closeSavedDrawer();
      });

      card.append(button);
      estimateList.append(card);
    });
}

function saveEstimate() {
  const estimate = getFormData();
  const hasIdentity = estimate.firstName || estimate.lastName || estimate.invoiceNumber;

  if (!hasIdentity) {
    window.alert(getCopy("saveError"));
    return;
  }

  const estimates = readJsonStorage(STORAGE_KEY, []);
  const nextEstimates = [
    estimate,
    ...estimates.filter((entry) => entry.id !== estimate.id)
  ];

  state.editingId = estimate.id;
  writeJsonStorage(STORAGE_KEY, nextEstimates);
  renderSavedLists();
  renderPreview();
  window.alert(getCopy("saveSuccess"));
}

function totalsFor(items) {
  return items.reduce((sum, item) => sum + Number(item.price || 0), 0);
}

function renderItemsTable(items, emptyMessage) {
  if (!items.length) {
    return `<p class="preview-body-copy">${escapeHtml(emptyMessage)}</p>`;
  }

  const rows = items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.description)}</td>
          <td>${money(item.price)}</td>
        </tr>
      `
    )
    .join("");

  return `
    <table class="preview-items-table">
      <thead>
        <tr>
          <th>${escapeHtml(getCopy("itemDescription"))}</th>
          <th>${escapeHtml(getCopy("itemPrice"))}</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderPreview() {
  const estimate = getFormData();
  const customerName = estimateDisplayName(estimate);
  const partsTotal = totalsFor(estimate.parts);
  const laborTotal = totalsFor(estimate.labor);
  const grandTotal = partsTotal + laborTotal;

  previewCard.innerHTML = `
    <div class="preview-brand">
      <div>
        <p class="eyebrow">${escapeHtml(getCopy("shopTitle"))}</p>
        <h2 class="preview-heading">${escapeHtml(estimate.documentType === "invoice" ? getCopy("invoice") : getCopy("estimate"))}</h2>
        <p>${escapeHtml(getCopy("generatedBy"))}</p>
      </div>
      <div class="preview-meta">
        <div>
          <p class="preview-meta-label">${escapeHtml(getCopy("invoiceNumber"))}</p>
          <strong>${escapeHtml(estimate.invoiceNumber || uid())}</strong>
        </div>
        <div>
          <p class="preview-meta-label">${escapeHtml(getCopy("date"))}</p>
          <strong>${escapeHtml(estimate.estimateDate || todayIso())}</strong>
        </div>
      </div>
    </div>

    <div class="preview-grid">
      <section class="preview-panel">
        <h3>${escapeHtml(getCopy("customerInformation"))}</h3>
        <p><strong>${escapeHtml(customerName)}</strong></p>
        <p class="preview-body-copy">${escapeHtml(estimate.phoneNumber || "-")}</p>
        <p class="preview-body-copy">${escapeHtml(estimate.emailAddress || "-")}</p>
        <p class="preview-body-copy">${escapeHtml(estimate.customerNotes || "-")}</p>
      </section>

      <section class="preview-panel">
        <h3>${escapeHtml(getCopy("vehicleInformation"))}</h3>
        <p><strong>${escapeHtml([estimate.vehicleYear, estimate.vehicleMake, estimate.vehicleModel].filter(Boolean).join(" ") || "-")}</strong></p>
        <p class="preview-body-copy">${escapeHtml(`${getCopy("vehicleColor")}: ${estimate.vehicleColor || "-"}`)}</p>
        <p class="preview-body-copy">${escapeHtml(`${getCopy("vinNumber")}: ${estimate.vinNumber || "-"}`)}</p>
        <p class="preview-body-copy">${escapeHtml(`${getCopy("licensePlate")}: ${estimate.licensePlate || "-"}`)}</p>
        <p class="preview-body-copy">${escapeHtml(estimate.vehicleDetails || getCopy("customVehicleHint"))}</p>
      </section>
    </div>

    <div class="preview-line-items">
      <section class="preview-panel">
        <h3>${escapeHtml(getCopy("partsTitle"))}</h3>
        ${renderItemsTable(estimate.parts, getCopy("noItems"))}
      </section>

      <section class="preview-panel">
        <h3>${escapeHtml(getCopy("laborTitle"))}</h3>
        ${renderItemsTable(estimate.labor, getCopy("noItems"))}
      </section>
    </div>

    <section class="preview-panel">
      <h3>${escapeHtml(getCopy("previewNotes"))}</h3>
      <p class="preview-body-copy">${escapeHtml(estimate.estimateNotes || getCopy("previewEmpty"))}</p>
      <div class="preview-totals">
        <div>
          <p class="preview-meta-label">${escapeHtml(getCopy("subtotalParts"))}: ${money(partsTotal)}</p>
          <p class="preview-meta-label">${escapeHtml(getCopy("subtotalLabor"))}: ${money(laborTotal)}</p>
        </div>
        <div class="preview-totals-value">${money(grandTotal)}</div>
      </div>
    </section>
  `;
}

function shareMessage() {
  const estimate = getFormData();
  const customer = estimateDisplayName(estimate);
  const partsTotal = totalsFor(estimate.parts);
  const laborTotal = totalsFor(estimate.labor);
  const grandTotal = partsTotal + laborTotal;

  const partsText = estimate.parts.length
    ? estimate.parts.map((item) => `- ${item.description}: ${money(item.price)}`).join("\n")
    : `- ${getCopy("noItems")}`;

  const laborText = estimate.labor.length
    ? estimate.labor.map((item) => `- ${item.description}: ${money(item.price)}`).join("\n")
    : `- ${getCopy("noItems")}`;

  return `${getCopy("shopTitle")} - ${estimate.documentType === "invoice" ? getCopy("invoice") : getCopy("estimate")}
${getCopy("customerInformation")}: ${customer}
${getCopy("date")}: ${estimate.estimateDate}
${getCopy("vehicleInformation")}: ${[estimate.vehicleYear, estimate.vehicleMake, estimate.vehicleModel].filter(Boolean).join(" ")}

${getCopy("partsTitle")}
${partsText}

${getCopy("laborTitle")}
${laborText}

${getCopy("subtotalParts")}: ${money(partsTotal)}
${getCopy("subtotalLabor")}: ${money(laborTotal)}
${getCopy("grandTotal")}: ${money(grandTotal)}

${estimate.estimateNotes || ""}`.trim();
}

function openShareUrl(kind) {
  const message = encodeURIComponent(shareMessage());
  const email = fields.emailAddress.value.trim();

  if (kind === "email") {
    const subject = encodeURIComponent(`${getCopy("emailSubject")} ${fields.invoiceNumber.value.trim()}`.trim());
    window.open(`mailto:${email}?subject=${subject}&body=${message}`, "_blank");
    return;
  }

  if (kind === "text") {
    window.open(`sms:?&body=${message}`, "_blank");
    return;
  }

  window.open(`https://wa.me/?text=${message}`, "_blank");
}

function downloadJpg() {
  const estimate = getFormData();
  const partsTotal = totalsFor(estimate.parts);
  const laborTotal = totalsFor(estimate.labor);
  const grandTotal = partsTotal + laborTotal;

  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 1800;
  const context = canvas.getContext("2d");

  context.fillStyle = state.theme === "dark" ? "#111111" : "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#c71919";
  context.fillRect(90, 80, canvas.width - 180, 10);

  context.fillStyle = state.theme === "dark" ? "#f7f3ef" : "#111111";
  context.font = "bold 48px 'Space Grotesk', sans-serif";
  context.fillText(getCopy("shopTitle"), 90, 150);

  context.font = "bold 62px 'Space Grotesk', sans-serif";
  context.fillText(estimate.documentType === "invoice" ? getCopy("invoice") : getCopy("estimate"), 90, 230);

  context.font = "28px 'Barlow', sans-serif";
  context.fillText(getCopy("generatedBy"), 90, 280);

  const bodyLines = [
    `${getCopy("customerInformation")}: ${estimateDisplayName(estimate)}`,
    `${getCopy("date")}: ${estimate.estimateDate}`,
    `${getCopy("vehicleInformation")}: ${[estimate.vehicleYear, estimate.vehicleMake, estimate.vehicleModel].filter(Boolean).join(" ") || "-"}`,
    `${getCopy("vinNumber")}: ${estimate.vinNumber || "-"}`,
    `${getCopy("licensePlate")}: ${estimate.licensePlate || "-"}`,
    "",
    getCopy("partsTitle"),
    ...(estimate.parts.length
      ? estimate.parts.map((item) => `${item.description} - ${money(item.price)}`)
      : [getCopy("noItems")]),
    "",
    getCopy("laborTitle"),
    ...(estimate.labor.length
      ? estimate.labor.map((item) => `${item.description} - ${money(item.price)}`)
      : [getCopy("noItems")]),
    "",
    `${getCopy("subtotalParts")}: ${money(partsTotal)}`,
    `${getCopy("subtotalLabor")}: ${money(laborTotal)}`,
    `${getCopy("grandTotal")}: ${money(grandTotal)}`,
    "",
    `${getCopy("previewNotes")}: ${estimate.estimateNotes || "-"}`
  ];

  context.font = "28px 'Barlow', sans-serif";
  let cursorY = 360;
  bodyLines.forEach((line) => {
    if (line === getCopy("partsTitle") || line === getCopy("laborTitle")) {
      context.fillStyle = "#c71919";
      context.font = "bold 34px 'Space Grotesk', sans-serif";
    } else {
      context.fillStyle = state.theme === "dark" ? "#f7f3ef" : "#111111";
      context.font = "28px 'Barlow', sans-serif";
    }

    wrapText(context, line, 90, cursorY, canvas.width - 180, 38);
    cursorY += getLineHeight(context, line, canvas.width - 180, 38) + 8;
  });

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/jpeg", 0.95);
  link.download = `${(estimate.invoiceNumber || "estimate").replace(/\s+/g, "-").toLowerCase()}.jpg`;
  link.click();
}

function getLineHeight(context, text, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let lines = 1;

  words.forEach((word) => {
    const testLine = `${line}${word} `;
    if (context.measureText(testLine).width > maxWidth && line) {
      lines += 1;
      line = `${word} `;
    } else {
      line = testLine;
    }
  });

  return lines * lineHeight;
}

function wrapText(context, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let offsetY = y;

  words.forEach((word) => {
    const testLine = `${line}${word} `;
    if (context.measureText(testLine).width > maxWidth && line) {
      context.fillText(line.trim(), x, offsetY);
      line = `${word} `;
      offsetY += lineHeight;
    } else {
      line = testLine;
    }
  });

  context.fillText(line.trim(), x, offsetY);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function openTab(tabId) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tabTarget === tabId);
  });

  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("is-active", panel.id === tabId);
  });
}

function openSavedDrawer() {
  const drawer = document.querySelector("#savedDrawer");
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeSavedDrawer() {
  const drawer = document.querySelector("#savedDrawer");
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
}

function applyTranslations() {
  document.documentElement.lang = state.language === "ht" ? "ht" : "en";

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    node.textContent = getCopy(key);
  });

  fields.customerNotes.placeholder = getCopy("address");
  fields.vehicleDetails.placeholder = getCopy("customVehicleHint");
  fields.estimateNotes.placeholder = getCopy("previewNotes");
  savedSearch.placeholder = getCopy("searchByName");

  themeToggle.querySelector(".theme-toggle-text").textContent = getCopy(
    state.theme === "dark" ? "lightMode" : "darkMode"
  );

  [...document.querySelectorAll(".line-item-card")].forEach((card) => {
    card.querySelector(".item-description-label").textContent = getCopy("itemDescription");
    card.querySelector(".item-price-label").textContent = getCopy("itemPrice");
    card.querySelector(".remove-item-button").textContent = getCopy("remove");
  });

  renderSavedLists();
  renderPreview();
}

function applyTheme() {
  document.body.dataset.theme = state.theme;
  themeToggle.querySelector(".theme-toggle-text").textContent = getCopy(
    state.theme === "dark" ? "lightMode" : "darkMode"
  );
}

function saveSettings() {
  writeJsonStorage(SETTINGS_KEY, {
    language: state.language,
    theme: state.theme
  });
}

function loadSettings() {
  const settings = readJsonStorage(SETTINGS_KEY, {});
  state.language = settings.language || "en";
  state.theme = settings.theme || "light";
  languageSelect.value = state.language;
  applyTheme();
}

function bindEvents() {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => openTab(button.dataset.tabTarget));
  });

  form.addEventListener("input", renderPreview);

  document.querySelector("#addPartButton").addEventListener("click", () => addLineItem("parts"));
  document.querySelector("#addLaborButton").addEventListener("click", () => addLineItem("labor"));

  document.querySelector("#saveEstimateButton").addEventListener("click", saveEstimate);
  document.querySelector("#saveCustomerButton").addEventListener("click", saveCustomerProfile);
  document.querySelector("#drawerSaveEstimateButton").addEventListener("click", saveEstimate);
  document.querySelector("#drawerSaveCustomerButton").addEventListener("click", saveCustomerProfile);
  document.querySelector("#newEstimateButton").addEventListener("click", () => {
    if (window.confirm(getCopy("newEstimateConfirm"))) {
      resetForm();
    }
  });
  document.querySelector("#downloadJpgButton").addEventListener("click", downloadJpg);
  document.querySelector("#printPdfButton").addEventListener("click", () => window.print());

  document.querySelector("#shareEmailButton").addEventListener("click", () => openShareUrl("email"));
  document.querySelector("#shareTextButton").addEventListener("click", () => openShareUrl("text"));
  document.querySelector("#shareWhatsAppButton").addEventListener("click", () => openShareUrl("whatsapp"));

  document.querySelector("#savedMenuButton").addEventListener("click", openSavedDrawer);
  document.querySelector("#closeDrawerButton").addEventListener("click", closeSavedDrawer);
  savedSearch.addEventListener("input", renderSavedLists);

  languageSelect.addEventListener("change", () => {
    state.language = languageSelect.value;
    saveSettings();
    applyTranslations();
  });

  themeToggle.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveSettings();
    applyTheme();
    renderPreview();
  });

  fields.vehicleMake.addEventListener("input", () => {
    const make = fields.vehicleMake.value.trim();
    const models = carCatalog[make] || [];
    modelOptions.innerHTML = "";
    models.forEach((model) => {
      const option = document.createElement("option");
      option.value = model;
      modelOptions.append(option);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSavedDrawer();
    }
  });
}

function init() {
  populateCarData();
  loadSettings();
  bindEvents();
  resetForm();
  applyTranslations();
  renderSavedLists();
  openTab("customerTab");
}

init();
