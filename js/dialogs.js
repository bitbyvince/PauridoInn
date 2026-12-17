/* Booking forms, room dialogs, check-in/out, and cancellation flows. */
export function createDialogs(ctx) {
  const { state, save, ui, $, esc, money, icon, fmtShort, fmtRange, fmtLong, addDays, nights, guests, estimate, stay, roomStatus, bookingConflict, render, pill } = ctx;
    const modal = $("#modal");
    let pendingBookingPayment = null;
    function show(html) {
      modal.classList.remove("manage-dialog");
      modal.classList.remove("bill-dialog-modal");
      modal.classList.remove("bill-payment-confirm-modal");
      modal.classList.remove("guest-profile-dialog");
      modal.classList.remove("daily-save-modal");
      modal.classList.remove("monthly-close-modal");
      modal.classList.remove("settings-reset-modal");
      modal.classList.remove("settings-import-modal");
      modal.innerHTML = html;
      if (!modal.open) modal.showModal();
    }
    function closeModal() {
      if (modal.open) modal.close();
      modal.classList.remove("manage-dialog");
      modal.classList.remove("bill-dialog-modal");
      modal.classList.remove("bill-payment-confirm-modal");
      modal.classList.remove("guest-profile-dialog");
      modal.classList.remove("daily-save-modal");
      modal.classList.remove("monthly-close-modal");
      modal.classList.remove("settings-reset-modal");
      modal.classList.remove("settings-import-modal");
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

    function billAmounts(booking) {
      const items = Array.isArray(booking.billItems) ? booking.billItems : [];
      const extras = items.reduce((total, item) => total + Math.max(0, Number(item.amount) || 0), 0);
      const discount = Math.max(0, Number(booking.discountAmount) || 0);
      const tax = Math.max(0, Number(booking.taxAmount) || 0);
      const service = Math.max(0, Number(booking.serviceAmount) || 0);
      const total = Math.max(0, estimate(booking) + extras - discount + tax + service);
      const payments = Array.isArray(booking.payments) ? booking.payments : [];
      const received = payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount) || 0), 0);
      const deposit = Math.max(0, Number(booking.deposit) || 0);
      return { items, extras, discount, tax, service, total, payments, received, deposit, balance: Math.max(0, total - deposit - received) };
    }

    function bookingBill(id) {
      const booking = state.bookings.find((item) => item.id === Number(id));
      if (!booking) return;
      const room = state.rooms.find((item) => item.id === booking.room);
      const bill = billAmounts(booking);
      const nightsCount = nights(booking.start, booking.end);
      const extraNames = (state.extraCharges || []).map((item) => esc(item.name)).join(", ") || "No extra charges configured";
      const extraLines = bill.items.length
        ? bill.items.map((item) => `<div class="bill-line bill-indent"><span>${esc(item.name)}</span><strong>${money(item.amount)}</strong></div>`).join("")
        : `<div class="bill-line bill-indent"><span>Extras <small>${extraNames} · none posted</small></span><strong>${money(0)}</strong></div>`;
      const paymentLines = bill.payments.length
        ? bill.payments.map((payment) => `<div class="bill-line bill-indent"><span>${esc(payment.method)} <small>${esc(fmtShort(payment.date || ui.today))}${payment.receipt ? ` · ${esc(payment.receipt)}` : ""}</small></span><strong>${money(payment.amount)}</strong></div>`).join("")
        : `<div class="bill-line bill-indent"><span>Payments received <small>No payments yet</small></span><strong>${money(0)}</strong></div>`;
      const rateEnabled = !!(state.rateSettings?.tax || state.rateSettings?.service);
      show(`<div class="booking-bill-dialog">
        <div class="dlg-head bill-head"><h2>Bill · BK-${booking.id} ${pill(booking.status)}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div>
        <div class="bill-guest"><strong>${esc(booking.name)}</strong><small>Room ${booking.room} · ${esc(room?.type || "Room")} · ${fmtRange(booking.start, booking.end)} · ${guests(booking)} guest${guests(booking) === 1 ? "" : "s"}</small></div>
        <section class="bill-lines"><div class="bill-section-head"><strong>Charges</strong><span>${nightsCount} night${nightsCount === 1 ? "" : "s"}</span></div>
          <div class="bill-line"><span>Room ${booking.room} · ${esc(room?.type || "Room")} <small>${money(booking.rate || room?.rate || 0)} × ${nightsCount} nights</small></span><strong>${money(estimate(booking))}</strong></div>
          ${extraLines}
          <div class="bill-line"><span>Discount <small>${bill.discount ? "Applied" : "None"}</small></span><strong>−${money(bill.discount)}</strong></div>
          <div class="bill-line"><span>Tax and service charge <small>${rateEnabled ? "On" : "Off"}</small></span><strong>${money(bill.tax + bill.service)}</strong></div>
          <div class="bill-line bill-total"><strong>Total</strong><strong>${money(bill.total)}</strong></div>
          <div class="bill-line"><span>Deposit paid</span><strong>−${money(bill.deposit)}</strong></div>
          ${paymentLines}
        </section>
        <div class="bill-balance"><span><small>Balance due</small><small>Due at check-out on ${fmtShort(booking.end)}</small></span><strong>${money(bill.balance)}</strong></div>
        <form class="bill-payment" id="bookingPaymentForm" data-booking-id="${booking.id}">
          <div class="bill-section-head"><strong>Record payment</strong><small>Receipt no. assigned on save</small></div>
          <div class="bill-payment-fields"><label class="bill-field">Method<select class="input" name="method"><option>Cash</option><option>GCash</option><option>Card</option><option>Bank transfer</option><option>Other</option></select></label><label class="bill-field">Amount<input class="input" name="amount" type="number" min="0.01" max="${bill.balance.toFixed(2)}" step="0.01" value="${bill.balance.toFixed(2)}" ${bill.balance <= 0 ? "disabled" : "required"}></label></div>
          <p class="bill-error" id="billPaymentError" hidden></p>
          <div class="bill-actions"><button type="button" class="btn" data-action="close">Close</button><span></span><button type="button" class="btn" data-action="bill-print" data-id="${booking.id}">Print bill</button><button class="btn primary" type="submit" ${bill.balance <= 0 ? "disabled" : ""}>Record payment</button></div>
        </form>
      </div>`);
      modal.classList.add("bill-dialog-modal");
    }

    function saveBookingPayment(form) {
      const booking = state.bookings.find((item) => item.id === Number(form.dataset.bookingId));
      if (!booking) return;
      const amount = Number(form.elements.amount.value);
      const bill = billAmounts(booking);
      const error = $("#billPaymentError");
      if (!Number.isFinite(amount) || amount <= 0) {
        error.textContent = "Enter a payment amount greater than zero.";
        error.hidden = false;
        return;
      }
      if (amount > bill.balance + 0.0001) {
        error.textContent = `Payment cannot exceed the balance due of ${money(bill.balance)}.`;
        error.hidden = false;
        return;
      }
      pendingBookingPayment = { bookingId: booking.id, amount, method: form.elements.method.value };
      show(`<div class="payment-confirmation">
        <div class="dlg-head"><h2>Confirm payment</h2><button class="icon-btn" data-action="bill-payment-cancel" aria-label="Close">${icon("close", "sm")}</button></div>
        <p class="payment-confirmation-copy">Review the payment before adding it to this booking.</p>
        <div class="payment-confirmation-booking"><span>Booking</span><strong>BK-${booking.id} · ${esc(booking.name)}</strong></div>
        <div class="payment-confirmation-row"><span>Method</span><strong>${esc(pendingBookingPayment.method)}</strong></div>
        <div class="payment-confirmation-amount"><span>Amount received</span><strong>${money(amount)}</strong></div>
        <p class="payment-confirmation-note">A receipt number will be assigned when the payment is saved.</p>
        <div class="payment-confirmation-actions"><button class="btn" data-action="bill-payment-cancel">Cancel</button><button class="btn primary" data-action="bill-payment-confirm">Confirm payment</button></div>
      </div>`);
      modal.classList.add("bill-payment-confirm-modal");
    }

    function cancelBookingPayment() {
      const bookingId = pendingBookingPayment?.bookingId;
      pendingBookingPayment = null;
      if (bookingId) bookingBill(bookingId);
      else closeModal();
    }

    function confirmBookingPayment() {
      const pending = pendingBookingPayment;
      if (!pending) return;
      const booking = state.bookings.find((item) => item.id === pending.bookingId);
      if (!booking) { pendingBookingPayment = null; closeModal(); return; }
      const bill = billAmounts(booking);
      if (pending.amount > bill.balance + 0.0001) {
        pendingBookingPayment = null;
        bookingBill(booking.id);
        toast("The balance changed. Review the bill and try again.");
        return;
      }
      const payments = Array.isArray(booking.payments) ? booking.payments : (booking.payments = []);
      const receipt = `RCP-${booking.id}-${String(payments.length + 1).padStart(3, "0")}`;
      payments.push({ amount: pending.amount, method: pending.method, date: ui.today, receipt });
      pendingBookingPayment = null;
      save();
      bookingBill(booking.id);
      toast(`Payment recorded · ${receipt}`);
    }

    function printBookingBill(id) {
      const booking = state.bookings.find((item) => item.id === Number(id));
      if (!booking) return;
      const room = state.rooms.find((item) => item.id === booking.room);
      const bill = billAmounts(booking);
      const popup = window.open("", "_blank", "width=760,height=900");
      if (!popup) { toast("Allow pop-ups to print the bill."); return; }
      popup.opener = null;
      const paymentRows = bill.payments.map((payment) => `<tr><td>${esc(payment.date || ui.today)}</td><td>${esc(payment.method)}</td><td>${esc(payment.receipt || "—")}</td><td>${money(payment.amount)}</td></tr>`).join("") || `<tr><td colspan="4">No payments received</td></tr>`;
      popup.document.open();
      popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Bill BK-${booking.id}</title><style>body{font:14px Arial,sans-serif;color:#20334d;margin:40px}header{display:flex;justify-content:space-between;border-bottom:1px solid #e0e7ef;padding-bottom:18px}h1{font-size:22px;margin:0 0 6px}h2{font-size:16px;margin:24px 0 10px}.muted{color:#687b91;font-size:12px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #e0e7ef}th{background:#f2f5f9;color:#687b91;font-size:12px}.amount{text-align:right}.total{font-weight:700;background:#f2f5f9}.balance{display:flex;justify-content:space-between;align-items:center;margin-top:18px;padding:14px;background:#f2f7ff;border-radius:8px;font-weight:700;font-size:20px}@media print{body{margin:0}}</style></head><body><header><div><h1>${esc(state.name)}</h1><div class="muted">Itemized bill · BK-${booking.id}</div></div><div style="text-align:right"><strong>${esc(booking.status)}</strong><div class="muted">${esc(ui.today)}</div></div></header><p><strong>${esc(booking.name)}</strong><br><span class="muted">Room ${booking.room} · ${esc(room?.type || "Room")} · ${fmtRange(booking.start, booking.end)}</span></p><h2>Charges</h2><table><thead><tr><th>Description</th><th>Quantity</th><th class="amount">Amount</th></tr></thead><tbody><tr><td>Room ${booking.room} · ${esc(room?.type || "Room")}</td><td>${nights(booking.start, booking.end)} nights</td><td class="amount">${money(estimate(booking))}</td></tr>${bill.items.map((item) => `<tr><td>${esc(item.name)}</td><td>1</td><td class="amount">${money(item.amount)}</td></tr>`).join("")}<tr><td>Discount</td><td></td><td class="amount">−${money(bill.discount)}</td></tr><tr><td>Tax and service charge</td><td></td><td class="amount">${money(bill.tax + bill.service)}</td></tr><tr class="total"><td colspan="2">Total</td><td class="amount">${money(bill.total)}</td></tr><tr><td colspan="2">Deposit paid</td><td class="amount">−${money(bill.deposit)}</td></tr></tbody></table><h2>Payments received</h2><table><thead><tr><th>Date</th><th>Method</th><th>Receipt</th><th class="amount">Amount</th></tr></thead><tbody>${paymentRows}</tbody></table><div class="balance"><span>Balance due</span><span>${money(bill.balance)}</span></div><script>window.addEventListener('load',()=>window.print())<\/script></body></html>`);
      popup.document.close();
    }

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
    function bookingDialog(id, roomId, guestName) {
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
    function bookingDialog(id, roomId, guestName) {
      if (modal.open) closeModal();
      ui.guestEditor = null;
      ui.roomEditor = null;
      const old = state.bookings.find((b) => b.id === id);
      const room =
        state.rooms.find((r) => r.id === roomId) ||
        state.rooms.find((r) => !r.maintenance);
      ui.bookingEditor = {
        id,
        data: old
          ? { ...old }
          : {
              name: guestName || "",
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
        ...new Set([...state.bookings.map((x) => x.name), ...(state.guests || []).map((x) => x.name)].filter(Boolean)),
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
          <div><label class="fl" for="f_source">Booking source</label><select class="input" id="f_source" name="source">${options(state.settingsLists?.bookingSources || ["Phone", "Walk-in", "Website", "Online travel agency", "Email", "Other"], b.source || "Phone")}</select></div>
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
      const maxGuests = room?.capacity || roomCapacity[room?.type] || 20;
      const overCapacity = !!room && g > maxGuests;
      const valid =
        !!d.name.trim() && validDates && g > 0 && d.rate >= 0 && !conflict && !overCapacity;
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
          : overCapacity
            ? `${icon("alert", "sm")} Room capacity is ${maxGuests} guest${maxGuests === 1 ? "" : "s"}`
          : `${icon("check", "sm")} Available for selected dates`;
      const availability = $("#avail");
      availability.className = conflict
        ? "msg bad"
        : overCapacity
          ? "msg bad"
        : !validDates
          ? "msg info"
          : "msg ok";
      availability.innerHTML = conflict
        ? `${icon("alert", "sm")}<span>Room ${d.room} is already booked for these dates.</span>`
        : overCapacity
          ? `${icon("alert", "sm")}<span>Room ${d.room} allows up to ${maxGuests} guests. Reduce the guest count or select another room.</span>`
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
        error.innerHTML = `${icon("alert", "sm")}<span>Enter a guest name, valid dates, at least one guest, and a room that is available and has enough capacity.</span>`;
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
      const bill = billAmounts(b);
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
        <div class="manage-balance"><div><span>Balance due</span><strong>${money(bill.balance)}</strong></div><div><small>Estimated total ${money(bill.total)}</small><small>Deposit paid ${money(bill.deposit)}</small></div><button type="button" class="btn sm" data-action="bill-view" data-id="${id}">View bill</button></div>
        ${timeline}${dateId}<div class="manage-actions">${actions}</div></div>`);
      modal.classList.add("manage-dialog");
    }

    /* ---- room editor page ---- */
    const roomCapacity = { Standard: 3, Deluxe: 4, Family: 6 };
    function roomDialog(id, isNew = false) {
      const room = state.rooms.find((x) => x.id === id);
      const source = room || { id, type: "Standard", rate: 2500, capacity: 3, maintenance: false, notes: "", maintenanceUntil: "" };
      ui.bookingEditor = null;
      ui.guestEditor = null;
      ui.page = "rooms";
      ui.roomEditor = { id, isNew, data: { type: source.type, rate: source.rate, capacity: source.capacity || roomCapacity[source.type] || 3, maintenance: !!source.maintenance, maintenanceUntil: source.maintenanceUntil || "", notes: source.notes || "" } };
      render();
    }
    function roomFormRead() {
      const form = $("#roomForm");
      return { type: form.elements.namedItem("type").value, rate: +form.elements.namedItem("rate").value || 0, capacity: +form.elements.namedItem("capacity").value || 0, maintenance: form.elements.namedItem("maintenance").checked, maintenanceUntil: form.elements.namedItem("maintenanceUntil").value, notes: form.elements.namedItem("notes").value.trim() };
    }
    function roomFormStatus(roomId, maintenance) {
      if (maintenance) return "Maintenance";
      if (state.bookings.some((booking) => booking.room === roomId && stay(booking, ui.today))) return "Occupied";
      if (state.bookings.some((booking) => booking.room === roomId && booking.status === "Reserved" && booking.start <= ui.today && ui.today < booking.end)) return "Reserved";
      return "Available";
    }
    function roomMaintenanceConflict(roomId) {
      return state.bookings.some((booking) => booking.room === roomId && ["Reserved", "Checked-in"].includes(booking.status) && booking.end > ui.today);
    }
    function refreshRoomForm() {
      const editor = ui.roomEditor;
      if (!editor || !$("#roomForm")) return;
      const d = roomFormRead();
      Object.assign(editor.data, d);
      const status = roomFormStatus(editor.id, d.maintenance);
      const stayCount = state.bookings.filter((b) => b.room === editor.id && b.start.slice(0, 7) === ui.month && b.status !== "Cancelled").length;
      const next = state.bookings.filter((b) => b.room === editor.id && b.status === "Reserved" && b.start >= ui.today).sort((a, b) => a.start.localeCompare(b.start))[0];
      $("#roomSummaryType").textContent = d.type;
      $("#roomSummaryCapacity").textContent = d.capacity;
      $("#roomSummaryRate").textContent = money(d.rate);
      $("#roomSummaryStatus").innerHTML = pill(status);
      $("#roomSummaryNotes").textContent = d.notes || (d.maintenance ? "Maintenance" : "None");
      $("#roomSummaryStays").textContent = stayCount;
      $("#roomSummaryArrival").textContent = next ? fmtShort(next.start) + ` ${next.start.slice(0, 4)}` : "None";
      $("#roomStatusCurrent").innerHTML = pill(status);
      const current = state.bookings.find((b) => b.room === editor.id && stay(b, ui.today));
      $("#roomStatusReservation").textContent = next ? `Reserved from ${fmtShort(next.start)} · ${next.name} (BK-${next.id})` : current ? `Occupied by ${current.name}` : "No upcoming reservations";
      $("#roomMaintenanceDate").disabled = !d.maintenance;
      const error = $("#roomFormError");
      const hasConflict = roomMaintenanceConflict(editor.id);
      const maintenanceToggle = $("#roomMaintenance");
      maintenanceToggle.disabled = hasConflict && !d.maintenance;
      error.innerHTML = hasConflict
        ? d.maintenance
          ? `${icon("alert", "sm")}<span><strong>Resolve active reservations first.</strong><br>Room ${editor.id} has a reservation or active stay. Cancel or move it before keeping the room in maintenance.</span>`
          : `${icon("alert", "sm")}<span><strong>Maintenance is unavailable.</strong><br>Room ${editor.id} has a reservation or active stay. Resolve it before placing the room in maintenance.</span>`
        : "";
      error.hidden = !hasConflict;
    }
    function roomFormView() {
      const editor = ui.roomEditor;
      const d = editor.data;
      const current = state.bookings.find((b) => b.room === editor.id && stay(b, ui.today));
      const next = state.bookings.filter((b) => b.room === editor.id && b.status === "Reserved" && b.start >= ui.today).sort((a, b) => a.start.localeCompare(b.start))[0];
      const status = roomFormStatus(editor.id, d.maintenance);
      const stayCount = state.bookings.filter((b) => b.room === editor.id && b.start.slice(0, 7) === ui.month && b.status !== "Cancelled").length;
      const arrival = next ? fmtShort(next.start) + ` ${next.start.slice(0, 4)}` : "None";
      const bookingAction = `<button type="button" class="btn" data-action="new-booking" data-room="${editor.id}" ${d.maintenance || editor.isNew ? "disabled" : ""}>New booking</button>`;
      return `<a class="booking-back" href="#/rooms" data-action="room-cancel">${icon("arrow-left", "sm")}Back to rooms</a>
        <form id="roomForm" class="booking-editor-layout room-form-layout" novalidate><div class="booking-editor-main">
          <section class="panel booking-form-card"><h2>Room details</h2><p class="section-help">Saved once and used for new bookings and reports.</p>
            <div class="fields"><div><label class="fl" for="roomNumber">Room number</label><input class="input readonly" id="roomNumber" value="Room ${editor.id}" readonly><p class="help">Fixed. Room numbers can't be changed.</p></div>
              <div><label class="fl" for="roomCapacity">Maximum guests</label><input class="input" id="roomCapacity" name="capacity" type="number" min="1" max="20" required value="${d.capacity}"></div>
              <div><label class="fl" for="roomType">Room type</label><select class="input" id="roomType" name="type">${["Standard", "Deluxe", "Family"].map((type) => `<option ${type === d.type ? "selected" : ""}>${type}</option>`).join("")}</select></div>
              <div><label class="fl" for="roomRate">Daily rate (₱)</label><input class="input" id="roomRate" name="rate" type="number" min="0" required value="${d.rate}"></div>
            </div>
          </section>
          <section class="panel booking-form-card"><h2>Status</h2><p class="section-help">Only Maintenance is set by hand. Available, Reserved and Occupied come from bookings.</p>
            <div class="room-status-line"><span>Current status</span><span id="roomStatusCurrent">${pill(status)}</span><span id="roomStatusReservation">${next ? `Reserved from ${fmtShort(next.start)} · ${esc(next.name)} (BK-${next.id})` : current ? `Occupied by ${esc(current.name)}` : "No upcoming reservations"}</span></div>
            <label class="check room-maintenance-check"><input type="checkbox" id="roomMaintenance" name="maintenance" ${d.maintenance ? "checked" : ""} ${roomMaintenanceConflict(editor.id) && !d.maintenance ? "disabled" : ""}><span><strong>Maintenance</strong><small>Takes the room out of service so it can't be booked.</small></span></label>
            <div id="roomFormError" class="msg bad" hidden></div>
            <div class="room-date-field"><label class="fl" for="roomMaintenanceDate">Back in service (on maintenance only)</label><input class="input" id="roomMaintenanceDate" name="maintenanceUntil" type="date" value="${esc(d.maintenanceUntil)}" ${d.maintenance ? "" : "disabled"}></div>
          </section>
          <section class="panel booking-form-card"><h2>Notes</h2><label class="fl" for="roomNotes">Room notes</label><textarea class="input" id="roomNotes" name="notes" placeholder="Reason for maintenance, repairs needed, or anything housekeeping and the front desk should know about this room.">${esc(d.notes)}</textarea></section>
        </div><aside class="panel booking-summary-card room-summary-card"><h2>Room summary</h2><dl class="summary-list"><div><dt>Room</dt><dd>Room ${editor.id}</dd></div><div><dt>Type</dt><dd id="roomSummaryType">${esc(d.type)}</dd></div><div><dt>Max guests</dt><dd id="roomSummaryCapacity">${d.capacity}</dd></div><div><dt>Rate per night</dt><dd id="roomSummaryRate">${money(d.rate)}</dd></div><div><dt>Status</dt><dd id="roomSummaryStatus">${pill(status)}</dd></div><div><dt>Notes</dt><dd id="roomSummaryNotes">${esc(d.notes || (d.maintenance ? "Maintenance" : "None"))}</dd></div></dl><div class="summary-divider"></div><dl class="summary-list"><div><dt>Stays this month</dt><dd id="roomSummaryStays">${stayCount}</dd></div><div><dt>Next arrival</dt><dd id="roomSummaryArrival">${arrival}</dd></div></dl>
            <div class="msg ok room-summary-note">Status comes from bookings. Only Maintenance is set by hand.</div><div class="msg info room-summary-note">Type, capacity and rate feed new bookings and the daily and monthly reports. Changes apply to future records.</div>
            <div class="booking-summary-actions"><button class="btn primary" type="submit">Save room</button>${bookingAction}<button class="btn" type="button" data-action="room-cancel">Cancel</button></div>
          </aside></form>`;
    }
    function saveRoom() {
      const editor = ui.roomEditor;
      if (!editor) return;
      const d = roomFormRead();
      if (!d.type || d.rate <= 0 || d.capacity < 1 || d.capacity > 20) {
        const error = $("#roomFormError");
        error.innerHTML = `${icon("alert", "sm")}<span>Enter a room type, a positive rate, and a maximum guest count from 1 to 20.</span>`;
        error.hidden = false;
        return;
      }
      const conflict = d.maintenance && roomMaintenanceConflict(editor.id);
      if (conflict) {
        const error = $("#roomFormError");
        error.innerHTML = `${icon("alert", "sm")}<span><strong>Resolve active reservations first.</strong><br>Room ${editor.id} has a reservation or active stay. Cancel or move it before putting the room in maintenance.</span>`;
        error.hidden = false;
        return;
      }
      const room = state.rooms.find((x) => x.id === editor.id);
      const record = { id: editor.id, ...d };
      if (room) Object.assign(room, record); else state.rooms.push(record);
      if (editor.isNew) {
        ui.roomFilter = ui.roomType = "All";
        ui.roomDirectoryPage = ui.roomCalendarPage = Math.ceil(state.rooms.length / 10);
      }
      save();
      ui.roomEditor = null;
      ui.page = "rooms";
      render();
      toast(`Room ${editor.id} saved`);
    }

    function guestDialog(name) {
      ui.bookingEditor = null;
      ui.roomEditor = null;
      const profile = (state.guests || []).find((guest) => guest.name.toLowerCase() === String(name || "").toLowerCase());
      const previous = state.bookings.filter((booking) => booking.name.toLowerCase() === String(name || "").toLowerCase()).sort((a, b) => b.start.localeCompare(a.start))[0];
      const existing = profile || previous || {};
      ui.guestEditor = { id: profile?.id, sourceName: name || "", data: { name: existing.name || "", sex: existing.sex || "", birthDate: existing.birthDate || "", nation: existing.nation || "Filipino", residence: existing.residence || "Philippines", province: existing.province || "", phone: existing.phone || "", email: existing.email || "", idType: existing.idType || "", idNumber: existing.idNumber || "", notes: existing.notes || "" }, allowDuplicate: false };
      render();
    }

    function guestFormRead() {
      return Object.fromEntries(new FormData($("#guestForm")));
    }

    function findGuestDuplicate(name) {
      const q = name.trim().toLowerCase();
      if (!q) return null;
      if (ui.guestEditor?.sourceName && ui.guestEditor.sourceName.toLowerCase() === q) return null;
      const profile = (state.guests || []).find((guest) => guest.name.trim().toLowerCase() === q);
      const booking = state.bookings.find((item) => item.name.trim().toLowerCase() === q);
      return profile || booking ? { profile, booking, name: profile?.name || booking?.name } : null;
    }

    function guestFormView() {
      const d = ui.guestEditor.data;
      const options = (values, selected, placeholder) => `${placeholder ? `<option value="">${placeholder}</option>` : ""}${values.map((value) => `<option value="${esc(value)}" ${value === selected ? "selected" : ""}>${esc(value)}</option>`).join("")}`;
      const field = (label, key, type = "text", extra = "") => `<div><label class="fl" for="g_${key}">${label}</label><input class="input" id="g_${key}" name="${key}" type="${type}" ${extra} value="${esc(d[key] || "")}"></div>`;
      const countries = ["Philippines", "Canada", "South Korea", "United States", "Japan", "Australia", "United Kingdom", "Other"];
      const nationalities = ["Filipino", "Canadian", "South Korean", "American", "Japanese", "Australian", "British", "Other"];
      const provinces = ["Metro Manila", "Cebu", "Bohol", "Batangas", "Palawan", "Davao", "Other"];
      return `<a class="booking-back" href="#/guests" data-action="guest-cancel">${icon("arrow-left", "sm")}Back to guests</a>
        <form id="guestForm" class="booking-editor-layout guest-form-layout" novalidate><div class="booking-editor-main">
          <section class="panel booking-form-card guest-form-card"><h2>Guest details</h2><p class="section-help">Saved once and reused for future bookings.</p>
            <div class="fields"><div><label class="fl" for="g_name">Full name</label><input class="input" id="g_name" name="name" required autocomplete="name" value="${esc(d.name)}"></div>
              <div><label class="fl" for="g_sex">Sex</label><select class="input" id="g_sex" name="sex">${options(["Female", "Male", "Other", "Prefer not to say"], d.sex, "Select sex")}</select></div>
            </div><div class="guest-duplicate" id="guestDuplicate" hidden></div>
            <div class="fields guest-birth-fields">${field("Birthdate", "birthDate", "date", `max="${ui.today}"`)}<div><label class="fl" for="g_age">Age</label><input class="input" id="g_age" readonly placeholder="Calculated from birthdate"></div></div>
          </section>
          <section class="panel booking-form-card guest-form-card"><h2>Nationality and residence</h2><p class="section-help">Choose from the standard country list.</p><div class="fields">
            <div><label class="fl" for="g_nation">Nationality</label><select class="input" id="g_nation" name="nation">${options(nationalities, d.nation)}</select></div>
            <div><label class="fl" for="g_residence">Country of residence</label><select class="input" id="g_residence" name="residence">${options(countries, d.residence)}</select></div>
            <div><label class="fl" for="g_province">Province or city</label><select class="input" id="g_province" name="province">${options(provinces, d.province, "Select province or city")}</select><p class="help">Asked for guests living in the Philippines.</p></div>
          </div></section>
          <section class="panel booking-form-card guest-form-card"><h2>Contact and identification</h2><p class="section-help">ID is verified again at check-in.</p><div class="fields">
            ${field("Contact number", "phone", "tel", 'autocomplete="tel" placeholder="Optional"')}${field("Email", "email", "email", 'autocomplete="email" placeholder="Optional"')}
            <div><label class="fl" for="g_idType">ID type</label><select class="input" id="g_idType" name="idType">${options(state.settingsLists?.idTypes || ["Passport", "Driver's license", "National ID", "Other"], d.idType, "Select ID type")}</select></div>
            ${field("ID number", "idNumber", "text", 'placeholder="Optional"')}
          </div></section>
          <section class="panel booking-form-card guest-form-card"><h2>Notes</h2><p class="section-help">Visible to the front desk on every booking.</p><label class="fl" for="g_notes">Guest notes</label><textarea class="input" id="g_notes" name="notes" placeholder="Preferences or anything the front desk should remember about this guest.">${esc(d.notes || "")}</textarea></section>
        </div>
        <aside class="panel booking-summary-card guest-summary-card"><h2>Guest summary</h2><dl class="summary-list guest-summary-list">
          <div><dt>Name</dt><dd id="gs_name"></dd></div><div><dt>Sex</dt><dd id="gs_sex"></dd></div><div><dt>Age</dt><dd id="gs_age"></dd></div><div><dt>Nationality</dt><dd id="gs_nation"></dd></div><div><dt>Residence</dt><dd id="gs_residence"></dd></div><div><dt>Province or city</dt><dd id="gs_province"></dd></div><div><dt>Contact number</dt><dd id="gs_phone"></dd></div><div><dt>ID</dt><dd id="gs_id"></dd></div>
        </dl><div class="summary-divider"></div><div class="guest-completeness"><span>Details on file</span><strong id="guestComplete"></strong></div><div class="msg info guest-summary-note">${icon("info", "sm")}<span>Nationality, residence, sex and age feed the DOT reports.</span></div>
          <div class="booking-summary-actions"><button type="button" class="btn primary" id="guestSaveBtn" data-action="guest-save">${ui.guestEditor.id ? "Save changes" : "Save guest"}</button><button type="button" class="btn" id="guestSaveBookingBtn" data-action="guest-save-booking">Save and create booking</button><button type="button" class="btn" data-action="guest-cancel">Cancel</button></div>
        </aside></form>`;
    }

    function guestAge(value) {
      if (!value) return "";
      const [year, month, day] = value.split("-").map(Number);
      const [todayYear, todayMonth, todayDay] = ui.today.split("-").map(Number);
      return todayYear - year - (todayMonth < month || (todayMonth === month && todayDay < day) ? 1 : 0);
    }

    function refreshGuestForm() {
      const d = guestFormRead();
      const age = guestAge(d.birthDate);
      const duplicate = findGuestDuplicate(d.name);
      const set = (id, value) => { const el = $(id); if (el) el.textContent = value || "Not provided"; };
      $("#g_age").value = age === "" ? "" : `${age}`;
      set("#gs_name", d.name.trim());
      set("#gs_sex", d.sex);
      set("#gs_age", age === "" ? "" : `${age}`);
      set("#gs_nation", d.nation);
      set("#gs_residence", d.residence);
      set("#gs_province", d.province);
      set("#gs_phone", d.phone);
      set("#gs_id", d.idType && d.idNumber ? `${d.idType} · ${d.idNumber}` : "");
      const complete = [d.name.trim(), d.sex, d.birthDate, d.nation, d.residence, d.province, d.phone, d.email, d.idType && d.idNumber].filter(Boolean).length;
      set("#guestComplete", `${complete} of 9`);
      $("#guestSaveBtn").disabled = !d.name.trim();
      $("#guestSaveBookingBtn").disabled = !d.name.trim();
      const warning = $("#guestDuplicate");
      if (duplicate && !ui.guestEditor.allowDuplicate) {
        const booking = duplicate.booking;
        warning.hidden = false;
        warning.innerHTML = `${icon("alert", "sm")}<span><strong>Possible duplicate</strong><small>${esc(duplicate.name)} · ${esc(duplicate.profile?.nation || booking?.nation || "")} · ${esc(duplicate.profile?.residence || booking?.residence || "")}${booking ? ` · ${state.bookings.filter((b) => b.name.toLowerCase() === duplicate.name.toLowerCase()).length} stay` : ""}</small></span><button type="button" class="btn sm" data-action="guest-use-existing">Use existing</button><button type="button" class="btn sm" data-action="guest-create-anyway">Create anyway</button>`;
      } else warning.hidden = true;
      ui.guestEditor.data = d;
      return { d, duplicate };
    }

    function saveGuest(createBooking = false, allowDuplicate = false) {
      const { d, duplicate } = refreshGuestForm();
      const name = d.name.trim();
      if (!name) return;
      if (duplicate && !allowDuplicate && !ui.guestEditor.allowDuplicate) {
        ui.guestEditor.createBookingAfterSave = createBooking;
        return;
      }
      const guest = { id: ui.guestEditor.id || Date.now(), name, sex: d.sex, birthDate: d.birthDate, age: guestAge(d.birthDate), phone: d.phone.trim(), email: d.email.trim(), nation: d.nation, residence: d.residence, province: d.province, idType: d.idType, idNumber: d.idNumber.trim(), notes: d.notes.trim(), female: 0, male: 0, createdAt: ui.guestEditor.data.createdAt || ui.today };
      const existing = (state.guests || []).find((item) => item.id === ui.guestEditor.id);
      if (existing) Object.assign(existing, guest);
      else state.guests.push(guest);
      save();
      ui.guestEditor = null;
      render();
      toast("Guest saved");
      if (createBooking) bookingDialog(undefined, undefined, name);
    }

    function useExistingGuest() {
      const duplicate = findGuestDuplicate(guestFormRead().name);
      if (!duplicate) return;
      ui.guestEditor = null;
      render();
      if (duplicate.booking) manage(duplicate.booking.id);
      else viewGuest(duplicate.name);
    }

    function allowDuplicateGuest() {
      ui.guestEditor.allowDuplicate = true;
      saveGuest(!!ui.guestEditor.createBookingAfterSave, true);
    }

    function viewGuest(name) {
      const guest = (state.guests || []).find((item) => item.name.toLowerCase() === String(name).toLowerCase());
      const history = state.bookings.filter((item) => item.name.toLowerCase() === String(name).toLowerCase()).sort((a, b) => b.start.localeCompare(a.start));
      const latest = history[0];
      const details = guest || latest || { name };
      const age = details.age ?? guestAge(details.birthDate);
      const complete = [details.name, details.sex, details.birthDate, details.nation, details.residence, details.province, details.phone, details.email, details.idType && details.idNumber].filter(Boolean).length;
      const value = (x) => x ? esc(x) : "Not provided";
      const historyRows = history.length ? history.map((booking) => {
        const room = state.rooms.find((item) => item.id === booking.room);
        return `<button class="guest-history-row" data-action="manage" data-id="${booking.id}"><span><strong>BK-${booking.id}</strong><small>Room ${booking.room} · ${esc(room?.type || "Room")} · ${fmtRange(booking.start, booking.end)} · ${guests(booking)} guest${guests(booking) === 1 ? "" : "s"}</small></span>${pill(booking.status)}</button>`;
      }).join("") : `<p class="guest-history-empty">No stays on record.</p>`;
      const room = latest ? state.rooms.find((item) => item.id === latest.room) : null;
      const status = latest ? pill(latest.status) : `<span class="pill Guest">Guest</span>`;
      const stayLine = latest ? `${fmtRange(latest.start, latest.end)} ${latest.end.slice(0,4)}` : "No stays yet";
      const party = latest ? guests(latest) : 0;
      show(`<div class="guest-profile-content"><div class="guest-profile-head"><h2 id="dlgTitle">${esc(details.name)} ${status}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close", "sm")}</button></div>
        <p class="guest-profile-lead"><strong>${latest ? `Lead guest · Booking BK-${latest.id}` : "Guest profile"}</strong><small>${esc(details.nation || "Not provided")}, resides in ${esc(details.residence || "Not provided")}</small></p>
        <div class="guest-profile-metrics"><div><span>Stay</span><strong>${stayLine}</strong><small>${latest ? `${nights(latest.start, latest.end)} nights${latest.actualIn ? ` · night ${Math.max(1, nights(latest.start, ui.today) + 1)} of ${nights(latest.start, latest.end)}` : ""}` : ""}</small></div><div><span>Party</span><strong>${latest ? party : "—"}</strong><small>${latest ? `${latest.female} female · ${latest.male} male` : ""}</small></div><div><span>Room</span><strong>${room ? `Room ${room.id}` : "—"}</strong><small>${room ? `${esc(room.type)} · ${money(latest.rate)} per night` : ""}</small></div></div>
        <div class="guest-profile-section"><div class="guest-profile-section-head"><h3>Guest details</h3><span>${complete} of 9 details on file</span></div><div class="guest-detail-grid">
          <div><span>Nationality</span><strong>${value(details.nation)}</strong></div><div><span>Country of residence</span><strong>${value(details.residence)}</strong></div>
          <div><span>Province or city</span><strong>${value(details.province)}</strong></div><div><span>Sex and age</span><strong>${details.sex || age !== "" ? `${value(details.sex)}${age !== "" ? ` · ${age} years` : ""}` : "Not provided"}</strong></div>
          <div><span>Contact number</span><strong>${value(details.phone)}</strong></div><div><span>Email</span><strong>${value(details.email)}</strong></div>
          <div><span>ID type and number</span><strong>${details.idType && details.idNumber ? `${esc(details.idType)} · ${esc(details.idNumber)}` : "Not on file"}</strong></div><div><span>Special requests</span><strong>${value(details.notes) === "Not provided" ? "None noted" : value(details.notes)}</strong></div>
        </div></div>
        <div class="guest-profile-section"><div class="guest-profile-section-head"><h3>Stay history</h3><span>${history.length} stay${history.length === 1 ? "" : "s"} on record</span></div><div class="guest-history">${historyRows}</div></div>
        <div class="guest-profile-actions"><button class="btn" data-action="close">Close</button><span></span><button class="btn" data-action="guest-edit" data-name="${esc(details.name)}">Edit guest</button><button class="btn primary" data-action="new-booking" data-name="${esc(details.name)}">New booking</button></div></div>`);
      modal.classList.add("guest-profile-dialog");
    }

    return { show, closeModal, toast, quickDialog, manage, bookingBill, saveBookingPayment, cancelBookingPayment, confirmBookingPayment, printBookingBill, transition, doCancel, bookingDialog, bookingFormView, bookingFormRead, fillBookingGuest, refreshBookingForm, saveBookingForm, roomDialog, roomFormView, roomFormRead, refreshRoomForm, saveRoom, guestDialog, guestFormView, guestFormRead, refreshGuestForm, saveGuest, useExistingGuest, allowDuplicateGuest, viewGuest };
}
