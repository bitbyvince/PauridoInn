/* Daily front desk record with a savable snapshot and printable/exportable view. */
export function createDaily(ctx) {
  const { state, ui, daily, stay, guests, addDays, fmtLong, fmtShort, money, esc, icon } = ctx;

  function bookingSnapshot(booking) {
    return { id: booking.id, room: booking.room, name: booking.name, nation: booking.nation || "Not provided", residence: booking.residence || "Not provided", female: +booking.female || 0, male: +booking.male || 0, rate: +booking.rate || 0, start: booking.start, end: booking.end, status: booking.status };
  }
  function calculate(date = ui.today) {
    const stays = state.bookings.filter((booking) => stay(booking, date)).map(bookingSnapshot);
    const arrivals = state.bookings.filter((booking) => booking.actualIn === date && booking.status !== "Cancelled").map(bookingSnapshot);
    const departures = state.bookings.filter((booking) => booking.actualOut === date).map(bookingSnapshot);
    const horizon = addDays(date, 3);
    const comingUp = [
      ...state.bookings.filter((booking) => booking.status === "Reserved" && booking.start > date && booking.start <= horizon).map((booking) => ({ ...bookingSnapshot(booking), event: "arrives", eventDate: booking.start })),
      ...state.bookings.filter((booking) => booking.status === "Checked-in" && booking.end > date && booking.end <= horizon).map((booking) => ({ ...bookingSnapshot(booking), event: "leaves", eventDate: booking.end })),
    ].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    const roomStatuses = { Occupied: stays.length, Reserved: 0, Available: 0, Maintenance: 0 };
    state.rooms.forEach((room) => {
      if (room.maintenance) roomStatuses.Maintenance++;
      else if (stays.some((booking) => booking.room === room.id)) roomStatuses.Occupied++;
      else if (state.bookings.some((booking) => booking.room === room.id && booking.status === "Reserved" && booking.start <= date && date < booking.end)) roomStatuses.Reserved++;
      else roomStatuses.Available++;
    });
    // Count occupied rooms once, even when multiple guests share a booking.
    roomStatuses.Occupied = new Set(stays.map((booking) => booking.room)).size;
    const metrics = daily(date);
    return {
      date,
      arrivals,
      departures,
      stays,
      comingUp,
      roomStatuses,
      roomTotal: state.rooms.length,
      arrivalGuests: metrics[1],
      departureGuests: metrics[2],
      guestNights: metrics[3],
      occupiedRooms: metrics[4],
      revenue: metrics[5],
      otherCharges: 0,
    };
  }
  function getRecord() {
    return state.dailyRecords.find((record) => record.date === ui.today);
  }
  function pill(status) { return `<span class="pill ${esc(status)}">${esc(status)}</span>`; }
  function metric(label, value, note) { return `<article class="daily-stat card"><span class="label">${label}</span><strong class="value">${value}</strong><span class="note">${note}</span></article>`; }

  function activityItem(booking, subtitle, status = booking.status) {
    return `<button class="daily-activity-item" data-action="manage" data-id="${booking.id}"><span><strong>${esc(booking.name)}</strong><small>${subtitle}</small></span>${pill(status)}</button>`;
  }
  function dailyView() {
    const saved = getRecord();
    const data = saved || calculate();
    const inHouse = data.stays || [];
    const arrivals = data.arrivals || [];
    const departures = data.departures || [];
    const comingUp = data.comingUp || [];
    const status = data.roomStatuses || { Occupied: 0, Reserved: 0, Available: 0, Maintenance: 0 };
    const roomTotal = data.roomTotal ?? state.rooms.length;
    const totalRevenue = (+data.revenue || 0) + (+data.otherCharges || 0);
    const perOccupiedRoom = data.occupiedRooms ? (data.guestNights / data.occupiedRooms).toFixed(1).replace(/\.0$/, "") : "0";
    const countMaintenance = state.reportSettings?.excludeMaintenance !== false;
    const occupancyRooms = countMaintenance ? Math.max(0, roomTotal - (status.Maintenance || 0)) : roomTotal;
    const occupancy = occupancyRooms ? (100 * data.occupiedRooms / occupancyRooms).toFixed(1) : "0.0";
    const roomRevenue = (+data.revenue || 0);
    const tableRows = inHouse.length ? inHouse.map((booking) => `<tr><td><strong>${booking.room}</strong></td><td><span class="daily-guest-name">${esc(booking.name)}</span><span class="subline">BK-${booking.id}</span></td><td>${esc(booking.nation)}</td><td><strong>${guests(booking)}</strong><span class="subline">${booking.female} F · ${booking.male} M</span></td><td>${money(booking.rate)}</td><td>${fmtShort(booking.start)}–${fmtShort(booking.end)}<span class="subline">${Math.max(0, Math.round((new Date(booking.end) - new Date(booking.start)) / 86400000))} nights</span></td><td>${pill(booking.status)}</td></tr>`).join("") : `<tr><td colspan="7" class="booking-empty">No guests stayed in-house on this date.</td></tr>`;
    const totals = `<tr class="daily-total-row"><td>Total</td><td>${data.occupiedRooms} room${data.occupiedRooms === 1 ? "" : "s"} occupied</td><td></td><td>${data.guestNights}<span class="subline">${inHouse.reduce((n, booking) => n + booking.female, 0)} F · ${inHouse.reduce((n, booking) => n + booking.male, 0)} M</span></td><td>${money(roomRevenue)}</td><td></td><td></td></tr>`;
    const roomStatusRows = ["Occupied", "Reserved", "Available", "Maintenance"].map((label) => `<div class="daily-room-status"><span class="daily-status-dot ${label}"></span><span>${label}</span><strong>${status[label] || 0}</strong></div>`).join("");
    const occupiedPct = roomTotal ? 100 * (status.Occupied || 0) / roomTotal : 0;
    const reservedPct = roomTotal ? 100 * (status.Reserved || 0) / roomTotal : 0;
    const availablePct = roomTotal ? 100 * (status.Available || 0) / roomTotal : 0;
    const maintenancePct = roomTotal ? 100 * (status.Maintenance || 0) / roomTotal : 0;
    const arrivalItems = arrivals.map((booking) => activityItem(booking, `Room ${booking.room} · ${guests(booking)} guests · ${booking.female} F · ${booking.male} M`)).join("");
    const departureItems = departures.map((booking) => activityItem(booking, `Room ${booking.room} · ${guests(booking)} guests`, "Checked-out")).join("");
    const comingItems = comingUp.map((booking) => activityItem(booking, `Room ${booking.room} · ${booking.event} ${fmtShort(booking.eventDate)} · ${guests(booking)} guest${guests(booking) === 1 ? "" : "s"}`)).join("");

    return `<div class="daily-view"><div class="daily-toolbar"><div class="daily-date-control"><button class="btn daily-date-arrow" data-action="daily-day" data-delta="-1" aria-label="Previous day">${icon("chevron-left", "sm")}</button><button class="btn daily-date-arrow" data-action="daily-day" data-delta="1" aria-label="Next day">${icon("chevron-right", "sm")}</button><span>Daily record · ${esc(fmtLong(ui.today))}</span>${ui.today === (ui.dailyBaseDate || "2026-12-07") ? `<span class="daily-today-tag">Today</span>` : ""}</div><div class="daily-toolbar-actions"><div class="daily-export-wrap"><button class="btn" data-action="daily-export" aria-haspopup="true" aria-expanded="false">${icon("download", "sm")}Export ${icon("chevron-down", "sm")}</button><div class="daily-export-menu" id="dailyExportMenu" hidden><button data-action="daily-export-pdf">${icon("download", "sm")}Download PDF</button><button data-action="daily-export-excel">${icon("download", "sm")}Export Excel compatible (.csv)</button></div></div><button class="btn" data-action="daily-preview">Print preview</button><button class="btn primary" data-action="daily-save">${saved ? "Update daily record" : "Save daily record"}</button></div></div>
      <div class="daily-draft-banner ${saved ? "saved" : "draft"}">${icon(saved ? "check" : "info", "sm")}<span>${saved ? `Saved record for ${esc(fmtLong(ui.today))}.` : "Draft"} ${saved ? "This record is saved as a snapshot." : "Not saved yet. Totals update automatically from today's stays until you save this day's record."}</span></div>
      <div class="daily-stats">${metric("Arrivals", data.arrivalGuests, `${arrivals.length} booking${arrivals.length === 1 ? "" : "s"} checked in`)}${metric("Departures", data.departureGuests, departures.length ? `${departures.length} booking${departures.length === 1 ? "" : "s"} recorded` : "None recorded")}${metric("Guest nights", data.guestNights, `${perOccupiedRoom} persons per room`)}${metric("Occupied rooms", data.occupiedRooms, `of ${Math.max(0, roomTotal - (status.Maintenance || 0))} in service`)}${metric("Room revenue", money(roomRevenue), "Estimated from stays")}</div>
      <div class="daily-main-grid"><section class="panel daily-stay-panel"><div class="daily-panel-head"><h2>Daily stay record</h2><span>${data.occupiedRooms} rooms · ${data.guestNights} guests</span></div><div class="table-wrap"><table class="daily-stay-table"><thead><tr><th>Room</th><th>Guest</th><th>Nationality</th><th>Guests</th><th>Rate</th><th>Stay</th><th>Status</th></tr></thead><tbody>${tableRows}${inHouse.length ? totals : ""}</tbody></table></div></section>
        <div class="daily-side-stack"><section class="panel daily-side-panel"><div class="daily-panel-head"><h2>Room status</h2><span>${roomTotal} rooms</span></div><div class="daily-status-bar"><i class="Occupied" style="width:${occupiedPct}%"></i><i class="Reserved" style="width:${reservedPct}%"></i><i class="Available" style="width:${availablePct}%"></i><i class="Maintenance" style="width:${maintenancePct}%"></i></div>${roomStatusRows}<p class="daily-side-note">${status.Maintenance ? `${status.Maintenance} room${status.Maintenance === 1 ? " is" : "s are"} under maintenance.` : "All rooms are in service."}</p></section>
          <section class="panel daily-side-panel"><h2>Revenue and occupancy</h2><dl class="daily-summary-list"><div><dt>Room revenue</dt><dd>${money(roomRevenue)}</dd></div><div><dt>Other charges</dt><dd>${money(data.otherCharges || 0)}</dd></div><div class="daily-summary-total"><dt>Total revenue</dt><dd>${money(totalRevenue)}</dd></div><div><dt>Occupancy (${countMaintenance ? "rooms in service" : `all ${roomTotal} rooms`})</dt><dd>${occupancy}%</dd></div><div><dt>Persons per occupied room</dt><dd>${perOccupiedRoom}</dd></div></dl></section></div></div>
      <div class="daily-activity-grid"><section class="panel daily-activity-panel"><div class="daily-panel-head"><h2>Arrivals today</h2><span>${arrivals.length}</span></div>${arrivalItems || `<p class="daily-empty">No arrivals recorded today.</p>`}</section><section class="panel daily-activity-panel"><div class="daily-panel-head"><h2>Departures today</h2><span>${departures.length}</span></div>${departureItems || `<p class="daily-empty">No departures recorded today.</p>`}<p class="daily-side-note">${comingUp.filter((booking) => booking.event === "leaves").length ? `Next expected: ${comingUp.filter((booking) => booking.event === "leaves").map((booking) => `${fmtShort(booking.eventDate)} · Room ${booking.room}`).join(" and ")}` : "No upcoming departures."}</p></section><section class="panel daily-activity-panel"><div class="daily-panel-head"><h2>Coming up</h2><span>Next 3 days</span></div>${comingItems || `<p class="daily-empty">Nothing in the next 3 days.</p>`}</section></div></div>`;
  }

  function dailyPrintView() {
    const data = getRecord() || calculate();
    const inHouse = data.stays || [];
    const arrivals = data.arrivals || [];
    const departures = data.departures || [];
    const roomStatus = data.roomStatuses || {};
    const roomTotal = data.roomTotal ?? state.rooms.length;
    const totalRevenue = (+data.revenue || 0) + (+data.otherCharges || 0);
    const countMaintenance = state.reportSettings?.excludeMaintenance !== false;
    const occupancyRooms = countMaintenance ? Math.max(0, roomTotal - (roomStatus.Maintenance || 0)) : roomTotal;
    const occupancy = occupancyRooms ? (100 * data.occupiedRooms / occupancyRooms).toFixed(1) : "0.0";
    const establishment = state.dotSettings || {};
    const establishmentDetails = [establishment.address, establishment.contactPerson, establishment.accreditationNo && `DOT no. ${establishment.accreditationNo}`, establishment.category].filter(Boolean).join(" · ") || "Establishment contact and DOT details not set";
    const roomRows = (items) => items.length ? items.map((booking) => `<tr><td>${booking.room}</td><td>${esc(booking.name)}</td><td>${esc(booking.nation)}</td><td>${guests(booking)} (${booking.female} F · ${booking.male} M)</td><td>${fmtShort(booking.start)} ${booking.start.slice(0, 4)}</td></tr>`).join("") : `<tr><td colspan="5" class="print-empty">No records for this date.</td></tr>`;
    const stayRows = inHouse.length ? inHouse.map((booking) => `<tr><td>${booking.room}</td><td>${esc(booking.name)}</td><td>${esc(booking.nation)}</td><td>${esc(booking.residence)}</td><td>${booking.female}</td><td>${booking.male}</td><td>${money(booking.rate)}</td></tr>`).join("") : `<tr><td colspan="7" class="print-empty">No guests in the house on this date.</td></tr>`;
    const departureRows = departures.length ? departures.map((booking) => `<tr><td>${booking.room}</td><td>${esc(booking.name)}</td><td>${esc(booking.nation)}</td><td>${guests(booking)} (${booking.female} F · ${booking.male} M)</td><td>${fmtShort(booking.end)} ${booking.end.slice(0, 4)}</td></tr>`).join("") : `<tr><td colspan="5" class="print-empty">No departures recorded for this date.</td></tr>`;
    const summaries = [["Arrivals", data.arrivalGuests], ["Departures", data.departureGuests], ["Guest nights", data.guestNights], ["Occupied rooms", data.occupiedRooms], ["Room revenue", money(data.revenue)]];
    const roomStatusRows = [["Occupied", roomStatus.Occupied], ["Reserved", roomStatus.Reserved], ["Available", roomStatus.Available], ["Under maintenance", roomStatus.Maintenance], ["Total rooms", roomTotal]].map(([label, value]) => `<div><dt>${label}</dt><dd>${value || 0}</dd></div>`).join("");
    const revenueRows = [["Room revenue", money(data.revenue)], ["Other charges", money(data.otherCharges || 0)], ["Total revenue", money(totalRevenue)], [`Occupancy (${countMaintenance ? "rooms in service" : `all ${roomTotal} rooms`})`, `${occupancy}%`], ["Persons per occupied room", data.occupiedRooms ? (data.guestNights / data.occupiedRooms).toFixed(1).replace(/\.0$/, "") : "0"]].map(([label, value], i) => `<div class="${i === 2 ? "print-total" : ""}"><dt>${label}</dt><dd>${value}</dd></div>`).join("");
    const dateLabel = fmtLong(ui.today);
    return `<div class="daily-print-view"><div class="daily-preview-toolbar"><a href="#/daily" data-action="daily-preview-back">${icon("arrow-left", "sm")}Back to daily records</a><strong>Daily report · Print preview</strong><div><button class="btn" data-action="daily-download-pdf">Download PDF</button><button class="btn" data-action="daily-export-excel">Export Excel</button><button class="btn primary" data-action="daily-print">Print</button></div></div>
      <article class="daily-paper"><header class="daily-paper-header"><div><h1>${esc(state.name)}</h1><p>${esc(establishmentDetails)}</p></div><div class="daily-paper-date"><strong>Daily Report</strong><span>${esc(dateLabel)}</span><span class="daily-paper-state ${getRecord() ? "is-saved" : ""}">${getRecord() ? "Saved" : "Draft"}</span></div></header>
        <div class="daily-paper-metrics">${summaries.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("")}</div>
        <section class="daily-paper-section"><div class="daily-paper-section-head"><h2>Arrivals</h2><span>${arrivals.length} booking${arrivals.length === 1 ? "" : "s"} · ${data.arrivalGuests} guests</span></div><table><thead><tr><th>Room</th><th>Guest</th><th>Nationality</th><th>Guests</th><th>Check-in</th></tr></thead><tbody>${roomRows(arrivals)}</tbody></table></section>
        <section class="daily-paper-section"><div class="daily-paper-section-head"><h2>Departures</h2><span>${data.departureGuests}</span></div><table><thead><tr><th>Room</th><th>Guest</th><th>Nationality</th><th>Guests</th><th>Check-out</th></tr></thead><tbody>${departureRows}</tbody></table></section>
        <section class="daily-paper-section"><div class="daily-paper-section-head"><h2>Guests in the house</h2><span>${data.occupiedRooms} rooms · ${data.guestNights} guests</span></div><table><thead><tr><th>Room</th><th>Guest</th><th>Nationality</th><th>Residence</th><th>F</th><th>M</th><th>Rate</th></tr></thead><tbody>${stayRows}${inHouse.length ? `<tr class="print-total"><td></td><td>Total</td><td></td><td></td><td>${inHouse.reduce((n, booking) => n + booking.female, 0)}</td><td>${inHouse.reduce((n, booking) => n + booking.male, 0)}</td><td>${money(data.revenue)}</td></tr>` : ""}</tbody></table></section>
        <div class="daily-paper-bottom"><section><h2>Room status</h2><dl>${roomStatusRows}</dl></section><section><h2>Revenue and occupancy</h2><dl>${revenueRows}</dl></section></div>
        <footer class="daily-paper-footer"><div><span></span><small>Prepared by</small></div><div><span></span><small>Noted by</small></div><p>Printed from Paurido Inn Booking System · ${esc(dateLabel)}<span>Page 1 of 1</span></p></footer>
      </article></div>`;
  }

  function saveDailyRecord(printAfter = false) {
    if (state.monthCloses?.[ui.today.slice(0, 7)]?.locked) {
      if (ctx.closeModal) ctx.closeModal();
      ctx.toast("This month is locked. Daily records are read-only.");
      return;
    }
    const snapshot = calculate(ui.today);
    const index = state.dailyRecords.findIndex((record) => record.date === ui.today);
    if (index >= 0) state.dailyRecords[index] = snapshot;
    else state.dailyRecords.push(snapshot);
    state.dailyRecords.sort((a, b) => b.date.localeCompare(a.date));
    ctx.save();
    if (ctx.closeModal) ctx.closeModal();
    ui.dailyPrintPreview = printAfter;
    ctx.render();
    ctx.toast(`Daily record saved for ${fmtShort(ui.today)}`);
    if (printAfter) setTimeout(() => window.print(), 180);
  }

  function showDailySaveDialog() {
    const data = calculate(ui.today);
    const occupiedRoomsMatch = data.occupiedRooms === new Set(data.stays.map((booking) => booking.room)).size && data.guestNights === data.stays.reduce((n, booking) => n + guests(booking), 0);
    const arrivalsCheckedIn = data.arrivals.every((booking) => ["Checked-in", "Checked-out"].includes(booking.status));
    const overdue = state.bookings.filter((booking) => booking.status === "Checked-in" && booking.end < ui.today && !booking.actualOut);
    const otherChargesPosted = (+data.otherCharges || 0) > 0;
    const checks = [
      { passed: occupiedRoomsMatch, text: `${data.occupiedRooms} occupied room${data.occupiedRooms === 1 ? "" : "s"} match ${data.guestNights} guests in the house.` },
      { passed: arrivalsCheckedIn, text: data.arrivals.length ? `The day's arrival (${data.arrivals.length} booking${data.arrivals.length === 1 ? "" : "s"}) is checked in.` : "No arrivals are waiting to be checked in." },
      { passed: overdue.length === 0, text: overdue.length ? `${overdue.length} overdue check-out${overdue.length === 1 ? "" : "s"} need attention.` : "No overdue check-outs." },
      { passed: otherChargesPosted, warning: !otherChargesPosted, text: otherChargesPosted ? `${ctx.money(data.otherCharges)} in other charges are included.` : `Other charges are ${ctx.money(0)}. Post any extras (extra bed, food, laundry) first.` },
    ];
    const passedCount = checks.filter((check) => check.passed).length;
    const monthLocked = !!state.monthCloses?.[ui.today.slice(0, 7)]?.locked;
    const blocked = monthLocked || checks.some((check) => !check.passed && !check.warning);
    const format = (label, value, note) => `<div><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
    const iconFor = (check) => ctx.icon(check.passed ? "check" : check.warning ? "alert" : "alert", "sm");
    const rows = checks.map((check) => `<li class="${check.passed ? "passed" : check.warning ? "warning" : "failed"}">${iconFor(check)}<span>${ctx.esc(check.text)}</span></li>`).join("");
    ctx.show(`<div class="daily-save-dialog"><div class="daily-save-heading"><h2>Save daily record</h2><span class="pill ${getRecord() ? "Saved" : "Draft"}">${getRecord() ? "Saved" : "Draft"}</span><button class="icon-btn" data-action="close" aria-label="Close">${ctx.icon("close", "sm")}</button></div>
      <div class="daily-save-date"><strong>${ctx.esc(ctx.fmtLong(ui.today))}</strong><small>Saved totals feed the monthly record and DOT reports.</small></div>
      ${monthLocked ? `<div class="msg bad">${ctx.icon("lock", "sm")}<span>This month is locked. Daily records are read-only.</span></div>` : ""}
      <div class="daily-save-metrics">${format("Guest nights", data.guestNights, `${data.arrivalGuests} arrivals · ${data.departureGuests} departures`)}${format("Occupied rooms", data.occupiedRooms, `of ${Math.max(0, data.roomTotal - data.roomStatuses.Maintenance)} in service · ${data.roomTotal ? (100 * data.occupiedRooms / data.roomTotal).toFixed(1) : "0.0"}%`)}${format("Room revenue", ctx.money(data.revenue), `Other charges ${ctx.money(data.otherCharges || 0)}`)}</div>
      <div class="daily-save-check-head"><strong>Before you save</strong><span>${passedCount} of ${checks.length} passed</span></div><ul class="daily-save-checks">${rows}</ul>
      <p class="daily-save-footnote">You can reopen and update this saved day's record later.</p>
      <div class="daily-save-actions"><button class="btn" data-action="daily-save-cancel">Cancel</button><span></span><button class="btn" data-action="daily-save-print" ${blocked ? "disabled" : ""}>Save and print</button><button class="btn primary" data-action="daily-save-confirm" ${blocked ? "disabled" : ""}>Save daily record</button></div></div>`);
    ctx.$("#modal").classList.add("daily-save-modal");
  }

  function exportDailyRecord() {
    const data = getRecord() || calculate();
    const lines = [
      ["Daily report", data.date],
      ["Arrivals", data.arrivalGuests],
      ["Departures", data.departureGuests],
      ["Guest nights", data.guestNights],
      ["Occupied rooms", data.occupiedRooms],
      ["Room revenue", data.revenue],
      ["Other charges", data.otherCharges || 0],
      ["Total revenue", (+data.revenue || 0) + (+data.otherCharges || 0)],
      [],
      ["Arrivals", "Guest", "Nationality", "Residence", "Guests", "Rate", "Check-in", "Check-out", "Status"],
      ...(data.arrivals || []).map((booking) => [booking.room, booking.name, booking.nation, booking.residence, guests(booking), booking.rate, booking.start, booking.end, booking.status]),
      [],
      ["Departures", "Guest", "Nationality", "Residence", "Guests", "Rate", "Check-in", "Check-out", "Status"],
      ...(data.departures || []).map((booking) => [booking.room, booking.name, booking.nation, booking.residence, guests(booking), booking.rate, booking.start, booking.end, booking.status]),
      [],
      ["Room", "Guest", "Nationality", "Residence", "Guests", "Rate", "Check-in", "Check-out", "Status"],
      ...(data.stays || []).map((booking) => [booking.room, booking.name, booking.nation, booking.residence, guests(booking), booking.rate, booking.start, booking.end, booking.status]),
    ];
    const csv = "\uFEFF" + lines.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `daily-report-${data.date}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { dailyView, dailyPrintView, showDailySaveDialog, saveDailyRecord, exportDailyRecord, calculateDailyRecord: calculate };
}
