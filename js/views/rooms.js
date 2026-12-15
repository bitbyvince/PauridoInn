/* Room inventory, directory, filters, and seven-day availability. */
export function createRooms(ctx) {
  const { state, ui, roomStatus, stay, guests, addDays, fmtShort, money, esc, pill, icon } = ctx;
  const capacity = { Standard: 3, Deluxe: 4, Family: 6 };
  const statuses = ["All", "Available", "Occupied", "Reserved", "Maintenance"];

  function activeBooking(roomId) {
    return state.bookings.find((booking) => booking.room === roomId && stay(booking, ui.today));
  }
  function latestBooking(roomId) {
    return state.bookings.filter((booking) => booking.room === roomId).sort((a, b) => b.start.localeCompare(a.start))[0];
  }
  function roomNotes(room, status, current) {
    if (status === "Maintenance") return ["Under maintenance", room.notes || "Cannot be booked"];
    if (current) return [fmtShort(current.start) + "-" + fmtShort(current.end) + ` ${current.end.slice(0, 4)}`, `Night ${Math.max(1, Math.floor((new Date(ui.today) - new Date(current.start)) / 86400000) + 1)} of ${Math.round((new Date(current.end) - new Date(current.start)) / 86400000)}`];
    const upcoming = state.bookings.filter((b) => b.room === room.id && b.status === "Reserved" && b.start >= ui.today).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (upcoming) return [`Reserved from ${fmtShort(upcoming.start)}`, `${upcoming.name} · BK-${upcoming.id}`];
    const latest = latestBooking(room.id);
    if (latest?.status === "Checked-out") return ["Ready to assign", `Last stay: ${latest.name}, out ${fmtShort(latest.end)}`];
    return ["Ready to assign", room.notes || (status === "Available" ? "Cleaned and inspected" : "")];
  }
  function guestSub(current) { return current ? `BK-${current.id} · ${guests(current)} guest${guests(current) === 1 ? "" : "s"}` : "Vacant"; }

  function roomsView() {
    const counts = Object.fromEntries(statuses.map((status) => [status, status === "All" ? state.rooms.length : state.rooms.filter((r) => roomStatus(r) === status).length]));
    const occupiedBookings = state.bookings.filter((b) => b.status === "Checked-in" && stay(b, ui.today));
    const arriving = state.bookings.filter((b) => b.status === "Reserved" && b.start > ui.today).sort((a, b) => a.start.localeCompare(b.start))[0];
    const cards = [
      ["Total rooms", state.rooms.length, "Standard, Deluxe and Family"],
      ["Available", counts.Available, "Ready to assign today"],
      ["Occupied", counts.Occupied, `${occupiedBookings.reduce((n, b) => n + guests(b), 0)} guests in house`],
      ["Reserved", counts.Reserved, arriving ? `Next: Room ${arriving.room} arrives ${fmtShort(arriving.start)}` : "No upcoming arrivals"],
      ["Maintenance", counts.Maintenance, state.rooms.filter((r) => r.maintenance).map((r) => `Room ${r.id}`).join(", ") || "All rooms in service"],
    ].map(([label, value, note]) => `<article class="room-stat card"><span class="label">${label}</span><strong class="value">${value}</strong><span class="note">${esc(note)}</span></article>`).join("");

    const q = ui.search.trim().toLowerCase();
    let selected = state.rooms.filter((room) => ui.roomFilter === "All" || roomStatus(room) === ui.roomFilter)
      .filter((room) => ui.roomType === "All" || room.type === ui.roomType)
      .filter((room) => { const b = activeBooking(room.id), latest = latestBooking(room.id); return !q || `room ${room.id} ${room.type} ${b?.name || ""} ${latest?.name || ""} bk-${b?.id || ""}`.toLowerCase().includes(q); });
    selected.sort((a, b) => ui.roomSort === "type" ? a.type.localeCompare(b.type) || a.id - b.id : ui.roomSort === "rate" ? a.rate - b.rate || a.id - b.id : a.id - b.id);
    const visible = selected;
    const pageSize = 10;
    const pageSlice = (items, key) => {
      const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
      ui[key] = Math.min(Math.max(1, ui[key] || 1), totalPages);
      const start = (ui[key] - 1) * pageSize;
      return { items: items.slice(start, start + pageSize), start, end: Math.min(start + pageSize, items.length), totalPages, page: ui[key] };
    };
    const directoryPage = pageSlice(visible, "roomDirectoryPage");
    const calendarPage = pageSlice(visible, "roomCalendarPage");
    const pager = (kind, info, total) => `<div class="room-pagination"><span>${total ? `Showing ${info.start + 1}–${info.end} of ${total} rooms` : "No rooms to show"}</span><div><button class="btn sm" data-action="room-page" data-target="${kind}" data-delta="-1" ${info.page <= 1 ? "disabled" : ""} aria-label="Previous page">${icon("chevron-left", "sm")}</button><span>Page ${info.page} of ${info.totalPages}</span><button class="btn sm" data-action="room-page" data-target="${kind}" data-delta="1" ${info.page >= info.totalPages ? "disabled" : ""} aria-label="Next page">${icon("chevron-right", "sm")}</button></div></div>`;

    const inventory = ["Standard", "Deluxe", "Family"].map((type) => {
      const rooms = state.rooms.filter((room) => room.type === type);
      if (!rooms.length) return "";
      return `<div class="type-label">${type} · ${money(rooms[0].rate)} per night</div><div class="rooms">${rooms.map((room) => { const status = roomStatus(room); return `<button class="room ${status}" data-action="room" data-id="${room.id}" aria-label="Room ${room.id}, ${status}"><strong>${String(room.id).padStart(2, "0")}</strong><small>${status}</small></button>`; }).join("")}</div>`;
    }).join("");

    const rows = directoryPage.items.map((room) => {
      const status = roomStatus(room), current = activeBooking(room.id), [note, detail] = roomNotes(room, status, current);
      const action = current ? `<button class="btn sm" data-action="manage" data-id="${current.id}">Check out</button>` : status === "Maintenance" ? `<button class="btn sm" data-action="room" data-id="${room.id}">Mark available</button>` : `<button class="btn sm" data-action="new-booking" data-room="${room.id}">New booking</button>`;
      return `<tr><td><strong>Room ${room.id}</strong><span class="subline">${esc(room.type)}</span></td><td>${capacity[room.type] || 3} guests</td><td>${money(room.rate)}</td><td>${pill(status)}</td><td>${current ? esc(current.name) : "—"}<span class="subline">${guestSub(current)}</span></td><td>${esc(note)}<span class="subline">${esc(detail)}</span></td><td><div class="room-row-actions">${action}<button class="btn sm" data-action="room" data-id="${room.id}">Edit</button></div></td></tr>`;
    }).join("") || `<tr><td colspan="7" class="booking-empty">No rooms match these filters.</td></tr>`;

    const days = Array.from({ length: 7 }, (_, i) => addDays(ui.today, i));
    const calendarRooms = calendarPage.items;
    const calendar = calendarRooms.map((room) => `<div class="availability-row"><div class="availability-room"><strong>Room ${room.id}</strong><small>${esc(room.type)}</small></div>${days.map((day) => {
      const status = room.maintenance ? "Maintenance" : state.bookings.find((b) => b.room === room.id && b.status !== "Cancelled" && b.start <= day && day < b.end)?.status === "Checked-in" ? "Occupied" : state.bookings.some((b) => b.room === room.id && b.status === "Reserved" && b.start <= day && day < b.end) ? "Reserved" : "Available";
      const booking = state.bookings.find((b) => b.room === room.id && b.start <= day && day < b.end && ["Reserved", "Checked-in"].includes(b.status));
      const label = status === "Maintenance" && day === days[0] ? "Under maintenance" : status === "Occupied" && booking && day === days[0] ? booking.name.split(" ")[0] : status === "Reserved" && booking && day === booking.start ? booking.name.split(" ")[0] : "";
      return `<button class="availability-cell ${status}" data-action="room" data-id="${room.id}" title="Room ${room.id} · ${fmtShort(day)} · ${status}">${esc(label)}</button>`;
    }).join("")}</div>`).join("");

    return `<div class="room-stats">${cards}</div>
      <section class="panel room-inventory"><div class="room-panel-head"><h2>Room inventory</h2><div class="legend"><span class="av">Available</span><span class="rs">Reserved</span><span class="oc">Occupied</span><span class="mt">Maintenance</span><span class="legend-hint">Click a room to edit it</span></div></div>${inventory}</section>
      <div class="room-toolbar"><div class="booking-tabs" role="tablist" aria-label="Filter rooms">${statuses.map((status) => `<button class="booking-tab" role="tab" aria-selected="${ui.roomFilter === status}" data-action="room-filter" data-filter="${status}">${status}<span class="count">${counts[status]}</span></button>`).join("")}</div>
      <label class="booking-sort"><span>Type</span><select id="roomTypeFilter"><option ${ui.roomType === "All" ? "selected" : ""}>All</option>${["Standard", "Deluxe", "Family"].map((type) => `<option ${ui.roomType === type ? "selected" : ""}>${type}</option>`).join("")}</select></label>
      <label class="booking-sort"><span>Sort</span><select id="roomSort"><option value="number" ${ui.roomSort === "number" ? "selected" : ""}>Room number</option><option value="type" ${ui.roomSort === "type" ? "selected" : ""}>Room type</option><option value="rate" ${ui.roomSort === "rate" ? "selected" : ""}>Rate</option></select></label><button class="btn room-add" data-action="add-room">${icon("plus", "sm")}Add room</button></div>
      <section class="panel room-directory"><div class="room-panel-head"><h2>Room directory</h2><span>${visible.length} of ${state.rooms.length} rooms shown · ${counts.Maintenance} in maintenance</span></div><div class="table-wrap"><table class="room-table"><colgroup><col class="rc-room"><col class="rc-cap"><col class="rc-rate"><col class="rc-status"><col class="rc-guest"><col class="rc-stay"><col class="rc-actions"></colgroup><thead><tr><th>Room</th><th>Capacity</th><th>Rate per night</th><th>Status</th><th>Current guest</th><th>Stay / notes</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${pager("directory", directoryPage, visible.length)}</section>
      <section class="panel availability-panel"><div class="room-panel-head"><div><h2>Availability calendar</h2><span>${fmtShort(days[0])}-${fmtShort(days[6])} ${days[0].slice(0, 4)} · Check room availability across dates before assigning a booking</span></div><div class="legend"><span class="av">Available</span><span class="rs">Reserved</span><span class="oc">Occupied</span><span class="mt">Maintenance</span></div></div><div class="availability-grid"><div class="availability-row availability-head"><div>Room</div>${days.map((day, i) => `<div>${new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(day + "T12:00:00"))} ${+day.slice(-2)}${i === 0 ? " · today" : ""}</div>`).join("")}</div>${calendar || `<p class="booking-empty">No rooms to show.</p>`}</div>${pager("calendar", calendarPage, visible.length)}</section>`;
  }
  return { roomsView };
}
