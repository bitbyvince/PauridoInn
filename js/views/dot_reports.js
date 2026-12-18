/* DOT report preview, validation checklist, and exports. */
export function createDotReports(ctx) {
  const { state, ui, daily, money, esc, icon } = ctx;

  const daysInMonth = (month) => new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  const monthLabel = (month = ui.month) => `${ctx.MONTH_FULL[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}`;
  const settings = () => (state.dotSettings ||= { accreditationNo: "", category: "", contactPerson: "", address: "" });
  function periodData(month = ui.month) {
    const count = daysInMonth(month);
    const maxDate = month < ui.today.slice(0, 7) ? `${month}-${String(count).padStart(2, "0")}` : month > ui.today.slice(0, 7) ? `${month}-00` : ui.today;
    const rows = Array.from({ length: count }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, "0")}`;
      const saved = state.dailyRecords.find((record) => record.date === date);
      const data = saved || daily(date);
      return {
        date,
        saved: !!saved,
        arrivals: +(data.arrivalGuests ?? data[1] ?? 0),
        departures: +(data.departureGuests ?? data[2] ?? 0),
        guestNights: +(data.guestNights ?? data[3] ?? 0),
        occupiedRooms: +(data.occupiedRooms ?? data[4] ?? 0),
        roomRevenue: +(data.revenue ?? data[5] ?? 0),
        revenue: +(data.revenue ?? data[5] ?? 0) + +(data.otherCharges || 0),
      };
    });
    const recordedRows = rows.filter((row) => row.date <= maxDate);
    const sum = (key) => recordedRows.reduce((total, row) => total + row[key], 0);
    const savedCount = rows.filter((row) => row.saved).length;
    const maintenanceRooms = state.rooms.filter((room) => room.maintenance).length;
    const roomsInService = Math.max(0, state.rooms.length - maintenanceRooms);
    const occupiedRoomNights = sum("occupiedRooms");
    const guestNights = sum("guestNights");
    const arrivals = sum("arrivals");
    const availableRoomNights = state.rooms.length * count;
    const serviceRoomNights = roomsInService * count;
    return {
      count, rows, maxDate, savedCount, maintenanceRooms, roomsInService,
      occupiedRoomNights, guestNights, arrivals,
      occupancy: availableRoomNights ? 100 * occupiedRoomNights / availableRoomNights : 0,
      occupancyInService: serviceRoomNights ? 100 * occupiedRoomNights / serviceRoomNights : 0,
      guestNightsPerArrival: arrivals ? guestNights / arrivals : 0,
      personsPerOccupiedRoom: occupiedRoomNights ? guestNights / occupiedRoomNights : 0,
      revenue: sum("revenue"),
      locked: !!state.monthCloses?.[month]?.locked,
    };
  }
  function setMonth(delta) {
    const date = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7) - 1 + Number(delta), 1);
    ui.month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    ctx.render();
  }
  function row(label, value, basis, options = {}) {
    return `<tr><td>${label}</td><td class="dot-value ${options.muted ? "muted" : ""}">${value}</td><td>${basis}</td></tr>`;
  }
  function dae1bData(data) {
    const arrivals = [];
    data.rows.filter((row) => row.date <= data.maxDate).forEach((row) => {
      const record = state.dailyRecords.find((item) => item.date === row.date);
      const hasSnapshotArrivals = Array.isArray(record?.arrivals) && (record.arrivals.length > 0 || row.arrivals === 0);
      const dayArrivals = hasSnapshotArrivals
        ? record.arrivals
        : state.bookings.filter((booking) => booking.actualIn === row.date && booking.status !== "Cancelled");
      dayArrivals.forEach((booking) => arrivals.push(booking));
    });
    const personCount = (booking) => {
      const female = +booking.female || 0;
      const male = +booking.male || 0;
      const count = female + male;
      return count || (Number.isFinite(ctx.guests(booking)) && ctx.guests(booking) > 0 ? ctx.guests(booking) : 1);
    };
    const stayNights = (booking) => Math.max(0, Math.round((new Date(booking.end) - new Date(booking.start)) / 86400000));
    const grouped = (field) => {
      const map = new Map();
      state.bookings.forEach((booking) => map.set(booking[field] || "Not recorded", map.get(booking[field] || "Not recorded") || { arrivals: 0, guestNights: 0, female: 0, male: 0 }));
      arrivals.forEach((booking) => {
        const key = booking[field] || "Not recorded";
        const item = map.get(key) || { arrivals: 0, guestNights: 0, female: 0, male: 0 };
        item.arrivals += personCount(booking);
        item.guestNights += personCount(booking) * stayNights(booking);
        item.female += +booking.female || 0;
        item.male += +booking.male || 0;
        map.set(key, item);
      });
      const totalArrivals = arrivals.reduce((n, booking) => n + personCount(booking), 0);
      const values = [...map.entries()].map(([label, item]) => ({
        label,
        ...item,
        share: totalArrivals ? 100 * item.arrivals / totalArrivals : 0,
      }));
      values.sort((a, b) => b.arrivals - a.arrivals || a.label.localeCompare(b.label));
      return {
        rows: values,
        total: values.reduce((sum, item) => ({
          arrivals: sum.arrivals + item.arrivals,
          guestNights: sum.guestNights + item.guestNights,
          female: sum.female + item.female,
          male: sum.male + item.male,
        }), { arrivals: 0, guestNights: 0, female: 0, male: 0 }),
      };
    };
    return { arrivals, residence: grouped("residence"), nationality: grouped("nation") };
  }
  function dae1bTable(title, label, report) {
    const rows = report.rows.map((item) => `<tr><td>${esc(item.label)}</td><td>${item.arrivals}</td><td>${item.guestNights}</td><td>${item.female}</td><td>${item.male}</td><td>${item.share.toFixed(1)}%</td></tr>`).join("");
    return `<section class="dae1b-section"><h3>${title}</h3><div class="table-wrap"><table class="dot-demographic-table"><thead><tr><th>${label}</th><th>Arrivals</th><th>Guest nights</th><th>Female arrivals</th><th>Male arrivals</th><th>Share</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="dot-empty-row">No arrivals recorded for this period.</td></tr>`}<tr class="dot-demographic-total"><td>Total</td><td>${report.total.arrivals}</td><td>${report.total.guestNights}</td><td>${report.total.female}</td><td>${report.total.male}</td><td>${report.total.arrivals ? "100.0%" : "0.0%"}</td></tr></tbody></table></div></section>`;
  }
  function monthlyDotTable(data) {
    const rows = data.rows.map((row) => {
      const percent = state.rooms.length ? `${(100 * row.occupiedRooms / state.rooms.length).toFixed(1).replace(/\.0$/, "")}%` : "0%";
      const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(`${row.date}T12:00:00`));
      return `<tr class="${row.date === ui.today ? "dot-monthly-today" : ""}"><td>${weekday}, ${+row.date.slice(8)} ${ctx.MON[+ui.month.slice(5, 7) - 1]}</td><td>${row.arrivals}</td><td>${row.departures}</td><td>${row.guestNights}</td><td>${row.occupiedRooms}</td><td>${percent}</td><td>${money(row.roomRevenue)}</td></tr>`;
    }).join("");
    const totals = data.rows.filter((row) => row.date <= data.maxDate).reduce((sum, row) => ({
      arrivals: sum.arrivals + row.arrivals,
      departures: sum.departures + row.departures,
      guestNights: sum.guestNights + row.guestNights,
      occupiedRooms: sum.occupiedRooms + row.occupiedRooms,
      revenue: sum.revenue + row.roomRevenue,
    }), { arrivals: 0, departures: 0, guestNights: 0, occupiedRooms: 0, revenue: 0 });
    const totalOccupancy = state.rooms.length * data.count ? 100 * totals.occupiedRooms / (state.rooms.length * data.count) : 0;
    const totalRow = `<tr class="dot-demographic-total"><td>Total</td><td>${totals.arrivals}</td><td>${totals.departures}</td><td>${totals.guestNights}</td><td>${totals.occupiedRooms}</td><td>${totalOccupancy.toFixed(2)}%</td><td>${money(totals.revenue)}</td></tr>`;
    return `<table class="dot-monthly-table"><thead><tr><th>Date</th><th>Arrivals</th><th>Departures</th><th>Guest nights</th><th>Occupied rooms</th><th>Occupancy</th><th>Room revenue</th></tr></thead><tbody>${rows}${totalRow}</tbody></table>`;
  }
  function monthlyCarryoverCard() {
    const previousDate = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7) - 2, 1);
    const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
    const previousCarry = state.monthCloses?.[previousMonth]?.carryoverGuests ?? 0;
    const monthEnd = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7), 0).getDate();
    const lastDate = `${ui.month}-${String(monthEnd).padStart(2, "0")}`;
    const nextCarry = state.monthCloses?.[ui.month]?.carryoverGuests ?? state.bookings
      .filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= lastDate && (booking.actualOut || booking.end) > lastDate)
      .reduce((count, booking) => count + (ctx.guests(booking) || 0), 0);
    return `<section class="panel dot-side-card"><div class="dot-side-head"><h2>Carryover</h2><span>Guests in house at month-end</span></div><dl class="dot-summary-list"><div><dt>Carried in from ${ctx.MONTH_FULL[previousDate.getMonth()]}</dt><dd>${previousCarry} guests</dd></div><div><dt>Carrying over to ${ctx.MONTH_FULL[+ui.month.slice(5, 7) % 12]}</dt><dd>${nextCarry} guests</dd></div></dl></section>`;
  }
  function dotReportsView() {
    const data = periodData();
    const activeReport = ui.dotTab || "DAE2";
    const isDae1B = activeReport === "DAE-1B";
    const isMonthlyRecord = activeReport === "Monthly Record";
    const demographicData = isDae1B ? dae1bData(data) : null;
    const info = settings();
    const remaining = data.count - data.savedCount;
    const unsaved = data.rows.filter((row) => !row.saved);
    const unsavedRange = unsaved.length ? ` (${+unsaved[0].date.slice(8)}–${+unsaved.at(-1).date.slice(8)} ${ctx.MON[+ui.month.slice(5, 7) - 1]})` : "";
    const accreditationSet = !!String(info.accreditationNo || "").trim();
    const allSaved = data.savedCount === data.count;
    const maintenanceRoomIds = state.rooms.filter((room) => room.maintenance).map((room) => room.id);
    const checks = [
      { status: allSaved ? "passed" : "failed", icon: allSaved ? "check" : "close", title: allSaved ? "All daily records saved" : "Save the remaining daily records", detail: allSaved ? `${data.count} of ${data.count} days saved` : `${remaining} days left${unsavedRange}` },
      { status: "passed", icon: "check", title: "Maintenance room excluded", detail: maintenanceRoomIds.length ? `${maintenanceRoomIds.map((id) => `Room ${id}`).join(", ")} ${maintenanceRoomIds.length === 1 ? "is" : "are"} not counted as available` : "No room is under maintenance" },
      { status: accreditationSet ? "passed" : "warning", icon: accreditationSet ? "check" : "alert", title: accreditationSet ? "DOT accreditation no. set" : "DOT accreditation no. not set", detail: accreditationSet ? info.accreditationNo : "Add it in Settings" },
      { status: "warning", icon: "alert", title: "Official format not validated", detail: "See the notice above" },
      { status: data.locked ? "passed" : "pending", icon: data.locked ? "check" : "lock", title: data.locked ? `Locked ${monthLabel()}` : `Lock ${monthLabel()}`, detail: data.locked ? "Month is locked" : "After every day is saved" },
    ];
    const passed = checks.filter((check) => check.status === "passed").length;
    const table = isMonthlyRecord
      ? monthlyDotTable(data)
      : isDae1B
      ? `<div class="dae1b-report"><div class="dae1b-intro"><h2>Arrivals by residence and nationality</h2><p>Break down guests who arrived during ${monthLabel()} by country of residence and nationality.</p></div>${dae1bTable("By country of residence", "Country of residence", demographicData.residence)}${dae1bTable("By nationality", "Nationality", demographicData.nationality)}</div>`
      : `<table class="dot-indicator-table"><thead><tr><th>Indicator</th><th>Value</th><th>Basis</th></tr></thead><tbody>
      <tr class="dot-section-row"><td colspan="3">ESTABLISHMENT</td></tr>
      ${row("Establishment", esc(state.name), `<button class="dot-inline-link" data-action="dot-settings">Settings</button>`)}
      ${row("Reporting month", monthLabel(), "Reporting month in the header")}
      ${row("DOT accreditation no.", accreditationSet ? esc(info.accreditationNo) : "Not set", `<button class="dot-inline-link" data-action="dot-settings">Add it in Settings</button>`, { muted: !accreditationSet })}
      <tr class="dot-section-row"><td colspan="3">CAPACITY</td></tr>
      ${row("Rooms", state.rooms.length, "All rooms in the inventory")}
      ${row("Rooms in service", data.roomsInService, data.maintenanceRooms ? `Excludes Room ${state.rooms.find((room) => room.maintenance)?.id} (maintenance)` : "No rooms under maintenance")}
      <tr class="dot-section-row"><td colspan="3">ACTIVITY</td></tr>
      ${row("Arrivals", data.arrivals, "Guests checked in during the month")}
      ${row("Guest nights", data.guestNights, "Guests in the house each night")}
      ${row("Occupied room nights", data.occupiedRoomNights, "Occupied rooms each night")}
      <tr class="dot-section-row"><td colspan="3">RATES</td></tr>
      ${row("Occupancy", `${data.occupancy.toFixed(2)}%`, `Occupied room nights ÷ (${data.count} days × ${state.rooms.length} rooms)`)}
      ${row("Occupancy excl. maintenance", `${data.occupancyInService.toFixed(2)}%`, `Occupied room nights ÷ (${data.count} days × ${data.roomsInService} rooms)`)}
      ${row("Guest nights / arrivals (illustrative)", data.guestNightsPerArrival.toFixed(2), "Guest nights ÷ arrivals")}
      ${row("Persons per occupied room", data.personsPerOccupiedRoom.toFixed(2), "Guest nights ÷ occupied room nights")}
      </tbody></table>`;
    const statusCard = `<section class="panel dot-side-card"><h2>Report status</h2><dl class="dot-summary-list"><div><dt>Status</dt><dd>${data.locked ? "Locked" : "Draft"}</dd></div><div><dt>Period</dt><dd>1–${data.count} ${ctx.MON[+ui.month.slice(5, 7) - 1]} ${ui.month.slice(0, 4)}</dd></div><div><dt>Daily records saved</dt><dd>${data.savedCount} of ${data.count}</dd></div><div><dt>Month locked</dt><dd>${data.locked ? "Yes" : "No"}</dd></div></dl><a class="btn dot-full-btn" href="#/monthly" data-action="dot-monthly">Open Monthly Records</a></section>`;
    const checkCard = `<section class="panel dot-side-card"><div class="dot-side-head"><h2>Before you issue</h2><span>${passed} of ${checks.length}</span></div><ul class="dot-check-list">${checks.map((check) => `<li class="${check.status}">${icon(check.icon, "sm")}<div><strong>${check.title}</strong><small>${check.detail}</small>${check.title.includes("accreditation") && !accreditationSet ? `<button class="dot-inline-link" data-action="dot-settings">Add it in Settings</button>` : ""}${check.title.startsWith("Lock ") && !data.locked ? `<button class="dot-inline-link" data-action="dot-lock">Open month-end close</button>` : ""}</div></li>`).join("")}</ul></section>`;
    const detailsCard = `<section class="panel dot-side-card"><div class="dot-side-head"><h2>Establishment details</h2><span>From Settings</span></div><dl class="dot-summary-list"><div><dt>Name</dt><dd>${esc(state.name)}</dd></div><div><dt>DOT accreditation no.</dt><dd class="${accreditationSet ? "" : "muted"}">${accreditationSet ? esc(info.accreditationNo) : "Not set"}</dd></div><div><dt>Category</dt><dd class="${info.category ? "" : "muted"}">${esc(info.category || "Not set")}</dd></div><div><dt>Contact person</dt><dd class="${info.contactPerson ? "" : "muted"}">${esc(info.contactPerson || "Not set")}</dd></div></dl><button class="btn dot-full-btn" data-action="dot-settings">Edit in Settings</button></section>`;
    const issuedCard = `<section class="panel dot-side-card"><h2>Issued reports</h2><p class="dot-muted-note">No reports yet. Issued reports are saved here with the date and the person who locked the month.</p></section>`;
    const upcomingBooking = state.bookings.find((booking) => booking.status === "Reserved" && !booking.actualIn && booking.start > data.maxDate && booking.start.slice(0, 7) === ui.month);
    const aboutCard = `<section class="panel dot-side-card dot-about-card"><h2>About this report</h2><p>Arrivals are counted by each guest's country of residence. Guest nights count the booked stay nights for arrivals in the month.</p>${upcomingBooking ? `<p>${esc(upcomingBooking.residence || "This country")} shows zero until ${esc(upcomingBooking.name)} (BK-${upcomingBooking.id}) checks in on ${ctx.fmtShort(upcomingBooking.start)}.</p>` : ""}</section>`;
    const tabs = `<div class="dot-tabs"><div class="dot-report-tabs"><button class="${activeReport === "DAE2" ? "active" : ""}" data-action="dot-tab" data-tab="DAE2">DAE2</button><button class="${isDae1B ? "active" : ""}" data-action="dot-tab" data-tab="DAE-1B">DAE-1B</button><button class="${isMonthlyRecord ? "active" : ""}" data-action="dot-tab" data-tab="Monthly Record">Monthly Record</button></div></div>`;
    return `<div class="dot-report-view"><div class="dot-toolbar"><div class="dot-period"><button class="btn dot-period-arrow" data-action="dot-month" data-delta="-1" aria-label="Previous month">${icon("chevron-left", "sm")}</button><button class="btn dot-period-arrow" data-action="dot-month" data-delta="1" aria-label="Next month">${icon("chevron-right", "sm")}</button><span>DOT reports · ${monthLabel()}</span><span class="dot-draft-pill">${data.locked ? "Locked" : "Draft"}</span></div><div class="dot-toolbar-actions"><button class="btn" data-action="dot-print">Print</button><button class="btn" data-action="dot-export-csv">Export CSV</button><button class="btn" data-action="dot-export-excel">Export Excel</button><button class="btn primary" data-action="dot-download-pdf">Download PDF</button></div></div>
      <div class="dot-report-tabs-wrap">${tabs}</div><div class="dot-validation-banner">${icon("alert", "sm")}<strong>Needs validation</strong><span>Illustrative reporting preview. Official DOT format, classifications and formulas require validation.</span></div>
      <div class="dot-layout"><section class="panel dot-table-panel"><div class="dot-panel-head"><h2>${esc(activeReport)} · ${monthLabel()}</h2><span>${isMonthlyRecord ? `${data.locked ? "Locked" : "Draft"} · ${data.count} days` : `${data.locked ? "Locked" : "Draft"} · generated ${ctx.fmtShort(ui.today)} ${ui.today.slice(0, 4)}`}</span></div>${isDae1B ? table : `<div class="table-wrap">${table}</div>`}</section><aside class="dot-sidebar">${isDae1B ? aboutCard : ""}${statusCard}${isMonthlyRecord ? monthlyCarryoverCard() : ""}${checkCard}${detailsCard}${issuedCard}</aside></div></div>`;
  }
  function openSettings() {
    const info = settings();
    ctx.show(`<div class="dlg-head"><h2 id="dlgTitle">Establishment details</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>These details are used in DOT report exports.</span></p><div class="dot-settings-form"><label>DOT accreditation number<input class="input" id="dotAccreditation" value="${esc(info.accreditationNo)}" placeholder="Not set"></label><label>DOT category<input class="input" id="dotCategory" value="${esc(info.category)}" placeholder="Select or enter a category"></label><label>Contact person<input class="input" id="dotContact" value="${esc(info.contactPerson)}" placeholder="Optional"></label><label>Address<input class="input" id="dotAddress" value="${esc(info.address)}" placeholder="Optional"></label></div><div class="dlg-actions"><button class="btn" data-action="close">Cancel</button><div class="right"><button class="btn primary" data-action="dot-save-settings">Save details</button></div></div>`);
  }
  function saveSettings() {
    state.dotSettings = {
      ...(state.dotSettings || {}),
      accreditationNo: ctx.$("#dotAccreditation").value.trim(),
      category: ctx.$("#dotCategory").value.trim(),
      contactPerson: ctx.$("#dotContact").value.trim(),
      address: ctx.$("#dotAddress").value.trim(),
    };
    ctx.save(); ctx.closeModal(); ctx.render(); ctx.toast("Establishment details saved");
  }
  function exportCSV(excel = false) {
    const data = periodData();
    let rows;
    if (ui.dotTab === "Monthly Record") {
      const monthRows = data.rows.filter((row) => row.date <= data.maxDate);
      const totals = monthRows.reduce((sum, row) => ({
        arrivals: sum.arrivals + row.arrivals,
        departures: sum.departures + row.departures,
        guestNights: sum.guestNights + row.guestNights,
        occupiedRooms: sum.occupiedRooms + row.occupiedRooms,
        roomRevenue: sum.roomRevenue + row.roomRevenue,
      }), { arrivals: 0, departures: 0, guestNights: 0, occupiedRooms: 0, roomRevenue: 0 });
      rows = [["Date", "Arrivals", "Departures", "Guest nights", "Occupied rooms", "Occupancy", "Room revenue"],
        ...data.rows.map((row) => [row.date, row.arrivals, row.departures, row.guestNights, row.occupiedRooms, `${state.rooms.length ? (100 * row.occupiedRooms / state.rooms.length).toFixed(1) : "0.0"}%`, row.roomRevenue]),
        ["Total", totals.arrivals, totals.departures, totals.guestNights, totals.occupiedRooms, `${state.rooms.length * data.count ? (100 * totals.occupiedRooms / (state.rooms.length * data.count)).toFixed(2) : "0.00"}%`, totals.roomRevenue]];
    } else if (ui.dotTab === "DAE-1B") {
      const report = dae1bData(data);
      const groupRows = (title, group) => [
        [title, "Country", "Arrivals", "Guest nights", "Female arrivals", "Male arrivals", "Share"],
        ...group.rows.map((item) => [title, item.label, item.arrivals, item.guestNights, item.female, item.male, `${item.share.toFixed(1)}%`]),
        [title, "Total", group.total.arrivals, group.total.guestNights, group.total.female, group.total.male, group.total.arrivals ? "100.0%" : "0.0%"],
      ];
      rows = [groupRows("By country of residence", report.residence), groupRows("By nationality", report.nationality)].flat();
    } else rows = [
      ["Section", "Indicator", "Value", "Basis"],
      ["Establishment", "Establishment", state.name, "Settings"],
      ["Establishment", "Reporting month", monthLabel(), "Reporting month in the header"],
      ["Establishment", "DOT accreditation no.", settings().accreditationNo || "Not set", "Settings"],
      ["Capacity", "Rooms", state.rooms.length, "All rooms in the inventory"],
      ["Capacity", "Rooms in service", data.roomsInService, "Excludes rooms under maintenance"],
      ["Activity", "Arrivals", data.arrivals, "Guests checked in during the month"],
      ["Activity", "Guest nights", data.guestNights, "Guests in the house each night"],
      ["Activity", "Occupied room nights", data.occupiedRoomNights, "Occupied rooms each night"],
      ["Rates", "Occupancy", `${data.occupancy.toFixed(2)}%`, "Occupied room nights / available room nights"],
      ["Rates", "Occupancy excl. maintenance", `${data.occupancyInService.toFixed(2)}%`, "Occupied room nights / service room nights"],
      ["Rates", "Guest nights / arrivals", data.guestNightsPerArrival.toFixed(2), "Illustrative"],
      ["Rates", "Persons per occupied room", data.personsPerOccupiedRoom.toFixed(2), "Guest nights / occupied room nights"],
    ];
    const content = `${excel ? "\uFEFF" : ""}${rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `DOT-${ui.dotTab || "DAE2"}-${ui.month}${excel ? "-excel" : ""}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function print() { window.print(); }
  function openMonthClose() { ui.page = "monthly"; location.hash = "#/monthly"; }
  return {
    dotReportsView,
    openDotSettings: openSettings,
    saveDotSettings: saveSettings,
    setDotMonth: setMonth,
    openDotMonthly: openMonthClose,
    exportDotCSV: () => exportCSV(false),
    exportDotExcel: () => exportCSV(true),
    printDotReport: print,
  };
}
