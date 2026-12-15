/* Guest directory with booking-derived status, stay, and occupancy details. */
export function createGuests(ctx) {
  const { state, ui, daily, stay, guests, addDays, fmtShort, money, esc, pill } = ctx;

  function guestRows() {
    const byName = new Map();
    (state.guests || []).forEach((guest) => {
      byName.set(guest.name.trim().toLowerCase(), { ...guest, stays: 0, booking: null });
    });
    state.bookings.forEach((booking) => {
      const key = booking.name.trim().toLowerCase();
      const row = byName.get(key) || { ...booking, stays: 0, booking: null };
      row.stays += 1;
      if (!row.booking || booking.start >= row.booking.start) row.booking = booking;
      row.name = booking.name;
      row.nation = booking.nation || row.nation;
      row.residence = booking.residence || row.residence;
      row.phone = booking.phone || row.phone || "";
      byName.set(key, row);
    });
    return [...byName.values()];
  }

  function guestDateRange(booking) {
    if (!booking) return "—";
    const start = fmtShort(booking.start), end = fmtShort(booking.end);
    return start.split(" ")[1] === end.split(" ")[1]
      ? `${start.split(" ")[0]}–${end} ${booking.end.slice(0, 4)}`
      : `${start} – ${end} ${booking.end.slice(0, 4)}`;
  }

  function guestsView() {
    const all = guestRows();
    const statusOf = (row) => row.booking?.status || "Guest";
    const counts = Object.fromEntries(["All", "Reserved", "Checked-in", "Checked-out", "Cancelled"].map((filter) => [
      filter,
      filter === "All" ? all.length : all.filter((row) => statusOf(row) === filter).length,
    ]));
    const q = ui.search.trim().toLowerCase();
    const rows = all
      .filter((row) => ui.guestFilter === "All" || statusOf(row) === ui.guestFilter)
      .filter((row) => ui.guestNationality === "All" || row.nation === ui.guestNationality)
      .filter((row) => !q || `${row.name} ${row.phone || ""} ${row.nation || ""} ${row.residence || ""} ${row.booking ? `bk-${row.booking.id} ${row.booking.id}` : ""}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (ui.guestSort === "name") return a.name.localeCompare(b.name);
        if (ui.guestSort === "oldest") return (a.booking?.start || "9999").localeCompare(b.booking?.start || "9999");
        return (b.booking?.start || b.createdAt || "").localeCompare(a.booking?.start || a.createdAt || "");
      });

    const occupancy = daily(ui.today);
    const arrivals = state.bookings.filter((booking) => booking.status === "Reserved" && booking.start > ui.today && booking.start <= addDays(ui.today, 7));
    const countries = new Set(all.map((row) => row.residence).filter(Boolean)).size;
    const nationalities = [...new Set(all.map((row) => row.nation).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const peopleTotal = state.bookings.reduce((total, booking) => total + guests(booking), 0);
    const card = (label, value, note) => `<article class="guest-stat card"><span class="label">${label}</span><strong class="value">${value}</strong><span class="note">${note}</span></article>`;
    const tabs = ["All", "Reserved", "Checked-in", "Checked-out", "Cancelled"];
    const body = rows.length ? rows.map((row) => {
      const booking = row.booking;
      const room = booking ? state.rooms.find((item) => item.id === booking.room) : null;
      const status = statusOf(row);
      const primaryAction = status === "Reserved"
        ? `<button class="btn primary sm" data-action="manage" data-id="${booking.id}">Check in</button>`
        : status === "Checked-in"
          ? `<button class="btn sm" data-action="manage" data-id="${booking.id}">Check out</button>`
          : status === "Checked-out" || status === "Cancelled"
            ? `<button class="btn sm" data-action="new-booking" data-name="${esc(row.name)}">New booking</button>`
            : "";
      const viewAction = `<button class="btn sm" data-action="guest-view" data-name="${esc(row.name)}">View</button>`;
      return `<tr><td><span class="guest-name">${esc(row.name)}</span><span class="subline">${booking ? `BK-${booking.id} · ${row.stays} stay${row.stays === 1 ? "" : "s"}` : "Guest profile · No stays"}</span></td><td>${esc(row.nation || "—")}</td><td>${esc(row.residence || "—")}</td><td>${booking ? +booking.female || 0 : "—"}</td><td>${booking ? +booking.male || 0 : "—"}</td><td>${room ? `Room ${room.id}<span class="subline">${esc(room.type)}</span>` : "—"}</td><td>${guestDateRange(booking)}${booking ? `<span class="subline">${Math.max(0, Math.round((new Date(booking.end) - new Date(booking.start)) / 86400000))} nights</span>` : ""}</td><td>${booking ? pill(status) : `<span class="pill Guest">Guest</span>`}</td><td class="guest-actions"><div class="guest-action-buttons">${primaryAction}${viewAction}</div></td></tr>`;
    }).join("") : `<tr><td colspan="9" class="booking-empty">No guest records match these filters.</td></tr>`;

    return `<div class="guest-stats">${card("Guest records", all.length, "Saved in the register")}${card("Guests in house", occupancy[3], `${occupancy[4]} rooms occupied`)}${card("Arriving soon", arrivals.length, arrivals.length ? `${esc(arrivals[0].name)} · ${fmtShort(arrivals[0].start)}` : "No upcoming arrivals")}${card("Countries of residence", countries, `${nationalities.length} nationalit${nationalities.length === 1 ? "y" : "ies"}`)}</div>
      <div class="guest-toolbar"><div class="booking-tabs" role="tablist" aria-label="Filter guests">${tabs.map((filter) => `<button class="booking-tab" role="tab" aria-selected="${ui.guestFilter === filter}" data-action="guest-filter" data-filter="${filter}">${filter}<span class="count">${counts[filter]}</span></button>`).join("")}</div>
      <label class="booking-sort"><span>Nationality</span><select id="guestNationality" aria-label="Filter by nationality"><option value="All">All nationalities</option>${nationalities.map((nation) => `<option value="${esc(nation)}" ${ui.guestNationality === nation ? "selected" : ""}>${esc(nation)}</option>`).join("")}</select></label>
      <label class="booking-sort"><span>Sort</span><select id="guestSort" aria-label="Sort guests"><option value="latest" ${ui.guestSort === "latest" ? "selected" : ""}>Latest stay</option><option value="oldest" ${ui.guestSort === "oldest" ? "selected" : ""}>Oldest stay</option><option value="name" ${ui.guestSort === "name" ? "selected" : ""}>Guest name</option></select></label>
      <button class="btn guest-add" data-action="add-guest">${ctx.icon("plus", "sm")}Add guest</button></div>
      <section class="panel guest-panel"><div class="guest-panel-head"><h2>Guest register</h2><span>${all.length} lead guest${all.length === 1 ? "" : "s"} · ${peopleTotal} persons in total</span></div><div class="table-wrap"><table class="guest-table"><colgroup><col class="guest-col-name"><col class="guest-col-nationality"><col class="guest-col-residence"><col class="guest-col-count"><col class="guest-col-count"><col class="guest-col-room"><col class="guest-col-stay"><col class="guest-col-status"><col class="guest-col-actions"></colgroup><thead><tr><th>Guest</th><th>Nationality</th><th>Residence</th><th>Female</th><th>Male</th><th>Room</th><th>Stay</th><th>Status</th><th></th></tr></thead><tbody>${body}</tbody></table></div></section>
      <p class="booking-summary">Showing ${rows.length} of ${all.length} guest${all.length === 1 ? "" : "s"}${q ? " · search applied" : ""}</p>`;
  }

  return { guestRows, guestsView };
}
