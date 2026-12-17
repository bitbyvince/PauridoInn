/* Monthly records, performance, close workflow, and period comparisons. */
export function createMonthlyReport(ctx) {
  const { state, ui, daily, guests, money, fmtShort, esc, icon, MON } = ctx;

  function monthDays(month = ui.month) {
    const count = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
    return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  }
  function dateCompare(a, b) { return a.localeCompare(b); }
  function asOfDate(month = ui.month) {
    const last = monthDays(month).at(-1);
    if (month < ui.today.slice(0, 7)) return last;
    if (month > ui.today.slice(0, 7)) return `${month}-00`;
    return ui.today;
  }
  function monthName(month = ui.month) {
    const [year, mon] = month.split("-").map(Number);
    return `${ctx.MONTH_FULL[mon - 1]} ${year}`;
  }
  function dateTitle(date) {
    const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(`${date}T12:00:00`));
    return `${weekday}, ${+date.slice(8)} ${MON[+date.slice(5, 7) - 1]}`;
  }
  function monthlyRow(date) {
    const saved = state.dailyRecords.find((record) => record.date === date);
    const metrics = saved || daily(date);
    const isFuture = dateCompare(date, asOfDate()) > 0;
    const status = saved ? "Saved" : isFuture ? "Upcoming" : "Draft";
    return {
      date,
      saved,
      status,
      arrivals: +(metrics.arrivalGuests ?? metrics[1] ?? 0),
      departures: +(metrics.departureGuests ?? metrics[2] ?? 0),
      guestNights: +(metrics.guestNights ?? metrics[3] ?? 0),
      occupiedRooms: +(metrics.occupiedRooms ?? metrics[4] ?? 0),
      roomRevenue: +(metrics.revenue ?? metrics[5] ?? 0),
      otherCharges: +(metrics.otherCharges || 0),
      revenue: +(metrics.revenue ?? metrics[5] ?? 0) + +(metrics.otherCharges || 0),
    };
  }
  function aggregate(rows) {
    return rows.reduce((total, row) => ({
      arrivals: total.arrivals + row.arrivals,
      departures: total.departures + row.departures,
      guestNights: total.guestNights + row.guestNights,
      occupiedRooms: total.occupiedRooms + row.occupiedRooms,
      roomRevenue: total.roomRevenue + row.roomRevenue,
      otherCharges: total.otherCharges + row.otherCharges,
      revenue: total.revenue + row.revenue,
    }), { arrivals: 0, departures: 0, guestNights: 0, occupiedRooms: 0, roomRevenue: 0, otherCharges: 0, revenue: 0 });
  }
  function closeState(month = ui.month) {
    return state.monthCloses[month] || { reviewed: false, locked: false, carryoverGuests: null };
  }
  function requiresDailyRecords() { return state.reportSettings?.requireDailySave !== false; }
  function savedCount(month = ui.month) {
    const dates = new Set(state.dailyRecords.map((record) => record.date));
    return monthDays(month).filter((date) => dates.has(date)).length;
  }
  function firstMissingElapsed(month = ui.month) {
    const limit = asOfDate(month);
    return monthDays(month).find((date) => dateCompare(date, limit) <= 0 && !state.dailyRecords.some((record) => record.date === date));
  }
  function isReadyToReview(month = ui.month) { return !requiresDailyRecords() || !firstMissingElapsed(month); }
  function overdueCheckouts(month = ui.month) {
    const limit = asOfDate(month);
    return state.bookings.filter((booking) => booking.status === "Checked-in" && (booking.actualIn || booking.start) <= limit && booking.end <= limit);
  }
  function isReadyToLock(month = ui.month) {
    const daysSaved = !requiresDailyRecords() || monthDays(month).every((date) => state.dailyRecords.some((record) => record.date === date));
    return !closeState(month).locked && daysSaved && asOfDate(month) === monthDays(month).at(-1) && overdueCheckouts(month).length === 0;
  }
  function setMonth(month) {
    ui.month = month;
    ctx.render();
  }
  function pill(text) { return `<span class="monthly-pill ${String(text).toLowerCase().replace(/\s+/g, "-")}">${esc(text)}</span>`; }
  function summaryRow(label, value, note = "") { return `<div><dt>${label}</dt><dd>${value}</dd>${note ? `<small>${note}</small>` : ""}</div>`; }

  function monthlyReportView() {
    const allRows = monthDays().map(monthlyRow);
    const limit = asOfDate();
    const toDateRows = allRows.filter((row) => dateCompare(row.date, limit) <= 0);
    const total = aggregate(toDateRows);
    const saved = savedCount();
    const dayCount = allRows.length;
    const maintenance = state.rooms.filter((room) => room.maintenance).length;
    const roomsInService = Math.max(0, state.rooms.length - maintenance);
    const countMaintenance = state.reportSettings?.excludeMaintenance !== false;
    const occupancyRoomCount = countMaintenance ? roomsInService : state.rooms.length;
    const allRoomNights = occupancyRoomCount * dayCount;
    const serviceRoomNights = roomsInService * dayCount;
    const occupancy = allRoomNights ? 100 * total.occupiedRooms / allRoomNights : 0;
    const occupancyInService = serviceRoomNights ? 100 * total.occupiedRooms / serviceRoomNights : 0;
    const adr = total.occupiedRooms ? total.revenue / total.occupiedRooms : 0;
    const revpar = serviceRoomNights ? total.revenue / serviceRoomNights : 0;
    const arrivalBookings = state.bookings.filter((booking) => booking.actualIn && booking.actualIn.slice(0, 7) === ui.month && booking.actualIn <= limit && booking.status !== "Cancelled");
    const totalArrivals = arrivalBookings.reduce((n, booking) => n + guests(booking), 0);
    const avgLength = arrivalBookings.length ? arrivalBookings.reduce((n, booking) => n + Math.max(0, Math.round((new Date(booking.end) - new Date(booking.start)) / 86400000)), 0) / arrivalBookings.length : 0;
    const averageParty = total.occupiedRooms ? total.guestNights / total.occupiedRooms : 0;
    const forecastBookings = state.bookings.filter((booking) => booking.status !== "Cancelled" && booking.start < `${ui.month}-32` && booking.end > `${ui.month}-01`);
    const forecast = forecastBookings.reduce((sum, booking) => {
      const start = booking.actualIn && booking.status === "Checked-in" ? booking.actualIn : booking.start;
      const end = booking.actualOut && booking.status === "Checked-out" ? booking.actualOut : booking.end;
      const nights = monthDays().reduce((n, date) => n + (date >= start && date < end ? 1 : 0), 0);
      return { guestNights: sum.guestNights + nights * guests(booking), occupiedRooms: sum.occupiedRooms + nights, revenue: sum.revenue + nights * (+booking.rate || 0) };
    }, { guestNights: 0, occupiedRooms: 0, revenue: 0 });
    const forecastOccupancy = allRoomNights ? 100 * forecast.occupiedRooms / allRoomNights : 0;
    const latestDay = monthDays().at(-1);
    const carryoverGuests = state.bookings.filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= latestDay && (booking.actualOut || booking.end) > latestDay).reduce((n, booking) => n + guests(booking), 0);
    const priorMonth = (() => { const d = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7) - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
    const monthEnd = closeState();
    const closeLocked = monthEnd.locked;

    const dayTable = allRows.map((row) => {
      const pct = occupancyRoomCount ? (100 * row.occupiedRooms / occupancyRoomCount).toFixed(1).replace(/\.0$/, "") : "0";
      return `<tr class="${row.date === ui.today ? "monthly-today-row" : ""}"><td><button class="monthly-date-link" data-action="monthly-day" data-date="${row.date}">${dateTitle(row.date)}</button></td><td>${row.arrivals}</td><td>${row.departures}</td><td>${row.guestNights}</td><td>${row.occupiedRooms}</td><td>${pct}%</td><td>${money(row.revenue)}</td><td>${pill(row.status)}</td></tr>`;
    }).join("");
    const totalRow = `<tr class="monthly-total-row"><td>Total</td><td>${total.arrivals}</td><td>${total.departures}</td><td>${total.guestNights}</td><td>${total.occupiedRooms}</td><td>${occupancy.toFixed(2)}%</td><td>${money(total.revenue)}</td><td></td></tr>`;
    const cards = [
      ["Arrivals", total.arrivals, `${arrivalBookings.length} booking${arrivalBookings.length === 1 ? "" : "s"}`],
      ["Guest nights", total.guestNights, "Recorded to date"],
      ["Occupied room nights", total.occupiedRooms, `of ${allRoomNights} available`],
      ["Occupancy", `${occupancy.toFixed(2)}%`, countMaintenance ? `Counts ${roomsInService} rooms in service` : `Counts all ${state.rooms.length} rooms`],
      ["Occupancy excl. maintenance", `${occupancyInService.toFixed(2)}%`, `${roomsInService} rooms in service`],
    ].map(([label, value, note]) => `<article class="monthly-stat card"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`).join("");

    const revenueCard = `<section class="panel monthly-side-card"><div class="monthly-card-head"><h2>Revenue and performance</h2><small>Recorded to date</small></div><dl class="monthly-summary-list">${summaryRow("Room revenue", money(total.roomRevenue))}${summaryRow("Other revenue", money(total.otherCharges))}${summaryRow("Total revenue", money(total.revenue), "total")}${summaryRow("Average daily rate", money(adr))}${summaryRow("Revenue per available room", money(revpar))}${summaryRow("Average length of stay", `${avgLength.toFixed(2)} nights`)}${summaryRow("Persons per occupied room", averageParty.toFixed(2))}</dl></section>`;
    const forecastCard = `<section class="panel monthly-side-card"><div class="monthly-card-head"><h2>Including reservations</h2><small>Forecast</small></div><dl class="monthly-summary-list">${summaryRow("Guest nights", forecast.guestNights)}${summaryRow("Occupied room nights", forecast.occupiedRooms)}${summaryRow("Occupancy", `${forecastOccupancy.toFixed(2)}%`)}${summaryRow("Room revenue", money(forecast.revenue))}</dl><p class="monthly-side-note">Includes checked-in stays and reservations. Recorded figures change only after check-in.</p></section>`;

    const fromPrior = state.monthCloses[priorMonth]?.carryoverGuests ?? 0;
    const carryCard = `<section class="panel monthly-side-card"><div class="monthly-card-head"><h2>Carryover</h2><small>Guests in house at month-end</small></div><dl class="monthly-summary-list">${summaryRow(`Carried in from ${ctx.MONTH_FULL[+priorMonth.slice(5) - 1]}`, `${fromPrior} guests`)}${summaryRow(`Carrying over to ${ctx.MONTH_FULL[+ui.month.slice(5) % 12]}`, `${monthEnd.locked ? monthEnd.carryoverGuests || 0 : carryoverGuests} guests`)}</dl><p class="monthly-side-note">Guests still in the house on the last day are carried over so their nights count in the new month.</p></section>`;

    const elapsedMissing = firstMissingElapsed();
    const monthReady = isReadyToReview();
    const lockReady = isReadyToLock();
    const closeCard = `<section class="panel monthly-side-card monthly-close-card"><div class="monthly-card-head"><h2>Month-end close</h2><small>${closeLocked ? "Locked" : "Open"}</small></div>
      <button class="monthly-close-step" data-action="monthly-save-days"><span>Save daily records<small>${saved} of ${dayCount} days saved</small></span>${pill(saved === dayCount ? "Done" : "In progress")}</button>
      <button class="monthly-close-step" data-action="monthly-review" ${!monthReady || closeLocked ? "disabled" : ""}><span>Review totals<small>Occupancy, revenue, breakdowns</small></span>${pill(monthEnd.reviewed ? "Reviewed" : monthReady ? "Ready" : "Pending")}</button>
      <button class="monthly-close-step" data-action="monthly-lock" ${!lockReady ? "disabled" : ""}><span>Lock the month<small>No edits after locking</small></span>${pill(closeLocked ? "Locked" : lockReady ? "Ready" : "Pending")}</button>
      <div class="monthly-close-step static"><span>Carry over guests<small>Done automatically on lock</small></span>${pill(closeLocked ? "Done" : "Pending")}</div>
      <p class="monthly-side-note">${closeLocked ? `Locked ${monthEnd.lockedAt ? new Date(monthEnd.lockedAt).toLocaleDateString() : ""}.` : elapsedMissing ? `Next draft: ${dateTitle(elapsedMissing)}.` : `Available after ${dateTitle(latestDay)} once all ${dayCount} days are saved and reviewed.`}</p></section>`;

    const year = +ui.month.slice(0, 4);
    const ytdDates = [];
    for (let month = 1; month <= +ui.month.slice(5, 7); month++) {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      ytdDates.push(...monthDays(key).filter((date) => date <= limit));
    }
    const ytdRows = ytdDates.map(monthlyRow);
    const ytdRevenue = ytdRows.reduce((n, row) => n + row.revenue, 0);
    const priorYearMonth = `${+ui.month.slice(0, 4) - 1}-${ui.month.slice(5, 7)}`;
    const priorYearRows = state.dailyRecords.filter((record) => record.date.startsWith(priorYearMonth));
    const priorYearRevenue = priorYearRows.reduce((n, record) => n + (+record.revenue || 0) + (+record.otherCharges || 0), 0);
    const compareCard = `<section class="panel monthly-side-card"><div class="monthly-card-head"><h2>Compare periods</h2><small>${ytdRows.length || priorYearRows.length ? "Recorded data" : "Not available yet"}</small></div><dl class="monthly-summary-list">${summaryRow(`Year to date (Jan–${ctx.MONTH_FULL[+ui.month.slice(5) - 1].slice(0, 3)} ${ui.month.slice(0, 4)})`, ytdRows.length ? money(ytdRevenue) : "—")}${summaryRow(`${ctx.MONTH_FULL[+priorYearMonth.slice(5) - 1]} ${priorYearMonth.slice(0, 4)}`, priorYearRows.length ? money(priorYearRevenue) : "—")}</dl><p class="monthly-side-note">${priorYearRows.length ? "Compared from saved daily records." : "No previous records yet. Import a CSV exported from Excel to compare years."}</p><label class="btn monthly-import-btn" for="monthlyImport">${icon("upload", "sm")}Import Excel records</label><input id="monthlyImport" type="file" accept=".csv,text/csv" hidden></section>`;

    const demographics = demographicsCards(arrivalBookings);
    const monthLockedBanner = closeLocked ? `<div class="monthly-banner locked">${icon("lock", "sm")}<span>This month is locked. Daily records and month totals are read-only.</span></div>` : `<div class="monthly-banner">${pill("Open")}<span>Totals are provisional until the month is closed. ${saved} of ${dayCount} days saved${elapsedMissing ? ` · ${dateTitle(elapsedMissing)} is still a draft.` : "."}</span></div>`;
    return `<div class="monthly-report-view"><div class="monthly-toolbar"><div class="monthly-date-control"><button class="btn monthly-date-arrow" data-action="monthly-month" data-delta="-1" aria-label="Previous month">${icon("chevron-left", "sm")}</button><button class="btn monthly-date-arrow" data-action="monthly-month" data-delta="1" aria-label="Next month">${icon("chevron-right", "sm")}</button><span>Monthly record · ${monthName()}</span>${pill(closeLocked ? "Locked" : "Open")}</div><div class="monthly-toolbar-actions"><button class="btn" data-action="monthly-print">${icon("print", "sm")}Print preview</button><div class="monthly-export-wrap"><button class="btn" data-action="monthly-export-toggle" aria-haspopup="true" aria-expanded="false">${icon("download", "sm")}Export ${icon("chevron-down", "sm")}</button><div class="monthly-export-menu" id="monthlyExportMenu" hidden><button data-action="monthly-export-csv">${icon("download", "sm")}Export Excel compatible (.csv)</button><button data-action="monthly-export-pdf">${icon("print", "sm")}Print / Save PDF</button></div></div><button class="btn primary" data-action="monthly-close" ${closeLocked ? "disabled" : ""}>${closeLocked ? "Month closed" : "Close month"}</button></div></div>
      ${monthLockedBanner}<div class="monthly-stats">${cards}</div>
      <div class="monthly-main-grid"><section class="panel monthly-table-panel"><div class="monthly-panel-head"><h2>Monthly record</h2><span>${monthName()} · ${dayCount} days</span></div><div class="table-wrap"><table class="monthly-table"><thead><tr><th>Date</th><th>Arrivals</th><th>Departures</th><th>Guest nights</th><th>Occupied rooms</th><th>Occupancy</th><th>Revenue</th><th>Record</th></tr></thead><tbody>${dayTable}${totalRow}</tbody></table></div></section><aside class="monthly-sidebar">${revenueCard}${forecastCard}${carryCard}${closeCard}${compareCard}</aside></div>
      <div class="monthly-demographics">${demographics}</div></div>`;
  }

  function monthlyPrintView() {
    const allRows = monthDays().map(monthlyRow);
    const limit = asOfDate();
    const total = aggregate(allRows.filter((row) => dateCompare(row.date, limit) <= 0));
    const saved = savedCount();
    const dayCount = allRows.length;
    const roomCount = state.rooms.length;
    const serviceRooms = Math.max(0, roomCount - state.rooms.filter((room) => room.maintenance).length);
    const countMaintenance = state.reportSettings?.excludeMaintenance !== false;
    const occupancyRoomCount = countMaintenance ? serviceRooms : roomCount;
    const occupancy = occupancyRoomCount && dayCount ? 100 * total.occupiedRooms / (occupancyRoomCount * dayCount) : 0;
    const serviceRoomNights = serviceRooms * dayCount;
    const occupancyInService = serviceRoomNights ? 100 * total.occupiedRooms / serviceRoomNights : 0;
    const monthEnd = closeState();
    const previous = (() => { const d = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7) - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
    const carriedIn = state.monthCloses[previous]?.carryoverGuests ?? 0;
    const last = monthDays().at(-1);
    const carryover = monthEnd.locked ? monthEnd.carryoverGuests || 0 : state.bookings.filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= last && (booking.actualOut || booking.end) > last).reduce((n, booking) => n + guests(booking), 0);
    const dayRows = allRows.map((row) => {
      const percent = occupancyRoomCount ? (100 * row.occupiedRooms / occupancyRoomCount).toFixed(1).replace(/\.0$/, "") : "0";
      return `<tr class="${row.date === ui.today ? "monthly-print-today" : ""}"><td>${dateTitle(row.date)}</td><td>${row.arrivals}</td><td>${row.departures}</td><td>${row.guestNights}</td><td>${row.occupiedRooms}</td><td>${percent}%</td><td>${money(row.revenue)}</td></tr>`;
    }).join("");
    const summary = [["Arrivals", total.arrivals], ["Guest nights", total.guestNights], ["Occupied room nights", total.occupiedRooms], [countMaintenance ? "Occupancy (in service)" : "Occupancy", `${occupancy.toFixed(2)}%`], ["Room revenue", money(total.roomRevenue)]];
    const revenue = [["Room revenue", money(total.roomRevenue)], ["Other revenue", money(total.otherCharges)], ["Total revenue", money(total.revenue)], ["Average daily rate", money(total.occupiedRooms ? total.revenue / total.occupiedRooms : 0)], ["Revenue per available room", money(serviceRoomNights ? total.revenue / serviceRoomNights : 0)], ["Occupancy excl. maintenance", `${occupancyInService.toFixed(2)}%`]];
    const carryStatus = [[`Carried in from ${ctx.MONTH_FULL[+previous.slice(5) - 1]}`, `${carriedIn} guests`], [`Carrying over to ${ctx.MONTH_FULL[+ui.month.slice(5) % 12]}`, `${carryover} guests`], ["Daily records saved", `${saved} of ${dayCount}`], ["Month status", monthEnd.locked ? "Locked" : monthEnd.reviewed ? "Reviewed - open" : "Open - provisional"], ["Locked by / on", monthEnd.lockedAt ? new Date(monthEnd.lockedAt).toLocaleDateString() : "—"]];
    const detailList = (rows) => `<dl>${rows.map(([label, value], index) => `<div class="${index === 2 ? "monthly-print-total" : ""}"><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
    const totalRow = `<tr class="monthly-print-total"><td>Total</td><td>${total.arrivals}</td><td>${total.departures}</td><td>${total.guestNights}</td><td>${total.occupiedRooms}</td><td>${occupancy.toFixed(2)}%</td><td>${money(total.revenue)}</td></tr>`;
    const arrivalBookings = state.bookings.filter((booking) => booking.actualIn && booking.actualIn.slice(0, 7) === ui.month && booking.actualIn <= limit && booking.status !== "Cancelled");
    return `<div class="monthly-print-view"><div class="monthly-preview-toolbar"><a href="#" data-action="monthly-preview-back">${icon("arrow-left", "sm")}Back to monthly records</a><strong>Monthly report · Print preview</strong><div><button class="btn" data-action="monthly-download-pdf">Download PDF</button><button class="btn" data-action="monthly-export-excel">Export Excel</button><button class="btn primary" data-action="monthly-print-page">Print</button></div></div>
      <article class="monthly-paper"><header class="monthly-paper-header"><div><h1>${esc(state.name)}</h1><p>${esc([state.dotSettings?.address, state.dotSettings?.contactPerson, state.dotSettings?.accreditationNo && `DOT no. ${state.dotSettings.accreditationNo}`, state.dotSettings?.category].filter(Boolean).join(" · ") || "Establishment contact and DOT details not set")}</p></div><div><strong>Monthly Report</strong><span>${monthName()}</span><span class="monthly-paper-state ${monthEnd.locked ? "closed" : ""}">${monthEnd.locked ? "Locked" : "Open"}</span></div></header>
        <div class="monthly-paper-metrics">${summary.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("")}</div>
        <section class="monthly-paper-section"><div class="monthly-paper-section-head"><h2>Day-by-day record</h2><span>${monthName()} · ${dayCount} days</span></div><table><thead><tr><th>Date</th><th>Arrivals</th><th>Departures</th><th>Guest nights</th><th>Occupied rooms</th><th>Occupancy</th><th>Revenue</th></tr></thead><tbody>${dayRows}${totalRow}</tbody></table></section>
        <div class="monthly-paper-bottom"><section><h2>Revenue and performance</h2>${detailList(revenue)}</section><section><h2>Carryover and status</h2>${detailList(carryStatus)}</section></div>
        <div class="monthly-paper-demographics">${demographicsCards(arrivalBookings)}</div>
        <footer class="monthly-paper-footer"><div><span></span><small>Prepared by</small></div><div><span></span><small>Noted by</small></div><p>Printed from ${esc(state.name)} Booking System · ${monthName()}<span>Page 1 of 1</span></p></footer>
      </article></div>`;
  }

  function demographicsCards(bookings) {
    const rowsFor = (key) => {
      const counts = new Map();
      bookings.forEach((booking) => { const name = booking[key] || "Not recorded"; counts.set(name, (counts.get(name) || 0) + guests(booking)); });
      return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    };
    const card = (title, rows, total, emptyLabel = "No records yet.") => `<section class="panel monthly-demographic-card"><div class="monthly-card-head"><h2>${title}</h2><small>${total ? `${total} arrivals` : "Not recorded"}</small></div>${rows.length ? rows.map(([label, count]) => `<div class="monthly-breakdown-row"><div><span>${esc(label)}</span><small>${count} · ${total ? (100 * count / total).toFixed(1) : "0"}%</small></div><i><b style="width:${total ? Math.min(100, 100 * count / total) : 0}%"></b></i></div>`).join("") : `<div class="monthly-empty-breakdown">${emptyLabel}</div>`}</section>`;
    const total = bookings.reduce((n, booking) => n + guests(booking), 0);
    const nationRows = rowsFor("nation").slice(0, 4);
    const residenceRows = rowsFor("residence").slice(0, 4);
    const sexCounts = [["Female", bookings.reduce((n, booking) => n + (+booking.female || 0), 0)], ["Male", bookings.reduce((n, booking) => n + (+booking.male || 0), 0)]];
    const ageGroups = new Map([["Under 18", 0], ["18–29", 0], ["30–49", 0], ["50+", 0]]);
    const guestsByName = new Map((state.guests || []).map((guest) => [guest.name.toLowerCase(), guest]));
    bookings.forEach((booking) => {
      const profile = guestsByName.get(booking.name.toLowerCase());
      if (!profile?.birthDate) return;
      const age = Math.floor((new Date(booking.start) - new Date(profile.birthDate)) / 31557600000);
      const group = age < 18 ? "Under 18" : age < 30 ? "18–29" : age < 50 ? "30–49" : "50+";
      ageGroups.set(group, ageGroups.get(group) + guests(booking));
    });
    return `${card("By nationality", nationRows, total)}${card("By residence", residenceRows, total)}${card("By sex", sexCounts, total)}${card("By age group", [...ageGroups].filter(([, value]) => value), total, "No birthdates on file yet. Add a birthdate to each guest profile to see age groups here.")}`;
  }

  function moveToDaily(date) {
    ui.today = date;
    ui.month = date.slice(0, 7);
    location.hash = "#/daily";
  }
  function openCloseDialog() {
    const month = ui.month;
    const saved = savedCount(month);
    const days = monthDays(month);
    const dayCount = days.length;
    const elapsedLimit = asOfDate(month);
    const unsavedDates = days.filter((date) => !state.dailyRecords.some((record) => record.date === date));
    const firstUnsaved = unsavedDates[0];
    const lastUnsaved = unsavedDates.at(-1);
    const unsavedRange = firstUnsaved ? `(${+firstUnsaved.slice(8)}–${+lastUnsaved.slice(8)} ${MON[+month.slice(5, 7) - 1]})` : "";
    const elapsedRows = days.filter((date) => date <= elapsedLimit).map((date) => monthlyRow(date));
    const totals = aggregate(elapsedRows);
    const maintenanceCount = state.rooms.filter((room) => room.maintenance).length;
    const overdue = overdueCheckouts(month);
    const lastDay = days.at(-1);
    const carryover = state.bookings.filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= lastDay && (booking.actualOut || booking.end) > lastDay).reduce((n, booking) => n + guests(booking), 0);
    const close = closeState(month);
    const canLock = isReadyToLock(month);
    const checks = [
      { passed: !requiresDailyRecords() || saved === dayCount, text: saved === dayCount ? `All ${dayCount} daily records are saved.` : requiresDailyRecords() ? `${dayCount - saved} days are not saved yet ${unsavedRange}. Save each day first.` : `${saved} of ${dayCount} daily records are saved. Saving every day is optional.` },
      { passed: true, text: maintenanceCount ? `Occupancy excludes ${maintenanceCount === 1 ? "Room" : `${maintenanceCount} rooms`} under maintenance.` : "Occupancy includes all rooms; none are under maintenance." },
      { passed: overdue.length === 0, text: overdue.length ? `${overdue.length} overdue check-out${overdue.length === 1 ? "" : "s"} need to be recorded.` : "No overdue check-outs." },
      { passed: true, text: carryover ? `${carryover} guest${carryover === 1 ? "" : "s"} will carry over to ${ctx.MONTH_FULL[+month.slice(5) % 12]}.` : `No guests in the house to carry over to ${ctx.MONTH_FULL[+month.slice(5) % 12]}.` },
    ];
    const passedCount = checks.filter((check) => check.passed).length;
    const metrics = [["Guest nights", totals.guestNights, `${totals.arrivals} arrivals · ${totals.departures} departures`], ["Room nights", totals.occupiedRooms, `Occupancy ${(state.rooms.length && dayCount ? (100 * totals.occupiedRooms / (state.rooms.length * dayCount)).toFixed(2) : "0.00")}%`], ["Room revenue", money(totals.roomRevenue), `Other revenue ${money(totals.otherCharges)}`]];
    ctx.show(`<div class="monthly-close-dialog"><div class="dlg-head"><div class="monthly-close-title"><h2 id="dlgTitle">${close.locked ? `${monthName()} closed` : `Close ${monthName()}`}</h2>${pill(close.locked ? "Locked" : "Open")}</div><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div>
      <div class="monthly-close-intro"><strong>Month-end close</strong><span>${close.locked ? "This month's records are locked. A manager can reopen the month." : "Locking stops edits to this month's records. A manager can reopen it."}</span></div>
      <div class="monthly-close-metrics">${metrics.map(([label, value, note]) => `<div><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join("")}</div>
      <div class="monthly-close-check-head"><strong>Before you close</strong><span>${passedCount} of ${checks.length} passed</span></div>
      <ul class="monthly-close-checks">${checks.map((check) => `<li class="${check.passed ? "passed" : "failed"}">${icon(check.passed ? "check" : "close", "sm")}<span>${check.text}</span></li>`).join("")}</ul>
      <p class="monthly-close-footnote">${close.locked ? `Locked on ${close.lockedAt ? new Date(close.lockedAt).toLocaleDateString() : "recorded date"}.` : `This month can be closed after ${monthName()} ends, once every daily record is saved and the checks above pass.`}</p>
      <div class="dlg-actions"><button class="btn" data-action="close">Cancel</button><div class="right">${saved < dayCount && requiresDailyRecords() && !close.locked ? `<button class="btn" data-action="monthly-save-days">Review unsaved days</button>` : ""}<button class="btn primary" data-action="monthly-lock-confirm" ${!canLock || close.locked ? "disabled" : ""}>${close.locked ? "Month locked" : `Lock ${ctx.MONTH_FULL[+month.slice(5, 7) - 1]}`}</button></div></div></div>`);
    ctx.$("#modal").classList.add("monthly-close-modal");
  }
  function goToNextDraft() {
    const missing = firstMissingElapsed() || monthDays().find((date) => !state.dailyRecords.some((record) => record.date === date));
    if (missing) moveToDaily(missing); else ctx.toast("All daily records are saved for this month");
  }
  function confirmLockDialog() {
    if (!isReadyToLock()) { openCloseDialog(); return; }
    const carriedGuests = closeState().carryoverGuests ?? state.bookings.filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= monthDays().at(-1) && (booking.actualOut || booking.end) > monthDays().at(-1)).reduce((n, booking) => n + guests(booking), 0);
    ctx.show(`<div class="monthly-lock-confirm"><div class="dlg-head"><h2 id="dlgTitle">Lock ${monthName()}?</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>No edits can be made to daily records for this month after locking.</span></p><div class="msg monthly-warning">${icon("alert", "sm")}<span>${carriedGuests} guest${carriedGuests === 1 ? "" : "s"} will carry over to next month.</span></div><div class="dlg-actions"><button class="btn" data-action="close">Cancel</button><div class="right"><button class="btn danger" data-action="monthly-lock-confirm">Lock month</button></div></div></div>`);
    ctx.$("#modal").classList.add("monthly-close-modal");
  }
  function reviewTotals() {
    if (!isReadyToReview()) {
      const missing = firstMissingElapsed();
      ctx.show(`<div class="dlg-head"><h2 id="dlgTitle">Daily records still need saving</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>Save all elapsed daily records before reviewing the monthly totals. The next draft is ${dateTitle(missing)}.</span></p><div class="dlg-actions"><button class="btn" data-action="close">Cancel</button><div class="right"><button class="btn primary" data-action="monthly-save-days">Open next draft</button></div></div>`);
      return;
    }
    ctx.show(`<div class="dlg-head"><h2 id="dlgTitle">Review ${monthName()} totals</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><p class="dlg-sub"><span>Confirm that the saved daily records and monthly revenue breakdown are ready to lock.</span></p><div class="msg info">${icon("info", "sm")}<span>After review, you can lock the month once every day has a saved record.</span></div><div class="dlg-actions"><button class="btn" data-action="close">Cancel</button><div class="right"><button class="btn primary" data-action="monthly-review-confirm">Mark totals reviewed</button></div></div>`);
  }
  function markReviewed() {
    state.monthCloses[ui.month] = { ...closeState(), reviewed: true };
    ctx.save(); ctx.closeModal(); ctx.render(); ctx.toast(`${monthName()} totals reviewed`);
  }
  function lockMonth() {
    if (!isReadyToLock()) return;
    const lastDay = monthDays().at(-1);
    const carriedGuests = state.bookings.filter((booking) => booking.status !== "Cancelled" && (booking.actualIn || booking.start) <= lastDay && (booking.actualOut || booking.end) > lastDay).reduce((n, booking) => n + guests(booking), 0);
    state.monthCloses[ui.month] = { ...closeState(), reviewed: true, locked: true, lockedAt: new Date().toISOString(), carryoverGuests: carriedGuests };
    ctx.save(); ctx.closeModal(); ctx.render(); ctx.toast(`${monthName()} locked`);
  }
  function exportMonthly() {
    const rows = monthDays().map(monthlyRow);
    const csvRows = [["Date", "Arrivals", "Departures", "Guest nights", "Occupied rooms", "Occupancy", "Room revenue", "Other revenue", "Record"], ...rows.map((row) => [row.date, row.arrivals, row.departures, row.guestNights, row.occupiedRooms, `${state.rooms.length ? (100 * row.occupiedRooms / state.rooms.length).toFixed(2) : "0.00"}%`, row.roomRevenue, row.otherCharges, row.status])];
    const csv = "\uFEFF" + csvRows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `monthly-record-${ui.month}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importMonthly(file) {
    if (!file) return;
    const text = (await file.text()).replace(/^\uFEFF/, "");
    const parsed = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) { row.push(cell); cell = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) { if (cell || row.length) parsed.push([...row, cell]); row = []; cell = ""; if (char === "\r" && text[i + 1] === "\n") i++; }
      else cell += char;
    }
    if (cell || row.length) parsed.push([...row, cell]);
    const headers = parsed.shift()?.map((header) => header.trim().toLowerCase()) || [];
    const index = Object.fromEntries(["date", "arrivals", "departures", "guest nights", "occupied rooms"].map((name) => [name, headers.indexOf(name)]));
    index.roomRevenue = headers.indexOf("room revenue");
    if (index.roomRevenue < 0) index.roomRevenue = headers.indexOf("revenue");
    index.otherRevenue = headers.indexOf("other revenue");
    if (index.date < 0 || index.arrivals < 0 || index.departures < 0 || index["guest nights"] < 0 || index["occupied rooms"] < 0 || index.roomRevenue < 0) {
      ctx.toast("CSV must include Date, Arrivals, Departures, Guest nights, Occupied rooms, and Room revenue columns");
      return;
    }
    let imported = 0;
    parsed.forEach((values) => {
      const date = values[index.date]?.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return;
      const record = { date, arrivalGuests: +values[index.arrivals] || 0, departureGuests: +values[index.departures] || 0, guestNights: +values[index["guest nights"]] || 0, occupiedRooms: +values[index["occupied rooms"]] || 0, revenue: +String(values[index.roomRevenue] || "").replace(/[^\d.-]/g, "") || 0, otherCharges: index.otherRevenue < 0 ? 0 : +String(values[index.otherRevenue] || "").replace(/[^\d.-]/g, "") || 0, roomTotal: state.rooms.length, arrivals: [], departures: [], stays: [], comingUp: [], roomStatuses: { Occupied: 0, Reserved: 0, Available: state.rooms.length, Maintenance: 0 } };
      const found = state.dailyRecords.findIndex((item) => item.date === date);
      if (found >= 0) state.dailyRecords[found] = { ...state.dailyRecords[found], ...record }; else state.dailyRecords.push(record);
      imported++;
    });
    state.dailyRecords.sort((a, b) => b.date.localeCompare(a.date));
    ctx.save(); ctx.render(); ctx.toast(`${imported} daily record${imported === 1 ? "" : "s"} imported`);
  }

  return { monthlyReportView, monthlyPrintView, setMonth, moveToDaily, goToNextDraft, openCloseDialog, reviewTotals, markReviewed, confirmLockDialog, lockMonth, exportMonthly, importMonthly };
}
