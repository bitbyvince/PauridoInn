/* Establishment profile, report preferences, system lists, and local data tools. */
export function createSettings(ctx) {
  const { state, ui, $, esc, icon, money } = ctx;
  const countries = ["Canada", "China", "France", "Germany", "India", "Japan", "Philippines", "Singapore", "South Korea", "Thailand", "United Kingdom", "United States"];
  const settingInfo = () => (state.dotSettings ||= { accreditationNo: "", category: "", contactPerson: "", address: "", phone: "", email: "" });
  const reportPrefs = () => {
    const prefs = state.reportSettings ||= {};
    Object.assign(prefs, { excludeMaintenance: prefs.excludeMaintenance ?? true, requireDailySave: prefs.requireDailySave ?? true, draftWatermark: prefs.draftWatermark ?? true, exportFormat: prefs.exportFormat || "PDF", paperSize: prefs.paperSize || "A4" });
    return prefs;
  };
  const customLists = () => {
    const lists = state.settingsLists ||= {};
    if (!Array.isArray(lists.bookingSources)) lists.bookingSources = ["Walk-in", "Online", "Agency", "Phone"];
    if (!Array.isArray(lists.idTypes)) lists.idTypes = ["Passport", "National ID", "Driver’s license", "Other"];
    return lists;
  };

  function settingsView() {
    const details = settingInfo(), prefs = reportPrefs(), lists = customLists();
    const totalRooms = state.rooms.length;
    const serviceRooms = state.rooms.filter((room) => !room.maintenance).length;
    const chips = (items, type) => `${items.map((item, index) => `<span class="setting-chip"><button data-action="settings-list-edit" data-list="${type}" data-index="${index}" title="Edit ${esc(item)}">${esc(item)}</button><button class="setting-chip-remove" data-action="settings-list-remove" data-list="${type}" data-index="${index}" aria-label="Remove ${esc(item)}">×</button></span>`).join("")}<button class="btn sm setting-add-chip" data-action="settings-list-add" data-list="${type}">${icon("plus", "sm")}Add</button>`;
    return `<div class="settings-layout"><nav class="settings-nav" aria-label="Settings sections">${[["establishment", "Establishment"], ["reports-records", "Reports and records"], ["lists", "Lists"], ["users-access", "Users and access"], ["data-backups", "Data and backups"]].map(([id, label], index) => `<a class="${index === 0 ? "active" : ""}" href="#${id}" data-settings-nav="${id}">${label}</a>`).join("")}</nav>
      <div class="settings-content">
        <section class="panel settings-card" id="establishment"><div class="settings-card-head"><h2>Establishment settings</h2><span>Shown on printed reports</span></div>
          <form id="establishmentSettingsForm" class="settings-fields"><label class="settings-field"><span>Establishment name</span><input class="input" name="name" value="${esc(state.name)}" required></label><label class="settings-field"><span>Contact person</span><input class="input" name="contactPerson" value="${esc(details.contactPerson || "")}" placeholder="Optional"></label><label class="settings-field settings-span-2"><span>Address</span><input class="input" name="address" value="${esc(details.address || "")}" placeholder="Street, barangay, city or municipality, province"></label><label class="settings-field"><span>Contact number</span><input class="input" name="phone" value="${esc(details.phone || "")}" placeholder="Optional"></label><label class="settings-field"><span>Email</span><input class="input" type="email" name="email" value="${esc(details.email || "")}" placeholder="Optional"></label><label class="settings-field"><span>DOT accreditation number</span><input class="input" name="accreditationNo" value="${esc(details.accreditationNo || "")}" placeholder="Required for DOT reports"></label><label class="settings-field"><span>DOT category</span><select class="input" name="category"><option value="">Select category</option>${details.category && !["Hotel", "Resort", "Motel", "Pension house", "Tourist inn", "Other"].includes(details.category) ? `<option selected>${esc(details.category)}</option>` : ""}${["Hotel", "Resort", "Motel", "Pension house", "Tourist inn", "Other"].map((category) => `<option ${details.category === category ? "selected" : ""}>${category}</option>`).join("")}</select></label><label class="settings-field"><span>Total rooms</span><input class="input readonly" value="${totalRooms}" readonly></label><label class="settings-field"><span>Rooms in service</span><input class="input readonly" value="${serviceRooms}" readonly><small>Excludes rooms in maintenance.</small></label><div class="settings-form-actions"><button class="btn" type="button" data-action="settings-discard">Discard</button><button class="btn primary" type="submit">Save</button></div></form>
        </section>
        <section class="panel settings-card" id="reports-records"><div class="settings-card-head"><h2>Reports and records</h2><span>Applies to daily and monthly reports</span></div>
          ${toggle("excludeMaintenance", "Exclude rooms under maintenance from occupancy", "Occupancy uses rooms in service instead of all rooms.", prefs.excludeMaintenance)}
          ${toggle("requireDailySave", "Require every daily record to be saved before a month is closed", "Prevents closing a month with unsaved days.", prefs.requireDailySave)}
          ${toggle("draftWatermark", "Mark unlocked reports as DRAFT", "Adds a watermark to exports until the month is locked.", prefs.draftWatermark)}
          <div class="settings-fields settings-select-row"><label class="settings-field"><span>Default export format</span><select class="input" data-report-pref="exportFormat">${["PDF", "Excel", "CSV"].map((format) => `<option ${prefs.exportFormat === format ? "selected" : ""}>${format}</option>`).join("")}</select></label><label class="settings-field"><span>Paper size</span><select class="input" data-report-pref="paperSize">${["A4", "Letter", "Legal"].map((size) => `<option ${prefs.paperSize === size ? "selected" : ""}>${size}</option>`).join("")}</select></label></div>
        </section>
        <section class="panel settings-card" id="lists"><div class="settings-card-head"><h2>Lists</h2><span>Used in dropdowns across the system</span></div><div class="settings-list-row"><strong>Booking sources</strong><div class="settings-chips">${chips(lists.bookingSources, "bookingSources")}</div></div><div class="settings-list-row"><strong>ID types</strong><div class="settings-chips">${chips(lists.idTypes, "idTypes")}</div></div><div class="settings-list-row settings-country-row"><div><strong>Countries and nationalities</strong><small>Standard country list used for nationality and residence dropdowns.</small></div><button class="btn sm" data-action="settings-countries">View list</button></div></section>
        <section class="panel settings-card" id="users-access"><div class="settings-card-head"><h2>Users and access</h2><span>Planned</span></div><div class="settings-user-table"><div class="settings-table-head"><span>User</span><span>Role</span><span>Last active</span><span>Status</span></div><div class="settings-user-row"><strong>You (demo)</strong><span>Manager</span><span>Today</span><span><b class="settings-signed-in">Signed in</b></span></div></div><p class="settings-info-banner">${icon("info", "sm")}Sign-in with roles (front desk, manager) and an audit trail of who changed what are planned for the next phase.</p></section>
        <section class="panel settings-card" id="data-backups"><div class="settings-card-head"><h2>Data and backups</h2><span>Import, export and reset</span></div><div class="settings-action-row"><div><strong>Import existing Excel records</strong><small>Import bookings, guests and daily or monthly records from a spreadsheet.</small></div><button class="btn" data-action="settings-import">Import Excel</button></div><input hidden id="settingsImportFile" type="file" accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"><div class="settings-action-row"><div><strong>Export all records</strong><small>Download a full backup of the local app data.</small></div><button class="btn" data-action="settings-export">Export backup</button></div><div class="settings-action-row"><div><strong>Reset sample data</strong><small>Reset the local demo to its original sample records.</small></div><button class="btn danger" data-action="settings-reset">Reset sample data</button></div></section>
      </div></div>`;
  }

  function toggle(key, title, description, checked) {
    return `<label class="settings-toggle-row"><span><strong>${title}</strong><small>${description}</small></span><input type="checkbox" data-report-pref="${key}" ${checked ? "checked" : ""}><i aria-hidden="true"></i></label>`;
  }

  function saveEstablishment(form) {
    const data = new FormData(form), name = String(data.get("name") || "").trim();
    if (!name) { ctx.toast("Enter an establishment name."); return; }
    state.name = name;
    state.dotSettings = {
      ...(state.dotSettings || {}),
      contactPerson: String(data.get("contactPerson") || "").trim(),
      address: String(data.get("address") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      email: String(data.get("email") || "").trim(),
      accreditationNo: String(data.get("accreditationNo") || "").trim(),
      category: String(data.get("category") || ""),
    };
    ctx.save(); ctx.render(); ctx.toast("Establishment settings saved.");
  }

  function discardEstablishment() { ctx.render(); }

  function updateReportPref(input) {
    const prefs = reportPrefs(), key = input.dataset.reportPref;
    if (input.type === "checkbox") prefs[key] = input.checked;
    else prefs[key] = input.value;
    ctx.save();
  }

  function editListItem(type, index) {
    const items = customLists()[type];
    if (!items) return;
    const current = index === undefined ? "" : items[index];
    ctx.show(`<div class="dlg-head"><h2>${current ? "Edit list item" : "Add list item"}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><form id="settingsListForm" data-list="${type}" data-index="${index ?? ""}"><label class="fl" for="settingsListValue">Name</label><input class="input" id="settingsListValue" name="value" maxlength="40" value="${esc(current)}" required><div class="dlg-actions"><button class="btn" type="button" data-action="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
  }

  function saveListItem(form) {
    const data = new FormData(form), type = form.dataset.list, index = form.dataset.index;
    const value = String(data.get("value") || "").trim(), list = customLists()[type];
    if (!list || !value) return;
    if (list.some((item, i) => item.toLowerCase() === value.toLowerCase() && String(i) !== index)) { ctx.toast("That item is already in the list."); return; }
    if (index === "") list.push(value); else list[Number(index)] = value;
    ctx.save(); ctx.closeModal(); ctx.render(); ctx.toast("List updated.");
  }

  function removeListItem(type, index) {
    const list = customLists()[type];
    if (!list || list.length < 2) { ctx.toast("Keep at least one item in the list."); return; }
    list.splice(Number(index), 1); ctx.save(); ctx.render();
  }

  function showCountries() {
    ctx.show(`<div class="dlg-head"><h2 id="dlgTitle">Countries and nationalities</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>Standard country list used for nationality and residence.</span></p><div class="settings-country-list">${countries.map((country) => `<span>${esc(country)}</span>`).join("")}</div><div class="dlg-actions"><button class="btn primary" data-action="close">Done</button></div>`);
  }

  function exportBackup() {
    const payload = { app: "Paurido Inn", version: 1, exportedAt: new Date().toISOString(), data: state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = `paurido-backup-${ui.today}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ctx.toast("Backup downloaded.");
  }

  const importFields = {
    bookings: [
      ["bookingId", "Booking ID", false, ["booking id", "id", "reference"]], ["guest", "Guest name", true, ["guest", "guest name", "name", "lead guest"]],
      ["room", "Room number", true, ["room", "room number"]], ["checkIn", "Check-in date", true, ["check in", "check-in", "arrival", "start"]],
      ["checkOut", "Check-out date", true, ["check out", "check-out", "departure", "end"]], ["nationality", "Nationality", false, ["nationality", "nation"]],
      ["residence", "Country of residence", false, ["residence", "country of residence"]], ["female", "Female guests", false, ["female", "female guests"]],
      ["male", "Male guests", false, ["male", "male guests"]], ["rate", "Nightly rate", false, ["rate", "daily rate", "nightly rate"]],
      ["deposit", "Deposit", false, ["deposit"]], ["status", "Status", false, ["status"]], ["phone", "Contact number", false, ["phone", "contact number"]],
    ],
    daily: [
      ["date", "Date", true, ["date", "record date"]], ["arrivals", "Arrivals", true, ["arrivals", "arrival guests"]],
      ["departures", "Departures", true, ["departures", "departure guests"]], ["guestNights", "Guest nights", true, ["guest nights"]],
      ["occupiedRooms", "Occupied rooms", true, ["occupied rooms", "room nights"]], ["revenue", "Room revenue", true, ["room revenue", "revenue"]],
      ["otherCharges", "Other charges", false, ["other charges", "other revenue"]],
    ],
    monthly: [
      ["date", "Date", true, ["date", "record date"]], ["arrivals", "Arrivals", true, ["arrivals", "arrival guests"]],
      ["departures", "Departures", true, ["departures", "departure guests"]], ["guestNights", "Guest nights", true, ["guest nights"]],
      ["occupiedRooms", "Occupied rooms", true, ["occupied rooms", "room nights"]], ["revenue", "Room revenue", true, ["room revenue", "revenue"]],
      ["otherCharges", "Other charges", false, ["other charges", "other revenue"]],
    ],
  };
  function chooseImport() {
    ui.importWizard = { step: 1, file: null, fileName: "", headers: [], rows: [], categories: { bookings: true, daily: true, monthly: true }, mapping: {}, error: "" };
    renderImportWizard();
  }
  function browseImport() { $("#settingsWizardFile")?.click(); }
  function csvRows(text) {
    const rows = []; let row = [], cell = "", quoted = false;
    text = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) { row.push(cell); cell = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) { if (cell || row.length) rows.push([...row, cell]); row = []; cell = ""; if (char === "\r" && text[i + 1] === "\n") i++; }
      else cell += char;
    }
    if (cell || row.length) rows.push([...row, cell]);
    return rows;
  }
  async function unzipTextFiles(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(buffer);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error("This Excel workbook is not a valid .xlsx file.");
    const count = view.getUint16(end + 10, true); let offset = view.getUint32(end + 16, true); const files = new Map();
    for (let i = 0; i < count; i++) {
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("Could not read the Excel workbook directory.");
      const method = view.getUint16(offset + 10, true), compressedSize = view.getUint32(offset + 20, true), nameLength = view.getUint16(offset + 28, true), extraLength = view.getUint16(offset + 30, true), commentLength = view.getUint16(offset + 32, true), localOffset = view.getUint32(offset + 42, true);
      const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLength));
      if (name.endsWith("/") || !/\.xml$|\.rels$/.test(name)) { offset += 46 + nameLength + extraLength + commentLength; continue; }
      const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true), dataStart = localOffset + 30 + localNameLength + localExtraLength;
      let data = bytes.slice(dataStart, dataStart + compressedSize);
      if (method === 8) {
        if (!window.DecompressionStream) throw new Error("This browser cannot open compressed Excel files. Save the sheet as CSV and import that instead.");
        data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
      } else if (method !== 0) throw new Error("This Excel compression type is not supported.");
      files.set(name, new TextDecoder().decode(data));
      offset += 46 + nameLength + extraLength + commentLength;
    }
    return files;
  }
  function xlsxRows(files) {
    const parse = (name) => files.has(name) ? new DOMParser().parseFromString(files.get(name), "application/xml") : null;
    const workbook = parse("xl/workbook.xml"), rels = parse("xl/_rels/workbook.xml.rels");
    const byLocalName = (root, name) => [...(root?.getElementsByTagNameNS("*", name) || [])];
    const firstSheet = byLocalName(workbook, "sheet")[0], relationId = firstSheet?.getAttribute("r:id") || firstSheet?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const relation = byLocalName(rels, "Relationship").find((node) => node.getAttribute("Id") === relationId);
    const target = relation?.getAttribute("Target") || "worksheets/sheet1.xml";
    const sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\.\//, "")}`;
    const sheet = parse(sheetPath) || parse("xl/worksheets/sheet1.xml");
    if (!sheet) throw new Error("The workbook does not contain a readable worksheet.");
    const sharedDoc = parse("xl/sharedStrings.xml"), shared = byLocalName(sharedDoc, "si").map((item) => byLocalName(item, "t").map((node) => node.textContent).join(""));
    const rows = byLocalName(sheet, "row").map((rowNode) => {
      const result = [];
      byLocalName(rowNode, "c").forEach((cell) => {
        const ref = cell.getAttribute("r") || "A1", letters = ref.match(/[A-Z]+/i)?.[0] || "A";
        const index = [...letters.toUpperCase()].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0) - 1;
        const value = byLocalName(cell, "v")[0]?.textContent || "";
        result[index] = cell.getAttribute("t") === "s" ? (shared[Number(value)] || "") : cell.getAttribute("t") === "inlineStr" ? byLocalName(cell, "t").map((node) => node.textContent).join("") : value;
      });
      return result.map((value) => value ?? "");
    });
    return rows;
  }
  function legacyXmlRows(text) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const nodes = (root, name) => [...(root?.getElementsByTagNameNS("*", name) || [])];
    const worksheet = nodes(doc, "Worksheet")[0];
    if (!worksheet) throw new Error("This legacy .xls file is not readable here. Save it as .xlsx or .csv and import it again.");
    return nodes(worksheet, "Row").map((row) => nodes(row, "Cell").map((cell) => nodes(cell, "Data")[0]?.textContent || ""));
  }
  function importFieldKey(category, field) { return `${category}.${field}`; }
  function guessColumn(category, field, headers) {
    const meta = importFields[category].find(([key]) => key === field);
    const normalize = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const aliases = meta?.[3] || [];
    const index = headers.findIndex((header) => aliases.some((alias) => normalize(header) === normalize(alias)));
    return index < 0 ? "" : String(index);
  }
  function importColumnSelect(category, [field, label, required]) {
    const key = importFieldKey(category, field), selected = ui.importWizard.mapping[key] ?? guessColumn(category, field, ui.importWizard.headers);
    const options = [`<option value="">${required ? "Select a column" : "Skip this field"}</option>`, ...ui.importWizard.headers.map((header, index) => `<option value="${index}" ${String(index) === String(selected) ? "selected" : ""}>${esc(header || `Column ${index + 1}`)}</option>`)].join("");
    return `<label class="import-map-row"><span>${esc(label)}${required ? `<b>*</b>` : ""}</span><select class="input" data-import-map="${key}">${options}</select></label>`;
  }
  function selectedImportCategories() { return Object.entries(ui.importWizard.categories).filter(([, enabled]) => enabled).map(([category]) => category); }
  function importStepHeader(step) {
    const labels = ["Upload", "Match columns", "Review"];
    return `<div class="import-steps">${labels.map((label, index) => `<div class="import-step ${step === index + 1 ? "active" : step > index + 1 ? "done" : ""}"><b>${step > index + 1 ? icon("check", "sm") : index + 1}</b><span>${label}</span></div>${index < labels.length - 1 ? `<i class="import-step-line ${step > index + 1 ? "done" : ""}"></i>` : ""}`).join("")}</div>`;
  }
  function renderImportWizard() {
    const wizard = ui.importWizard;
    if (!wizard) return;
    const step = wizard.step, selected = selectedImportCategories();
    let content = "";
    if (step === 1) content = `<div class="import-intro"><strong>Bring in your existing spreadsheets</strong><span>Records are checked for duplicates and overlapping dates before anything is saved.</span></div>${importStepHeader(step)}<div class="import-dropzone" role="button" tabindex="0" data-action="settings-import-browse"><strong>${wizard.fileName ? esc(wizard.fileName) : "Drop an Excel file here"}</strong><span>${wizard.fileName ? `${wizard.rows.length} rows detected` : "Supports .xlsx, .xls and .csv files"}</span><span class="btn sm">Browse files</span></div><input hidden id="settingsWizardFile" type="file" accept=".xlsx,.xls,.csv,.json"><div class="import-categories"><strong>What to import</strong>${[["bookings", "Bookings and guests"], ["daily", "Daily records"], ["monthly", "Monthly records"]].map(([key, label]) => `<label><input type="checkbox" data-import-category="${key}" ${wizard.categories[key] ? "checked" : ""}><span>${label}</span></label>`).join("")}</div><button class="import-template-link" data-action="settings-import-template">Not sure how to prepare your file? Download the import template.</button>${wizard.error ? `<p class="import-error">${esc(wizard.error)}</p>` : ""}`;
    if (step === 2) content = `<div class="import-intro"><strong>Match your spreadsheet columns</strong><span>Required fields are marked with an asterisk. We matched likely column names automatically.</span></div>${importStepHeader(step)}<div class="import-file-tag">${icon("info", "sm")}${esc(wizard.fileName)}</div><div class="import-mapping-list">${selected.map((category) => `<section><h3>${category === "bookings" ? "Bookings and guests" : category === "daily" ? "Daily records" : "Monthly records"}</h3>${importFields[category].map((field) => importColumnSelect(category, field)).join("")}</section>`).join("")}</div>${wizard.error ? `<p class="import-error">${esc(wizard.error)}</p>` : ""}`;
    if (step === 3) {
      const preview = prepareImport(); wizard.preview = preview;
      const examples = [...preview.bookings.slice(0, 2).map((booking) => `Booking BK-${booking.id}: ${booking.name} · Room ${booking.room} · ${booking.start} to ${booking.end}`), ...preview.daily.slice(0, 2).map((record) => `Daily record: ${record.date} · ${record.guestNights} guest nights · ${money(record.revenue)}`), ...preview.monthly.slice(0, 2).map((record) => `Monthly record: ${record.date} · ${record.guestNights} guest nights · ${money(record.revenue)}`)];
      content = `<div class="import-intro"><strong>Review before importing</strong><span>Nothing is saved until you confirm. Duplicate and conflicting rows are skipped.</span></div>${importStepHeader(step)}<div class="import-review-stats">${[["Bookings", preview.bookings.length], ["Guests", preview.guests.length], ["Daily records", preview.daily.length], ["Monthly records", preview.monthly.length], ["Skipped", preview.skipped]].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("")}</div><div class="import-review-list">${examples.map((message) => `<p class="ok">${esc(message)}</p>`).join("")}${preview.messages.length ? preview.messages.slice(0, 5).map((message) => `<p>${esc(message)}</p>`).join("") : `<p class="ok">No duplicates or conflicts found.</p>`}${preview.messages.length > 5 ? `<p>And ${preview.messages.length - 5} more rows with issues.</p>` : ""}</div>${wizard.error ? `<p class="import-error">${esc(wizard.error)}</p>` : ""}`;
    }
    const footer = `<div class="import-dialog-actions"><button class="btn" data-action="settings-import-cancel">Cancel</button><span></span>${step > 1 ? `<button class="btn" data-action="settings-import-back">Back</button>` : ""}<button class="btn primary" data-action="${step === 3 ? "settings-import-commit" : "settings-import-next"}" ${step === 1 && (!wizard.file || !!wizard.error || !selected.length) || step === 2 && !mappingValid() || step === 3 && !wizard.preview?.total ? "disabled" : ""}>${step === 3 ? "Import records" : "Next"}</button></div>`;
    ctx.show(`<div class="settings-import-dialog"><div class="dlg-head"><h2>Import Excel records</h2><span class="import-step-badge">Step ${step} of 3</span><button class="icon-btn" data-action="settings-import-cancel" aria-label="Close">${icon("close", "sm")}</button></div>${content}${footer}</div>`);
    ctx.$("#modal").classList.add("settings-import-modal");
  }
  function mappingValid() {
    const wizard = ui.importWizard;
    return selectedImportCategories().every((category) => importFields[category].filter(([, , required]) => required).every(([field]) => wizard.mapping[importFieldKey(category, field)] ?? guessColumn(category, field, wizard.headers)));
  }
  async function importFile(file) {
    if (!file || !ui.importWizard) return;
    const wizard = ui.importWizard; wizard.file = file; wizard.fileName = file.name; wizard.error = "";
    try {
      const extension = file.name.toLowerCase().split(".").pop();
      if (extension === "json") {
        const parsed = JSON.parse(await file.text()), data = parsed.data || parsed;
        if (!Array.isArray(data.rooms) || !Array.isArray(data.bookings)) throw new Error("Select a valid Paurido backup or a spreadsheet file.");
        ui.pendingBackupImport = data;
        ctx.show(`<div class="dlg-head"><h2>Import backup?</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>This replaces the current local records with the selected backup.</span></p><div class="dlg-actions"><button class="btn" data-action="settings-import-cancel">Cancel</button><button class="btn primary" data-action="settings-import-confirm">Import backup</button></div>`);
        return;
      }
      const rawRows = extension === "csv" ? csvRows(await file.text()) : extension === "xlsx" ? xlsxRows(await unzipTextFiles(await file.arrayBuffer())) : extension === "xls" ? legacyXmlRows(await file.text()) : (() => { throw new Error("Choose an .xlsx, .xls or .csv spreadsheet."); })();
      wizard.headers = (rawRows.shift() || []).map((header, index) => String(header || `Column ${index + 1}`).trim());
      wizard.rows = rawRows.filter((row) => row.some((value) => String(value ?? "").trim()));
      if (!wizard.headers.length || !wizard.rows.length) throw new Error("The selected spreadsheet has no data rows.");
      wizard.mapping = {};
      wizard.step = 1;
    } catch (error) { wizard.error = error?.message || "We could not read this file."; }
    renderImportWizard();
  }
  function setImportCategory(input) {
    ui.importWizard.categories[input.dataset.importCategory] = input.checked;
    ui.importWizard.error = "";
    const next = $(".import-dialog-actions [data-action='settings-import-next']");
    if (next) next.disabled = !ui.importWizard.file || !!ui.importWizard.error || !selectedImportCategories().length;
  }
  function setImportMapping(select) {
    ui.importWizard.mapping[select.dataset.importMap] = select.value;
    ui.importWizard.error = "";
    const next = $(".import-dialog-actions [data-action='settings-import-next']");
    if (next) next.disabled = !mappingValid();
  }
  function nextImportStep() {
    const wizard = ui.importWizard;
    if (wizard.step === 1) { if (!wizard.file) wizard.error = "Choose a spreadsheet before continuing."; else if (!selectedImportCategories().length) wizard.error = "Select at least one record type to import."; else wizard.step = 2; }
    else if (wizard.step === 2) { if (!mappingValid()) wizard.error = "Match all required columns to continue."; else { wizard.error = ""; wizard.step = 3; } }
    renderImportWizard();
  }
  function backImportStep() { ui.importWizard.step = Math.max(1, ui.importWizard.step - 1); ui.importWizard.error = ""; renderImportWizard(); }
  function cancelImport() { ui.importWizard = null; ui.pendingBackupImport = null; ctx.closeModal(); }
  function parseImportDate(value) {
    const source = String(value ?? "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(source)) return source;
    const mdy = source.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
    const serial = Number(source);
    if (Number.isFinite(serial) && serial > 20000 && serial < 80000) return new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 10);
    const date = new Date(source);
    return Number.isNaN(date.getTime()) ? "" : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).toISOString().slice(0, 10);
  }
  function mappedValue(row, category, field) {
    const rawIndex = ui.importWizard.mapping[importFieldKey(category, field)] ?? guessColumn(category, field, ui.importWizard.headers);
    return rawIndex === "" || rawIndex == null ? "" : row[Number(rawIndex)] ?? "";
  }
  function prepareImport() {
    const out = { bookings: [], guests: [], daily: [], monthly: [], skipped: 0, messages: [], total: 0 };
    const selected = selectedImportCategories(), candidateBookings = state.bookings.filter((booking) => booking.status !== "Cancelled").map((booking) => ({ room: booking.room, start: booking.actualIn || booking.start, end: booking.actualOut || booking.end, id: booking.id, name: booking.name }));
    const existingDaily = new Set(state.dailyRecords.map((record) => record.date));
    const appendDaily = (row, category) => {
      const date = parseImportDate(mappedValue(row, category, "date"));
      if (!date) { out.skipped++; out.messages.push("A daily record row has an invalid date and will be skipped."); return; }
      if (existingDaily.has(date) || out.daily.some((record) => record.date === date) || out.monthly.some((record) => record.date === date)) { out.skipped++; out.messages.push(`A record for ${date} already exists and will be skipped.`); return; }
      const record = { date, arrivalGuests: +mappedValue(row, category, "arrivals") || 0, departureGuests: +mappedValue(row, category, "departures") || 0, guestNights: +mappedValue(row, category, "guestNights") || 0, occupiedRooms: +mappedValue(row, category, "occupiedRooms") || 0, revenue: +String(mappedValue(row, category, "revenue") || 0).replace(/[^\d.-]/g, "") || 0, otherCharges: +String(mappedValue(row, category, "otherCharges") || 0).replace(/[^\d.-]/g, "") || 0, roomTotal: state.rooms.length, arrivals: [], departures: [], stays: [], comingUp: [], roomStatuses: { Occupied: 0, Reserved: 0, Available: state.rooms.length, Maintenance: 0 } };
      out[category].push(record);
    };
    const kindIndex = ui.importWizard.headers.findIndex((header) => String(header).toLowerCase().replace(/[^a-z]+/g, " ").trim() === "record type");
    ui.importWizard.rows.forEach((row, index) => {
      const kind = kindIndex < 0 ? "" : String(row[kindIndex] || "").toLowerCase();
      const isBookingRow = !kind || /booking|guest/.test(kind), isDailyRow = !kind || /daily/.test(kind), isMonthlyRow = !kind || /monthly/.test(kind);
      if (selected.includes("bookings") && isBookingRow) {
        const name = String(mappedValue(row, "bookings", "guest")).trim(), room = Number(mappedValue(row, "bookings", "room")), start = parseImportDate(mappedValue(row, "bookings", "checkIn")), end = parseImportDate(mappedValue(row, "bookings", "checkOut"));
        if (name && Number.isInteger(room) && start && end && end > start && state.rooms.some((item) => item.id === room)) {
          const sourceId = String(mappedValue(row, "bookings", "bookingId")).replace(/\D/g, ""), id = sourceId ? Number(sourceId) : Math.max(1000, ...state.bookings.map((booking) => booking.id)) + index + 1;
          const duplicate = state.bookings.some((booking) => booking.id === id || (booking.name.toLowerCase() === name.toLowerCase() && booking.room === room && booking.start === start && booking.end === end)) || out.bookings.some((booking) => booking.id === id);
          const overlap = candidateBookings.some((booking) => booking.room === room && start < booking.end && end > booking.start);
          if (duplicate || overlap) { out.skipped++; out.messages.push(`${name}, Room ${room} (${start}), duplicates or overlaps an existing booking.`); }
          else {
            const roomInfo = state.rooms.find((item) => item.id === room), statusText = String(mappedValue(row, "bookings", "status") || "Reserved").trim();
            const status = ["Reserved", "Checked-in", "Checked-out", "Cancelled"].find((value) => value.toLowerCase() === statusText.toLowerCase()) || "Reserved";
            const booking = { id, name, room, start, end, nation: String(mappedValue(row, "bookings", "nationality") || "Not provided").trim(), residence: String(mappedValue(row, "bookings", "residence") || "Not provided").trim(), female: +mappedValue(row, "bookings", "female") || 0, male: +mappedValue(row, "bookings", "male") || 0, rate: +String(mappedValue(row, "bookings", "rate") || roomInfo.rate).replace(/[^\d.-]/g, "") || roomInfo.rate, deposit: +String(mappedValue(row, "bookings", "deposit") || 0).replace(/[^\d.-]/g, "") || 0, status };
            if (status === "Checked-in") booking.actualIn = start;
            if (status === "Checked-out") { booking.actualIn = start; booking.actualOut = end; }
            out.bookings.push(booking); if (status !== "Cancelled") candidateBookings.push({ room, start, end, id, name });
            if (selected.includes("bookings") && !state.guests.some((guest) => guest.name.toLowerCase() === name.toLowerCase()) && !out.guests.some((guest) => guest.name.toLowerCase() === name.toLowerCase())) out.guests.push({ id: Date.now() + index, name, sex: "", birthDate: "", age: "", phone: String(mappedValue(row, "bookings", "phone") || "").trim(), email: "", nation: booking.nation, residence: booking.residence, province: "", idType: "", idNumber: "", notes: "", female: 0, male: 0, createdAt: ui.today });
          }
        } else { out.skipped++; out.messages.push(`Row ${index + 2} is missing a guest, valid room or valid stay dates.`); }
      }
      if (selected.includes("daily") && isDailyRow) appendDaily(row, "daily");
      else if (selected.includes("monthly") && isMonthlyRow) appendDaily(row, "monthly");
    });
    out.total = out.bookings.length + out.guests.length + out.daily.length + out.monthly.length;
    return out;
  }
  function importTemplate() {
    const rows = ["Record type,Booking ID,Guest name,Room,Check-in date,Check-out date,Nationality,Country of residence,Female guests,Male guests,Nightly rate,Deposit,Status,Date,Arrivals,Departures,Guest nights,Occupied rooms,Room revenue,Other charges", "Booking,BK-1005,Sample Guest,1,2026-12-08,2026-12-09,Filipino,Philippines,1,0,2500,0,Reserved,,,,,,,", "Daily,,,,,,,,,,,,,2026-12-07,0,0,0,0,0,0", "Monthly,,,,,,,,,,,,,2026-12-08,0,0,0,0,0,0"];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" })), link = document.createElement("a");
    link.href = url; link.download = "paurido-import-template.csv"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function commitImport() {
    const preview = ui.importWizard?.preview || prepareImport();
    if (!preview.total) return;
    state.bookings.push(...preview.bookings); state.guests.push(...preview.guests); state.dailyRecords.push(...preview.daily, ...preview.monthly);
    state.dailyRecords.sort((a, b) => b.date.localeCompare(a.date));
    ctx.save(); ui.importWizard = null; ctx.closeModal(); ctx.render(); ctx.toast(`Imported ${preview.total} records; skipped ${preview.skipped}.`);
  }

  function confirmImport() {
    const data = ui.pendingBackupImport;
    if (!data) return;
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, data);
    ui.pendingBackupImport = null;
    ctx.save(); ctx.closeModal(); ctx.render(); ctx.toast("Backup imported.");
  }

  function confirmReset() {
    ctx.show(`<div class="settings-reset-dialog"><div class="dlg-head"><h2>Reset sample data?</h2><span class="settings-irreversible">Cannot be undone</span><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><div class="settings-reset-intro"><strong>Restore the original demo records</strong><span>Use this for demos and training, not on real records.</span></div><section class="settings-reset-summary"><h3>What will happen</h3><ul><li class="remove">${icon("close", "sm")}<span>Bookings, guests, rates and saved reports you added or changed are removed.</span></li><li>${icon("arrow-left", "sm")}<span>The four sample bookings and original room inventory are restored.</span></li><li>${icon("arrow-left", "sm")}<span>Room rates return to ₱2,500, ₱3,500 and ₱5,000.</span></li></ul></section><p class="settings-reset-warning">${icon("alert", "sm")}<span>This cannot be undone. Export a backup first if you want to keep your records.</span></p><label class="settings-reset-confirm"><input id="resetAcknowledge" type="checkbox"><span>I understand this will remove my changes.</span></label><div class="settings-reset-actions"><button class="btn" data-action="close">Cancel</button><button class="btn danger" id="confirmSampleReset" data-action="settings-reset-confirm" disabled>Reset sample data</button></div></div>`);
    ctx.$("#modal").classList.add("settings-reset-modal");
  }

  function resetData() {
    if (!$("#resetAcknowledge")?.checked) return;
    localStorage.removeItem("paurido-v2");
    location.reload();
  }

  function handleSettingsNav(event) {
    const link = event.target.closest("[data-settings-nav]");
    if (!link) return false;
    event.preventDefault();
    $(".settings-nav a.active")?.classList.remove("active");
    link.classList.add("active");
    document.getElementById(link.dataset.settingsNav)?.scrollIntoView({ behavior: "smooth", block: "start" });
    return true;
  }

  function bindSettingsNav() { $(".settings-nav")?.addEventListener("click", handleSettingsNav); }
  return { settingsView, saveEstablishment, discardEstablishment, updateReportPref, editListItem, saveListItem, removeListItem, showCountries, exportBackup, chooseImport, browseImport, importFile, setImportCategory, setImportMapping, nextImportStep, backImportStep, cancelImport, importTemplate, commitImport, confirmImport, confirmReset, resetData, bindSettingsNav };
}
