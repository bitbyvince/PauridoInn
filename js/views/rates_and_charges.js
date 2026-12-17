/* Room pricing, guest charges, tax settings, and estimated booking totals. */
export function createRatesAndCharges(ctx) {
  const { state, ui, $, esc, money, icon, pill, fmtShort } = ctx;
  const render = () => ctx.render();
  if (!Array.isArray(state.extraCharges)) state.extraCharges = [
    { name: "Extra bed", amount: null },
    { name: "Extra person", amount: null },
    { name: "Meals", amount: null },
    { name: "Laundry", amount: null },
  ];
  if (!Array.isArray(state.rateRules)) state.rateRules = [];
  if (!state.rateSettings) state.rateSettings = { tax: false, service: false };
  if (!ui.rateType) ui.rateType = "Standard";
  if (!ui.rateDate) ui.rateDate = ctx.addDays(ui.today, 1);

  const types = ["Standard", "Deluxe", "Family"];
  const capacity = { Standard: 3, Deluxe: 4, Family: 6 };
  const roomsOf = (type) => state.rooms.filter((room) => room.type === type);
  const latestStay = (room) => state.bookings.some((b) => b.room === room.id && b.status === "Checked-in" && ctx.stay(b, ui.today));
  const roomState = (room) => room.maintenance ? "Maintenance" : latestStay(room) ? "Occupied" : state.bookings.some((b) => b.room === room.id && b.status === "Reserved" && b.start <= ui.today && ui.today < b.end) ? "Reserved" : "Available";
  const bookingTotal = (b) => Number(b.rate || state.rooms.find((r) => r.id === b.room)?.rate || 0) * ctx.nights(b.start, b.end);

  function applyDueRates() {
    let changed = false;
    (state.rateChanges || []).forEach((change) => {
      if (!change.applied && change.effectiveFrom <= ui.today) {
        const targets = change.roomId ? state.rooms.filter((room) => room.id === change.roomId) : roomsOf(change.type);
        targets.forEach((room) => { room.rate = change.rate; });
        change.applied = true;
        changed = true;
      }
    });
    if (changed) ctx.save();
  }

  function ratesView() {
    applyDueRates();
    const typeCards = types.map((type) => {
      const rooms = roomsOf(type);
      return `<article class="rate-stat card"><span class="label">${type} rooms</span><strong class="value">${money(rooms[0]?.rate || 0)}</strong><span class="note">${rooms.length} rooms · per night</span></article>`;
    }).join("");
    const bookings = state.bookings.filter((b) => b.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start));
    const openTotal = bookings.reduce((sum, b) => sum + bookingTotal(b), 0);

    const roomRows = types.map((type) => {
      const rooms = roomsOf(type);
      if (!rooms.length) return "";
      return `<tr class="rate-type-row"><td colspan="5">${type} rooms · ${rooms[0].id}–${rooms[rooms.length - 1].id}</td></tr>${rooms.map((room) => `<tr><td>${room.id}</td><td>${esc(room.type)}</td><td>${money(room.rate)}</td><td>${pill(roomState(room))}</td><td><button class="btn sm" data-action="rate-edit" data-room="${room.id}">Edit rate</button></td></tr>`).join("")}`;
    }).join("");
    const bookingRows = bookings.map((b) => `<tr><td>BK-${b.id}</td><td>${esc(b.name)}</td><td>${b.room}</td><td>${fmtShort(b.start)} ${b.start.slice(0,4)}</td><td>${fmtShort(b.end)} ${b.end.slice(0,4)}</td><td>${ctx.guests(b)}</td><td><strong>${money(bookingTotal(b))}</strong></td><td>${money(b.deposit || 0)}</td><td>${pill(b.status)}</td><td><button class="btn sm" data-action="manage" data-id="${b.id}">Manage</button></td></tr>`).join("") || `<tr><td colspan="10" class="booking-empty">No active bookings.</td></tr>`;
    const extras = state.extraCharges.map((item, index) => `<div class="rate-extra-row"><span>${esc(item.name)}</span><strong>${item.amount == null ? "Not set" : money(item.amount)}</strong><button class="link" data-action="charge-edit" data-index="${index}">Edit</button></div>`).join("");
    const rules = state.rateRules.map((rule, index) => `<div class="rate-rule"><span><strong>${esc(rule.name)}</strong><small>${esc(rule.detail)}</small></span><button class="link" data-action="rate-rule-remove" data-index="${index}" aria-label="Remove rule">Remove</button></div>`).join("");
    const scheduled = (state.rateChanges || []).filter((change) => !change.applied).map((change) => `<div class="rate-rule"><span><strong>${esc(change.roomId ? `Room ${change.roomId}` : change.type)} rate scheduled</strong><small>${money(change.rate)} per night · from ${fmtShort(change.effectiveFrom)} ${change.effectiveFrom.slice(0,4)}</small></span></div>`).join("");

    return `<div class="rate-intro"><p>Rates apply to new bookings. Existing bookings keep the rate they were given.</p><button class="btn" data-action="rates-print">${icon("print", "sm")}Print price list</button><button class="btn primary" data-action="charge-add">${icon("plus", "sm")}Add charge</button></div>
      <section class="rate-stats">${typeCards}<article class="rate-stat card"><span class="label">Open bookings</span><strong class="value">${money(openTotal)}</strong><span class="note">${bookings.length} bookings · estimated total</span></article></section>
      <div class="rate-main-grid"><section class="panel rate-table-panel"><div class="rate-panel-head"><h2>Room rates</h2><span>${state.rooms.length} rooms</span></div><div class="table-wrap"><table class="rate-room-table"><thead><tr><th>Room</th><th>Type</th><th>Daily rate</th><th>Status</th><th></th></tr></thead><tbody>${roomRows}</tbody></table></div></section>
      <aside class="rate-sidebar"><section class="panel rate-card"><h2>Update rates by type</h2><label class="fl" for="rateType">Room type</label><select id="rateType" class="input">${types.map((type) => `<option ${type === ui.rateType ? "selected" : ""}>${type}</option>`).join("")}</select><label class="fl" for="newRate">New daily rate</label><input id="newRate" class="input" type="number" min="0" step="50" value="${roomsOf(ui.rateType)[0]?.rate || 0}"><label class="fl" for="rateEffective">Effective from</label><input id="rateEffective" class="input" type="date" value="${ui.rateDate}"><small class="rate-hint">Changes apply to bookings made from this date.</small><button class="btn primary rate-wide" data-action="rate-apply">Apply to ${roomsOf(ui.rateType).length} rooms</button></section>
      <section class="panel rate-card"><div class="rate-panel-head"><h2>Extras and charges</h2><span>Posted to the guest bill</span></div>${extras}<button class="btn rate-wide" data-action="charge-add">${icon("plus", "sm")}Add charge</button></section>
      <section class="panel rate-card"><div class="rate-panel-head"><h2>Tax and service charge</h2><span>${state.rateSettings.tax || state.rateSettings.service ? "On" : "Off"}</span></div><label class="rate-toggle-row"><span>Tax<small>Added to the room charge</small></span><input type="checkbox" data-rate-setting="tax" ${state.rateSettings.tax ? "checked" : ""}></label><label class="rate-toggle-row"><span>Service charge<small>Added to the room charge</small></span><input type="checkbox" data-rate-setting="service" ${state.rateSettings.service ? "checked" : ""}></label><p class="rate-warning">${icon("alert", "sm")}To be confirmed with the owner or accountant before use.</p></section>
      <section class="panel rate-card"><h2>Seasonal rates and discounts</h2><h3>Seasonal and weekend rates</h3>${rules || scheduled || `<p class="rate-empty">None yet. Set a different rate for peak dates or weekends.</p>`}${scheduled && rules ? scheduled : ""}<div class="rate-rule-divider"></div><h3>Discounts</h3><p class="rate-empty">${state.rateRules.some((r) => r.kind === "discount") ? "Discount rules are configured." : "None yet. Add a discount to apply on a bill."}</p><button class="btn rate-wide" data-action="rate-rule-add">${icon("plus", "sm")}Add rule</button></section></aside></div>
      <section class="panel rate-bookings-panel"><div class="rate-panel-head"><h2>Estimated charges</h2><span>${bookings.length} bookings · rate × nights</span></div><div class="table-wrap"><table class="rate-booking-table"><thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Arrival</th><th>Departure</th><th>Guests</th><th>Estimate</th><th>Deposit</th><th>Status</th><th></th></tr></thead><tbody>${bookingRows}<tr class="rate-total"><td colspan="6">Total</td><td>${money(openTotal)}</td><td>${money(bookings.reduce((s,b)=>s+Number(b.deposit||0),0))}</td><td colspan="2"></td></tr></tbody></table></div></section>`;
  }

  function editRate(roomId) {
    const room = state.rooms.find((r) => r.id === Number(roomId));
    if (!room) return;
    const todayBooking = state.bookings.find((booking) => booking.room === room.id && booking.status === "Checked-in" && ctx.stay(booking, ui.today));
    const nextBooking = state.bookings.filter((booking) => booking.room === room.id && booking.status === "Reserved" && booking.start >= (todayBooking?.end || ui.today)).sort((a, b) => a.start.localeCompare(b.start))[0];
    const status = roomState(room);
    const timing = todayBooking ? `Occupied until ${fmtShort(todayBooking.end)}. Existing bookings keep the rate they were given.` : nextBooking ? `Next booking starts ${fmtShort(nextBooking.start)}. Existing bookings keep the rate they were given.` : "No current stay. Existing bookings keep the rate they were given.";
    const note = todayBooking
      ? `BK-${todayBooking.id} (${esc(todayBooking.name)}) stays at ${money(todayBooking.rate || room.rate)}. The new rate applies to future bookings.`
      : nextBooking
      ? `BK-${nextBooking.id} (${esc(nextBooking.name)}) keeps its saved rate of ${money(nextBooking.rate || room.rate)}. The new rate applies to future bookings.`
      : "The new rate will be used for future bookings.";
    ctx.show(`<div class="dlg-head rate-dialog-head"><h2>Room ${room.id} · Edit rate</h2>${pill(status)}<button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><div class="rate-dialog-type"><strong>${esc(room.type)} room</strong><span>${esc(timing)}</span></div><div class="rate-dialog-metrics"><div><span>Current rate</span><strong>${money(room.rate)}</strong><small>per night</small></div><div><span>Room type</span><strong>${esc(room.type)}</strong><small>${roomsOf(room.type).length} rooms</small></div><div><span>Next booking</span><strong>${nextBooking ? fmtShort(nextBooking.start) : "None"}</strong><small>${nextBooking ? esc(nextBooking.name) : `after ${fmtShort(todayBooking?.end || ui.today)}`}</small></div></div><form id="rateEditForm" data-room="${room.id}"><div class="rate-dialog-fields"><label class="rate-dialog-field"><span>New daily rate</span><input class="input" name="rate" type="number" min="0" step="50" value="${room.rate}" required></label><label class="rate-dialog-field"><span>Effective from</span><input class="input" name="effectiveFrom" type="date" value="${ui.rateDate}" required></label></div><fieldset class="rate-apply-scope"><legend>Apply to</legend><label class="rate-scope-option selected"><input type="radio" name="scope" value="room" checked><span><strong>This room only</strong><small>Room ${room.id} · ${money(room.rate)} per night</small></span></label><label class="rate-scope-option"><input type="radio" name="scope" value="type"><span><strong>All ${esc(room.type)} rooms</strong><small>${roomsOf(room.type).length} rooms · Rooms ${roomsOf(room.type)[0]?.id}–${roomsOf(room.type).at(-1)?.id}</small></span></label></fieldset><div class="rate-dialog-note">${icon("info", "sm")}<span>${note}</span></div><div class="rate-dialog-actions"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit">Save rate</button></div></form>`);
  }

  function editCharge(index) {
    const item = state.extraCharges[index];
    ctx.show(`<div class="dlg-head"><h2>${item ? "Edit charge" : "Add charge"}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><form id="chargeForm" data-index="${index ?? ""}"><label class="fl" for="chargeName">Charge name</label><input class="input" id="chargeName" name="name" maxlength="50" value="${esc(item?.name || "")}" placeholder="e.g. Extra bed" required><label class="fl" for="chargeAmount">Amount (₱)</label><input class="input" id="chargeAmount" name="amount" type="number" min="0" step="1" value="${item?.amount ?? ""}" placeholder="Enter an amount"><div class="dlg-actions"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit">Save charge</button></div></form>`);
  }

  function addRateRule() {
    ctx.show(`<div class="dlg-head"><h2>Add seasonal rate or discount</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div><form id="rateRuleForm"><label class="fl" for="ruleKind">Rule type</label><select class="input" id="ruleKind" name="kind"><option value="seasonal">Seasonal rate</option><option value="discount">Discount</option></select><label class="fl" for="ruleName">Rule name</label><input class="input" id="ruleName" name="name" placeholder="e.g. Holiday season" required><label class="fl" for="ruleValue">Amount or percentage</label><input class="input" id="ruleValue" name="value" type="number" min="1" required><div class="dlg-actions"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit">Save rule</button></div></form>`);
  }

  function applyTypeRate() {
    const rate = Number($("#newRate").value);
    const type = $("#rateType").value;
    if (!Number.isFinite(rate) || rate < 0) { ctx.toast("Enter a valid nightly rate."); return; }
    const rooms = roomsOf(type);
    ui.rateType = type;
    ui.rateDate = $("#rateEffective").value || ui.today;
    if (!Array.isArray(state.rateChanges)) state.rateChanges = [];
    const applied = ui.rateDate <= ui.today;
    state.rateChanges.push({ type, rate, effectiveFrom: ui.rateDate, applied });
    if (applied) rooms.forEach((room) => { room.rate = rate; });
    ctx.save(); render(); ctx.toast(applied ? `Updated ${rooms.length} ${type.toLowerCase()} room rates.` : `Rate change scheduled for ${fmtShort(ui.rateDate)} ${ui.rateDate.slice(0,4)}.`);
  }

  function saveRoomRate(form) {
    const room = state.rooms.find((r) => r.id === Number(form.dataset.room));
    const data = new FormData(form);
    const rate = Number(data.get("rate"));
    if (!room || !Number.isFinite(rate) || rate < 0) return;
    const effectiveFrom = String(data.get("effectiveFrom") || ui.today);
    const roomId = data.get("scope") === "type" ? null : room.id;
    const targets = roomId ? [room] : roomsOf(room.type);
    const applied = effectiveFrom <= ui.today;
    if (!Array.isArray(state.rateChanges)) state.rateChanges = [];
    state.rateChanges.push({ type: room.type, roomId, rate, effectiveFrom, applied });
    if (applied) targets.forEach((target) => { target.rate = rate; });
    ctx.save(); ctx.closeModal(); render(); ctx.toast(applied ? `Rate updated for ${roomId ? `Room ${room.id}` : `all ${room.type} rooms`}.` : `Rate change scheduled for ${fmtShort(effectiveFrom)} ${effectiveFrom.slice(0,4)}.`);
  }

  function saveCharge(form) {
    const data = new FormData(form), index = form.dataset.index;
    const charge = { name: String(data.get("name") || "").trim(), amount: data.get("amount") === "" ? null : Number(data.get("amount")) };
    if (!charge.name || (charge.amount !== null && (!Number.isFinite(charge.amount) || charge.amount < 0))) return;
    if (index === "") state.extraCharges.push(charge); else state.extraCharges[Number(index)] = charge;
    ctx.save(); ctx.closeModal(); render(); ctx.toast("Charge saved.");
  }

  function saveRateRule(form) {
    const data = new FormData(form), kind = String(data.get("kind")), name = String(data.get("name") || "").trim(), value = Number(data.get("value"));
    if (!name || !Number.isFinite(value) || value <= 0) return;
    state.rateRules.push({ kind, name, value, detail: kind === "discount" ? `${value}% discount` : `${money(value)} seasonal rate` });
    ctx.save(); ctx.closeModal(); render(); ctx.toast("Rate rule saved.");
  }

  function printPriceList() { window.print(); }
  function removeRule(index) { state.rateRules.splice(Number(index), 1); ctx.save(); render(); }

  return { ratesView, editRate, editCharge, addRateRule, applyTypeRate, saveRoomRate, saveCharge, saveRateRule, printPriceList, removeRule };
}
