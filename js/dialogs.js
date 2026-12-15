/* Booking forms, room dialogs, check-in/out, and cancellation flows. */
export function createDialogs(ctx) {
  const { state, save, ui, $, esc, money, icon, fmtShort, fmtRange, fmtLong, addDays, nights, guests, estimate, stay, roomStatus, bookingConflict, render, pill } = ctx;
    const modal = $("#modal");
    function show(html) {
      modal.classList.remove("manage-dialog");
      modal.innerHTML = html;
      if (!modal.open) modal.showModal();
    }
    function closeModal() {
      if (modal.open) modal.close();
      modal.classList.remove("manage-dialog");
    }
    function toast(msg) {
      const t = $("#toast");
      t.innerHTML = icon("check", "sm") + esc(msg);
      t.classList.add("show");
      clearTimeout(toast.t);
      toast.t = setTimeout(() => t.classList.remove("show"), 2600);
    }
    const dlgHead = (title, extra = "") =>
      `<div class="dlg-head"><h2 id="dlgTitle">${title}${extra}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div>`;

    /* ---- quick check-in / check-out picker (Dashboard buttons) ---- */
    function quickDialog(kind) {
      const list = state.bookings
        .filter(
          (b) => b.status === (kind === "in" ? "Reserved" : "Checked-in"),
        )
        .sort((a, b) =>
          kind === "in"
            ? a.start.localeCompare(b.start)
            : a.end.localeCompare(b.end),
        );
      show(`${dlgHead(kind === "in" ? "Check in a guest" : "Check out a guest")}
<p class="help" style="margin:0 0 6px">${kind === "in" ? "Reservations waiting to arrive" : "Guests currently in the house"}</p>
${
  list
    .map(
      (
        b,
      ) => `<div class="pick"><div><b>${esc(b.name)}</b><small>BK-${b.id} · Room ${b.room} · ${fmtRange(b.start, b.end)} · ${guests(b)} guest${guests(b) === 1 ? "" : "s"}</small></div>
  <button class="btn sm primary" data-action="manage" data-id="${b.id}">${kind === "in" ? "Check in" : "Check out"}</button></div>`,
    )
    .join("") ||
  `<div class="msg info">${icon("info", "sm")}<span>${kind === "in" ? "No reservations are waiting to check in." : "No guests are currently checked in."}</span></div>`
}
<div class="dlg-actions"><span></span><div class="right"><button class="btn" data-action="close">Close</button></div></div>`);
    }

    /* ---- manage booking (view, check in, check out, cancel) ---- */
    function manage(id, mode) {
      const b = state.bookings.find((x) => x.id === id);
      if (!b) return;
      const g = guests(b),
        n = nights(b.start, b.end);
      const isRes = b.status === "Reserved",
        isIn = b.status === "Checked-in";
      if (mode === "cancel") {
        return show(`${dlgHead("Cancel booking BK-" + id)}
  <div class="dlg-sub"><b>${esc(b.name)}</b><span>Room ${b.room} · ${fmtRange(b.start, b.end)}</span></div>
  <div class="fields"><div><label class="fl" for="cDate">Date</label><input class="input" id="cDate" type="date" value="${ui.today}"></div>
    <div><label class="fl" for="cWhy">Reason</label><select class="input" id="cWhy"><option>Guest cancelled</option><option>No-show</option><option>Other</option></select></div></div>
  <div class="msg bad">${icon("alert", "sm")}<span>The room becomes available again. The booking stays in the register as Cancelled.</span></div>
  <div class="dlg-actions"><button class="btn" data-action="manage" data-id="${id}">Back</button>
    <div class="right"><button class="btn danger" data-action="do-cancel" data-id="${id}">Confirm cancellation</button></div></div>`);
      }
      show(`${dlgHead("Booking BK-" + id, pill(b.status))}
<div class="dlg-sub"><b>${esc(b.name)}</b><span>Room ${b.room} · ${state.rooms.find((r) => r.id === b.room).type} · ${esc(b.nation)}, resides in ${esc(b.residence)}</span></div>
<div class="strip"><div><div class="label">Stay</div><b>${fmtRange(b.start, b.end)} ${b.end.slice(0, 4)}</b><small>${n} night${n === 1 ? "" : "s"}</small></div>
  <div><div class="label">Guests</div><b>${g}</b><small>${b.female} female · ${b.male} male</small></div>
  <div><div class="label">Estimate</div><b>${money(estimate(b))}</b><small>${money(b.rate)} per night</small></div></div>
${
  isRes || isIn
    ? `<label class="fl" for="actDate">Actual ${isRes ? "check-in" : "check-out"} date</label>
  <input class="input" id="actDate" type="date" value="${ui.today}">
  <p class="help">${isRes ? `Must fall within the booked stay: ${fmtShort(b.start)} to ${fmtShort(addDays(b.end, -1))}` : `Cannot be before check-in (${fmtShort(b.actualIn)}) or after ${fmtShort(b.end)}`}</p>
  <div class="msg bad" id="err" hidden></div>`
    : ""
}
<div class="dlg-actions">
  ${isRes ? `<button class="btn danger" data-action="manage" data-id="${id}" data-mode="cancel">Cancel booking</button>` : "<span></span>"}
  <div class="right">${
    isRes
      ? `<button class="btn" data-action="edit-booking" data-id="${id}">Edit booking</button><button class="btn primary" data-action="transition" data-id="${id}" data-to="Checked-in">Check in guest</button>`
      : isIn
        ? `<button class="btn" data-action="close">Close</button><button class="btn primary" data-action="transition" data-id="${id}" data-to="Checked-out">Check out guest</button>`
        : `<button class="btn" data-action="close">Close</button>`
  }</div>
</div>`);
    }
    function transition(id, to) {
      const b = state.bookings.find((x) => x.id === id),
        d = $("#actDate").value,
        err = $("#err");
      const fail = (m) => {
        err.innerHTML = icon("alert", "sm") + `<span>${m}</span>`;
        err.hidden = false;
      };
      if (!d) return fail("Choose a date.");
      if (to === "Checked-in") {
        if (d < b.start || d >= b.end)
          return fail(
            `Check-in must fall within the booked stay (${fmtShort(b.start)} to ${fmtShort(addDays(b.end, -1))}).`,
          );
        if (
          state.bookings.some(
            (x) => x.id !== id && x.room === b.room && stay(x, d),
          )
        )
          return fail(`Room ${b.room} is occupied on that date.`);
        b.actualIn = d;
      } else {
        if (d < b.actualIn || d > b.end)
          return fail("Invalid check-out date.");
        b.actualOut = d;
      }
      b.status = to;
      save();
      closeModal();
      render();
      toast(
        `BK-${id} ${to === "Checked-in" ? "checked in" : "checked out"}`,
      );
    }
    function doCancel(id) {
      const b = state.bookings.find((x) => x.id === id);
      b.status = "Cancelled";
      b.cancelDate = $("#cDate").value;
      b.cancelReason = $("#cWhy").value;
      save();
      closeModal();
      render();
      toast(`BK-${id} cancelled`);
    }

    /* ---- new / edit booking ---- */
    function bookingDialog(id, roomId) {
      if (modal.open) closeModal();
      const old = state.bookings.find((b) => b.id === id);
      const room =
        state.rooms.find((r) => r.id === roomId) ||
        state.rooms.find((r) => !r.maintenance);
      const b = old || {
        name: "",
        room: room.id,
        start: ui.today,
        end: addDays(ui.today, 1),
        nation: "Filipino",
        residence: "Philippines",
        female: 1,
        male: 0,
        rate: room.rate,
        phone: "",
        notes: "",
      };
      const f = (label, k, type = "text", extra = "") =>
        `<div><label class="fl" for="f_${k}">${label}</label><input class="input" id="f_${k}" name="${k}" type="${type}" ${extra} value="${esc(b[k] ?? "")}"></div>`;
      show(`${dlgHead(old ? "Edit booking" : "New booking")}
<form id="bf" novalidate>
  <div class="fields">
    ${f("Lead guest", "name", "text", 'required autocomplete="off"')}
    ${f("Contact number (optional)", "phone", "tel")}
    <div><label class="fl" for="f_room">Room</label><select class="input" id="f_room" name="room">${state.rooms
      .filter((r) => !r.maintenance)
      .map(
        (r) =>
          `<option value="${r.id}" ${r.id === b.room ? "selected" : ""}>Room ${r.id} · ${r.type}</option>`,
      )
      .join("")}</select></div>
    ${f("Nightly rate", "rate", "number", 'min="0" step="1"')}
    ${f("Check-in", "start", "date")}${f("Check-out", "end", "date")}
    ${f("Nationality", "nation")}${f("Country of residence", "residence")}
    ${f("Female guests", "female", "number", 'min="0" step="1"')}${f("Male guests", "male", "number", 'min="0" step="1"')}
    <div class="full"><label class="fl" for="f_notes">Special requests (optional)</label><textarea class="input" id="f_notes" name="notes" placeholder="Anything the front desk should know?">${esc(b.notes || "")}</textarea></div>
  </div>
  <div class="strip" style="margin:16px 0 0"><div><div class="label">Nights</div><b id="sNights">–</b></div><div><div class="label">Guests</div><b id="sGuests">–</b></div><div><div class="label">Estimated total</div><b id="sTotal">–</b></div></div>
  <div class="msg ok" id="avail"></div>
  <div class="dlg-actions"><span></span><div class="right"><button type="button" class="btn" data-action="close">Close</button><button class="btn primary" id="saveBtn">Save booking</button></div></div>
</form>`);
      const form = $("#bf");
      const read = () => {
        const d = Object.fromEntries(new FormData(form));
        ["room", "rate", "female", "male"].forEach(
          (k) => (d[k] = +d[k] || 0),
        );
        return d;
      };
      const refresh = () => {
        const d = read(),
          n = nights(d.start, d.end),
          g = guests(d);
        let msg = "",
          ok = true;
        if (!d.name.trim()) {
          ok = false;
          msg = "Enter the lead guest’s name.";
        } else if (!d.start || !d.end || d.end <= d.start) {
          ok = false;
          msg = "Check-out must be after check-in.";
        } else if (g < 1) {
          ok = false;
          msg = "Add at least one guest.";
        } else if (bookingConflict(d, id)) {
          ok = false;
          msg = `Room ${d.room} is already booked for these dates.`;
        } else msg = `Room ${d.room} is free on these dates.`;
        $("#sNights").textContent = n || "–";
        $("#sGuests").textContent = g || "–";
        $("#sTotal").textContent = n ? money(d.rate * n) : "–";
        const el = $("#avail");
        el.className = "msg " + (ok ? "ok" : "bad");
        el.innerHTML =
          icon(ok ? "check" : "alert", "sm") + `<span>${msg}</span>`;
        $("#saveBtn").disabled = !ok;
        return ok;
      };
      form.addEventListener("input", refresh);
      $("#f_room").addEventListener("change", (e) => {
        form.elements.rate.value = state.rooms.find(
          (r) => r.id === +e.target.value,
        ).rate;
        refresh();
      });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!refresh()) return;
        const d = read();
        d.name = d.name.trim();
        if (old) Object.assign(old, d);
        else
          state.bookings.push({
            ...d,
            id: Math.max(1000, ...state.bookings.map((x) => x.id)) + 1,
            status: "Reserved",
          });
        save();
        closeModal();
        render();
        toast(old ? "Booking updated" : "Booking saved");
      });
      refresh();
    }

    /* Refined, full-page booking editor. */
    function bookingDialog(id, roomId) {
      if (modal.open) closeModal();
      const old = state.bookings.find((b) => b.id === id);
      const room =
        state.rooms.find((r) => r.id === roomId) ||
        state.rooms.find((r) => !r.maintenance);
      ui.bookingEditor = {
        id,
        data: old
          ? { ...old }
          : {
              name: "",
              room: room.id,
              start: ui.today,
              end: addDays(ui.today, 1),
              nation: "Filipino",
              residence: "Philippines",
              female: 1,
              male: 0,
              rate: room.rate,
              phone: "",
              deposit: 0,
              source: "Phone",
              reference: "",
              notes: "",
            },
      };
      render();
    }

    function bookingFormView() {
      const b = ui.bookingEditor.data;
      const guestNames = [
        ...new Set(state.bookings.map((x) => x.name).filter(Boolean)),
      ];
      const options = (items, value) =>
        items
          .map(
            (x) =>
              `<option ${x === value ? "selected" : ""}>${esc(x)}</option>`,
          )
          .join("");
      const field = (label, key, type = "text", extra = "") =>
        `<div><label class="fl" for="f_${key}">${label}</label><input class="input" id="f_${key}" name="${key}" type="${type}" ${extra} value="${esc(b[key] ?? "")}"></div>`;
      const picker = (label, key, items) =>
        `<div><label class="fl" for="f_${key}">${label}</label><select class="input" id="f_${key}" name="${key}">${options(items, b[key])}</select></div>`;
      const rooms = state.rooms
        .filter((r) => !r.maintenance)
        .map(
          (r) =>
            `<option value="${r.id}" ${r.id === +b.room ? "selected" : ""}>Room ${r.id} · ${esc(r.type)}</option>`,
        )
        .join("");
      return `<a class="booking-back" href="#/bookings" data-action="booking-back">${icon("arrow-left", "sm")}Back to bookings</a>
      <form id="bf" class="booking-editor-layout" novalidate><div class="booking-editor-main">
        <section class="panel booking-form-card"><h2>Guest</h2><p class="section-help">Returning guest? Search to fill in their details automatically.</p>
          <div class="booking-guest-search"><label class="fl" for="guestSearch">Search existing guest</label><input class="input" id="guestSearch" list="guestNames" autocomplete="off" placeholder="Search by name, contact number or ID"><datalist id="guestNames">${guestNames.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></div>
          <div class="fields"><div><label class="fl" for="f_name">Lead guest</label><input class="input" id="f_name" name="name" required autocomplete="name" value="${esc(b.name || "")}"></div>
            ${field("Contact number", "phone", "tel", 'autocomplete="tel" placeholder="Optional"')}
            ${picker("Nationality", "nation", ["Filipino", "Canadian", "South Korean", "American", "Japanese", "Australian", "British", "Other"])}
            ${picker("Country of residence", "residence", ["Philippines", "Canada", "South Korea", "United States", "Japan", "Australia", "United Kingdom", "Other"])}
            <div><label class="fl">Female guests</label><div class="stepper"><button type="button" aria-label="Remove female guest" data-action="booking-step" data-field="female" data-delta="-1">−</button><output id="femaleCount">${+b.female || 0}</output><button type="button" aria-label="Add female guest" data-action="booking-step" data-field="female" data-delta="1">+</button><input type="hidden" name="female" value="${+b.female || 0}"></div></div>
            <div><label class="fl">Male guests</label><div class="stepper"><button type="button" aria-label="Remove male guest" data-action="booking-step" data-field="male" data-delta="-1">−</button><output id="maleCount">${+b.male || 0}</output><button type="button" aria-label="Add male guest" data-action="booking-step" data-field="male" data-delta="1">+</button><input type="hidden" name="male" value="${+b.male || 0}"></div></div>
          </div></section>
        <section class="panel booking-form-card"><h2>Stay and room</h2><div class="fields">
          ${field("Check-in", "start", "date", "required")}${field("Check-out", "end", "date", "required")}
          <div><label class="fl" for="f_room">Room</label><select class="input" id="f_room" name="room">${rooms}</select><p class="help" id="roomHint"></p></div>
          <div><label class="fl" for="stayLength">Length of stay</label><input class="input" id="stayLength" readonly><p class="help">Calculated from the dates</p></div>
        </div></section>
        <section class="panel booking-form-card"><h2>Rate and payment</h2><div class="fields">
          ${field("Nightly rate", "rate", "number", 'min="0" step="1" required')}${field("Deposit (optional)", "deposit", "number", 'min="0" step="1"')}
          <div><label class="fl" for="f_source">Booking source</label><select class="input" id="f_source" name="source">${options(["Phone", "Walk-in", "Website", "Online travel agency", "Email", "Other"], b.source || "Phone")}</select></div>
          ${field("Reference (optional)", "reference", "text", 'placeholder="Optional"')}
          <div class="full"><label class="fl" for="f_notes">Special requests</label><textarea class="input" id="f_notes" name="notes" placeholder="Anything the front desk should know?">${esc(b.notes || "")}</textarea></div>
        </div><p class="help">Rate is filled from the room type and can be changed.</p></section>
      </div><aside class="panel booking-summary-card"><h2>Booking summary</h2>
        <dl class="summary-list"><div><dt>Guest</dt><dd id="sumGuest"></dd></div><div><dt>Room</dt><dd id="sumRoom"></dd></div><div><dt>Check-in</dt><dd id="sumStart"></dd></div><div><dt>Check-out</dt><dd id="sumEnd"></dd></div><div><dt>Nights</dt><dd id="sumNights"></dd></div><div><dt>Guests</dt><dd id="sumGuests"></dd></div></dl>
        <div class="summary-divider"></div><dl class="summary-list"><div><dt>Nightly rate</dt><dd id="sumRate"></dd></div><div><dt>Deposit</dt><dd id="sumDeposit"></dd></div></dl>
        <div class="summary-total"><small>Estimated total</small><strong id="sumTotal"></strong></div><div id="avail" class="msg ok"></div><div id="bookingError" class="msg bad booking-editor-error" hidden></div>
        <div class="booking-summary-actions"><button class="btn primary" id="saveBtn">${ui.bookingEditor.id ? "Save changes" : "Save booking"}</button><button type="button" class="btn" data-action="booking-back">Cancel</button></div>
      </aside></form>`;
    }

    function bookingFormRead() {
      const d = Object.fromEntries(new FormData($("#bf")));
      ["room", "rate", "female", "male", "deposit"].forEach(
        (k) => (d[k] = +d[k] || 0),
      );
      return d;
    }

    function fillBookingGuest(guest) {
      const form = $("#bf");
      ["name", "phone", "nation", "residence", "female", "male"].forEach(
        (key) => {
          if (form.elements[key] && guest[key] != null)
            form.elements[key].value = guest[key];
        },
      );
      $("#femaleCount").textContent = form.elements.female.value;
      $("#maleCount").textContent = form.elements.male.value;
      refreshBookingForm();
    }

    function refreshBookingForm() {
      const d = bookingFormRead(),
        n = nights(d.start, d.end),
        g = guests(d);
      const room = state.rooms.find((r) => r.id === d.room);
      const validDates = !!d.start && !!d.end && d.end > d.start;
      const conflict =
        validDates && bookingConflict(d, ui.bookingEditor.id);
      const valid =
        !!d.name.trim() && validDates && g > 0 && d.rate >= 0 && !conflict;
      const set = (selector, value) => {
        const el = $(selector);
        if (el) el.textContent = value;
      };
      set("#sumGuest", d.name.trim() || "—");
      set("#sumRoom", room ? `Room ${room.id} · ${room.type}` : "—");
      set(
        "#sumStart",
        d.start ? `${fmtShort(d.start)} ${d.start.slice(0, 4)}` : "—",
      );
      set(
        "#sumEnd",
        d.end ? `${fmtShort(d.end)} ${d.end.slice(0, 4)}` : "—",
      );
      set("#sumNights", validDates ? `${n}` : "—");
      set("#sumGuests", `${g}`);
      set("#sumRate", money(d.rate));
      set("#sumDeposit", money(d.deposit));
      set("#sumTotal", validDates ? money(d.rate * n) : "—");
      set(
        "#stayLength",
        validDates ? `${n} night${n === 1 ? "" : "s"}` : "—",
      );
      const hint = $("#roomHint");
      if (hint)
        hint.innerHTML = conflict
          ? `${icon("alert", "sm")} Room unavailable for selected dates`
          : `${icon("check", "sm")} Available for selected dates`;
      const availability = $("#avail");
      availability.className = conflict
        ? "msg bad"
        : !validDates
          ? "msg info"
          : "msg ok";
      availability.innerHTML = conflict
        ? `${icon("alert", "sm")}<span>Room ${d.room} is already booked for these dates.</span>`
        : !validDates
          ? `${icon("info", "sm")}<span>Choose a valid check-in and check-out date.</span>`
          : `${icon("check", "sm")}<span>Room ${d.room} is free on these dates.</span>`;
      $("#saveBtn").disabled = !valid;
      ui.bookingEditor.data = d;
      return valid;
    }

    function saveBookingForm() {
      const error = $("#bookingError");
      if (!refreshBookingForm()) {
        error.hidden = false;
        error.innerHTML = `${icon("alert", "sm")}<span>Enter a guest name, valid dates, at least one guest, and an available room.</span>`;
        return;
      }
      const d = bookingFormRead(),
        old = state.bookings.find((x) => x.id === ui.bookingEditor.id);
      d.name = d.name.trim();
      if (old) Object.assign(old, d);
      else
        state.bookings.push({
          ...d,
          id: Math.max(1000, ...state.bookings.map((x) => x.id)) + 1,
          status: "Reserved",
        });
      save();
      ui.bookingEditor = null;
      render();
      toast(old ? "Booking updated" : "Booking saved");
    }

    /* Refined booking details and front desk actions. */
    function manage(id, mode) {
      const b = state.bookings.find((x) => x.id === id);
      if (!b) return;
      if (mode === "cancel") {
        show(`${dlgHead(`Cancel booking BK-${id}`)}<p class="dlg-sub"><b>${esc(b.name)}</b><span>Room ${b.room} · ${fmtShort(b.start)} – ${fmtShort(b.end)}</span></p>
          <div class="fields"><div><label class="fl" for="cDate">Cancellation date</label><input class="input" id="cDate" type="date" value="${ui.today}"></div><div><label class="fl" for="cWhy">Reason</label><select class="input" id="cWhy"><option>Guest cancelled</option><option>No-show</option><option>Other</option></select></div></div>
          <div class="msg bad">${icon("alert", "sm")}<span>The room becomes available again. The booking stays in the register as Cancelled.</span></div>
          <div class="dlg-actions"><button class="btn" data-action="manage" data-id="${id}">Back</button><div class="right"><button class="btn danger" data-action="do-cancel" data-id="${id}">Confirm cancellation</button></div></div>`);
        modal.classList.add("manage-dialog");
        return;
      }
      const room = state.rooms.find((r) => r.id === b.room);
      const isReserved = b.status === "Reserved",
        isInHouse = b.status === "Checked-in";
      const active =
        b.status === "Reserved"
          ? 0
          : b.status === "Checked-in"
            ? 1
            : b.status === "Checked-out"
              ? 2
              : -1;
      const steps = ["Reserved", "Checked-in", "Checked-out"];
      const timeline =
        active >= 0
          ? `<div class="manage-timeline" aria-label="Booking status">${steps.map((step, i) => `<div class="manage-step ${i <= active ? "complete" : ""} ${i < active ? "progressed" : ""}"><span class="step-mark">${i <= active ? icon("check") : ""}</span><span>${step}</span></div>`).join("")}</div>`
          : `<div class="msg bad">${icon("alert", "sm")}<span>This booking was cancelled.</span></div>`;
      const dateLabel = isReserved
        ? "Actual check-in date"
        : "Actual check-out date";
      const actionDate = isReserved ? b.start : ui.today;
      const dateId =
        isReserved || isInHouse
          ? `<div class="manage-date"><label class="fl" for="actDate">${dateLabel}</label><input class="input" id="actDate" type="date" value="${actionDate}"><p class="help">${isReserved ? `Must fall within the booked stay: ${fmtShort(b.start)} to ${fmtShort(addDays(b.end, -1))}` : `Cannot be before check-in (${fmtShort(b.actualIn)}) or after ${fmtShort(b.end)}`}</p><div class="msg bad manage-error" id="err" hidden></div></div>`
          : "";
      const actions = isReserved
        ? `<button class="btn danger" data-action="manage" data-id="${id}" data-mode="cancel">Cancel booking</button><div class="right"><button class="btn" data-action="edit-booking" data-id="${id}">Edit booking</button><button class="btn primary" data-action="transition" data-id="${id}" data-to="Checked-in">Check in guest</button></div>`
        : isInHouse
          ? `<span></span><div class="right"><button class="btn" data-action="close">Close</button><button class="btn primary" data-action="transition" data-id="${id}" data-to="Checked-out">Check out guest</button></div>`
          : `<span></span><div class="right"><button class="btn" data-action="close">Close</button></div>`;
      show(`<div class="manage-content"><div class="dlg-head"><h2 id="dlgTitle">Booking BK-${id} ${pill(b.status)}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div>
        <p class="manage-guest"><strong>${esc(b.name)}</strong><small>Room ${b.room} · ${esc(room?.type || "Room")} · ${esc(b.nation)}, resides in ${esc(b.residence)}</small></p>
        <div class="manage-metrics"><div><span class="label">Stay</span><strong>${fmtShort(b.start)} – ${fmtShort(b.end)} ${b.end.slice(0, 4)}</strong><small>${nights(b.start, b.end)} nights</small></div><div><span class="label">Guests</span><strong>${guests(b)}</strong><small>${b.female} female · ${b.male} male</small></div><div><span class="label">Estimate</span><strong>${money(estimate(b))}</strong><small>${money(b.rate)} per night</small></div></div>
        ${timeline}${dateId}<div class="manage-actions">${actions}</div></div>`);
      modal.classList.add("manage-dialog");
    }

    /* ---- room dialog (from the availability grid) ---- */
    function roomDialog(id) {
      const r = state.rooms.find((x) => x.id === id),
        st = roomStatus(r);
      const cur = state.bookings.find(
        (b) => b.room === id && stay(b, ui.today),
      );
      show(`${dlgHead("Room " + id, pill(st))}
<p class="dlg-sub"><span>${cur ? `${esc(cur.name)} · until ${fmtShort(cur.end)}` : st === "Maintenance" ? "Not available for booking." : "No guest in the room today."}</span></p>
<form id="rf"><div class="fields">
  <div><label class="fl" for="r_type">Room type</label><select class="input" id="r_type" name="type">${["Standard", "Deluxe", "Family"].map((t) => `<option ${t === r.type ? "selected" : ""}>${t}</option>`).join("")}</select></div>
  <div><label class="fl" for="r_rate">Daily rate</label><input class="input" id="r_rate" name="rate" type="number" min="0" required value="${r.rate}"></div>
</div>
<label class="check"><input type="checkbox" name="maintenance" ${r.maintenance ? "checked" : ""}> Under maintenance</label>
<div class="msg bad" id="err" hidden></div>
<div class="dlg-actions"><button type="button" class="btn" data-action="new-booking" data-room="${id}" ${r.maintenance ? "disabled" : ""}>${icon("plus", "sm")}New booking</button>
  <div class="right"><button type="button" class="btn" data-action="close">Close</button><button class="btn primary">Save room</button></div></div></form>`);
      $("#rf").addEventListener("submit", (e) => {
        e.preventDefault();
        const f = e.target.elements;
        if (
          f.maintenance.checked &&
          state.bookings.some(
            (b) =>
              b.room === id &&
              ["Reserved", "Checked-in"].includes(b.status) &&
              b.end > ui.today,
          )
        ) {
          const err = $("#err");
          err.innerHTML =
            icon("alert", "sm") +
            "<span>Resolve the active reservation or stay first.</span>";
          err.hidden = false;
          return;
        }
        Object.assign(r, {
          type: f.type.value,
          rate: +f.rate.value,
          maintenance: f.maintenance.checked,
        });
        save();
        closeModal();
        render();
        toast(`Room ${id} updated`);
      });
    }  return { show, closeModal, toast, quickDialog, manage, transition, doCancel, bookingDialog, bookingFormView, bookingFormRead, fillBookingGuest, refreshBookingForm, saveBookingForm, roomDialog };
}