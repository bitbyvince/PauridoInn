/* Booking register, filters, sort, search, and front-desk row actions. */
export function createBookings(ctx) {
  const { state, ui, fmtShort, nights, pill, estimate, money, esc } = ctx;
function bookingsView() {
  const filters = [
    "All",
    "Reserved",
    "Checked-in",
    "Checked-out",
    "Cancelled",
  ];
  const counts = Object.fromEntries(
    filters.map((f) => [
      f,
      f === "All"
        ? state.bookings.length
        : state.bookings.filter((b) => b.status === f).length,
    ]),
  );
  const q = ui.search.trim().toLowerCase();
  const stayLabel = (b) => {
    const start = fmtShort(b.start),
      end = fmtShort(b.end);
    return start.split(" ")[1] === end.split(" ")[1]
      ? `${start.split(" ")[0]}–${end}`
      : `${start} – ${end}`;
  };
  const rows = state.bookings
    .filter(
      (b) =>
        ui.bookingFilter === "All" || b.status === ui.bookingFilter,
    )
    .filter(
      (b) =>
        !q ||
        `bk-${b.id} ${b.id} ${b.name} room ${b.room} ${b.status} ${b.nation} ${b.residence}`
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => {
      if (ui.bookingSort === "oldest")
        return a.start.localeCompare(b.start) || a.id - b.id;
      if (ui.bookingSort === "guest")
        return a.name.localeCompare(b.name);
      return b.start.localeCompare(a.start) || b.id - a.id;
    });
  const columns = `<thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Stay</th><th>Status</th><th>Estimate</th><th></th></tr></thead>`;
  const body = rows.length
    ? rows
        .map((b) => {
          const room = state.rooms.find((r) => r.id === b.room);
          const action =
            b.status === "Reserved"
              ? "Check in"
              : b.status === "Checked-in"
                ? "Check out"
                : "View";
          const mode =
            b.status === "Reserved"
              ? "checkin"
              : b.status === "Checked-in"
                ? "checkout"
                : "view";
          return `<tr><td class="strong">BK-${b.id}</td><td><span class="guest-name">${esc(b.name)}</span><span class="subline">${esc(b.nation)} · ${esc(b.residence)}</span></td><td>Room ${b.room}<span class="subline">${esc(room?.type || "Room")}</span></td><td>${stayLabel(b)} ${b.end.slice(0, 4)}<span class="subline">${nights(b.start, b.end)} nights</span></td><td>${pill(b.status)}</td><td class="estimate-value">${money(estimate(b))}</td><td class="action-cell"><button class="btn ${mode === "checkin" ? "primary" : ""}" data-action="manage" data-id="${b.id}">${action}</button></td></tr>`;
        })
        .join("")
    : `<tr><td colspan="7" class="booking-empty">No bookings match these filters.</td></tr>`;
  return `<div class="booking-toolbar"><div class="booking-tabs" role="tablist" aria-label="Filter bookings">${filters.map((f) => `<button class="booking-tab" role="tab" aria-selected="${ui.bookingFilter === f}" data-action="booking-filter" data-filter="${f}">${f}<span class="count">${counts[f]}</span></button>`).join("")}</div><label class="booking-sort">Sort<select aria-label="Sort bookings" id="bookingSort"><option value="newest" ${ui.bookingSort === "newest" ? "selected" : ""}>Newest first</option><option value="oldest" ${ui.bookingSort === "oldest" ? "selected" : ""}>Oldest first</option><option value="guest" ${ui.bookingSort === "guest" ? "selected" : ""}>Guest name</option></select></label></div><section class="panel booking-panel"><div class="panel-head"><h2>Booking register</h2></div><div class="table-wrap"><table class="booking-table">${columns}<tbody>${body}</tbody></table></div></section><p class="booking-summary">Showing ${rows.length} of ${counts[ui.bookingFilter]} booking${counts[ui.bookingFilter] === 1 ? "" : "s"}${q ? " · search applied" : ""}</p>`;
}  return { bookingsView };
}