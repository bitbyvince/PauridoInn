/* Dashboard screen and its supporting panels. */
export function createDashboard(ctx) {
  const { state, ui, daily, addDays, guests, esc, money, sum, count, roomStatus, fmtShort, fmtRange, estimate, occupancy, monthRows, icon, MON } = ctx;
      function pill(status) {
        return `<span class="pill ${status}">${status}</span>`;
      }

      function dashboardCards() {
        const d = daily(ui.today);
        const arrBookings = state.bookings.filter(
          (b) => b.actualIn === ui.today && b.status !== "Cancelled",
        );
        const dueOut = state.bookings.filter(
          (b) => b.status === "Checked-in" && b.end === ui.today,
        ).length;
        const maint = state.rooms.filter((r) => r.maintenance).length;
        const card = (label, value, note) =>
          `<div class="card"><div class="label">${label}</div><div class="value">${value}</div><div class="note">${note}</div></div>`;
        return `<div class="cards">
  ${card("Arrivals today", d[1], `${arrBookings.length} booking${arrBookings.length === 1 ? "" : "s"} · ${d[1]} guest${d[1] === 1 ? "" : "s"}`)}
  ${card("Departures today", d[2], dueOut ? `${dueOut} expected` : "None expected")}
  ${card("Guests in house", d[3], `${d[4]} room${d[4] === 1 ? "" : "s"} occupied`)}
  ${card("Rooms available", count("Available"), `of ${state.rooms.length}${maint ? ` · ${maint} in maintenance` : ""}`)}
  ${card("Room revenue · " + MON[+ui.month.slice(5) - 1], money(sum(5)), "From recorded stays")}
</div>`;
      }

      function roomAvailability() {
        const types = ["Standard", "Deluxe", "Family"];
        const groups = types
          .map((t) => {
            const rs = state.rooms.filter((r) => r.type === t);
            if (!rs.length) return "";
            return `<p class="type-label">${t} rooms · ${money(rs[0].rate)} per night</p>
    <div class="rooms">${rs
      .map((r) => {
        const st = roomStatus(r);
        return `<button class="room ${st}" data-action="room" data-id="${r.id}" aria-label="Room ${r.id}, ${st}">${r.id}${st !== "Available" ? `<small>${st === "Maintenance" ? "Repair" : st}</small>` : ""}</button>`;
      })
      .join("")}</div>`;
          })
          .join("");
        return `<section class="panel"><div class="panel-head"><h2>Room availability</h2>
    <div class="legend"><span class="av">Available</span><span class="rs">Reserved</span><span class="oc">Occupied</span><span class="mt">Maintenance</span></div></div>${groups}</section>`;
      }

      function activity() {
        const arrivals = state.bookings.filter(
          (b) => b.actualIn === ui.today && b.status !== "Cancelled",
        );
        const departures = state.bookings.filter(
          (b) =>
            b.actualOut === ui.today ||
            (b.status === "Checked-in" && b.end === ui.today),
        );
        // coming up: reservations arriving and in-house guests leaving within the next 3 days
        const horizon = addDays(ui.today, 3);
        const coming = [
          ...state.bookings
            .filter(
              (b) =>
                b.status === "Reserved" &&
                b.start > ui.today &&
                b.start <= horizon,
            )
            .map((b) => ({ b, date: b.start, kind: "arrives" })),
          ...state.bookings
            .filter(
              (b) =>
                b.status === "Checked-in" &&
                b.end > ui.today &&
                b.end <= horizon,
            )
            .map((b) => ({ b, date: b.end, kind: "leaves" })),
        ]
          .sort((x, y) => x.date.localeCompare(y.date))
          .slice(0, 5);
        const item = (b, line) =>
          `<button class="act-item" data-action="manage" data-id="${b.id}"><span><b>${esc(b.name)}</b><small>${line}</small></span>${pill(b.status)}</button>`;
        return `<section class="panel"><div class="panel-head"><h2>Today’s activity</h2></div>
  <p class="act-title">Arrivals today · ${arrivals.length}</p>
  ${arrivals.map((b) => item(b, `Room ${b.room} · ${guests(b)} guest${guests(b) === 1 ? "" : "s"}`)).join("") || '<p class="act-empty">No arrivals today</p>'}
  <div class="divider"></div>
  <p class="act-title">Departures today · ${departures.length}</p>
  ${departures.map((b) => item(b, `Room ${b.room} · ${guests(b)} guest${guests(b) === 1 ? "" : "s"}`)).join("") || '<p class="act-empty">No departures today</p>'}
  <div class="divider"></div>
  <p class="act-title">Coming up</p>
  ${coming.map((c) => item(c.b, `Room ${c.b.room} · ${c.kind} ${fmtShort(c.date)} · ${guests(c.b)} guest${guests(c.b) === 1 ? "" : "s"}`)).join("") || '<p class="act-empty">Nothing in the next 3 days</p>'}
</section>`;
      }

      function recentBookings() {
        const rows = state.bookings
          .slice()
          .reverse()
          .slice(0, 6)
          .map(
            (b) => `
  <tr data-action="manage" data-id="${b.id}"><td class="strong">${esc(b.name)}</td><td>${b.room}</td><td>${fmtRange(b.start, b.end)}</td><td>${pill(b.status)}</td><td>${money(estimate(b))}</td></tr>`,
          )
          .join("");
        return `<section class="panel"><div class="panel-head"><h2>Recent bookings</h2><a class="link" href="#/bookings">View all bookings</a></div>
  <div class="table-wrap"><table><thead><tr><th>Guest</th><th>Room</th><th>Stay</th><th>Status</th><th>Amount</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="5">No bookings yet</td></tr>'}</tbody></table></div></section>`;
      }

      function monthlyOverview() {
        const occ = occupancy(),
          rows = monthRows().slice(0, 7),
          max = Math.max(1, ...rows.map((r) => r[4]));
        return `<section class="panel"><div class="panel-head"><h2>Monthly overview</h2></div>
  <div class="label sub">Occupancy this month</div>
  <div class="big">${occ.toFixed(2).replace(/\.?0+$/, "")}%</div>
  <div class="bar" role="progressbar" aria-valuenow="${occ.toFixed(2)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, occ)}%"></i></div>
  <div class="duo"><div><div class="label">Guest nights</div><b>${sum(3)}</b></div><div><div class="label">Occupied room nights</div><b>${sum(4)}</b></div></div>
  <div class="divider"></div>
  <p class="sub">First 7 days · rooms occupied</p>
  <div class="chart">${rows.map((r, i) => `<div>${r[4]}<i class="${r[4] ? "" : "zero"}" style="height:${r[4] ? Math.max(8, (100 * r[4]) / max) : 5}px"></i>${i + 1}</div>`).join("")}</div>
</section>`;
      }  function dashboardView() {
    return `<div class="intro"><p>Today at a glance Â· ${ctx.fmtLong(ui.today)}</p><div class="btn-row"><button class="btn" data-action="quick-in">Check in</button><button class="btn" data-action="quick-out">Check out</button></div></div>${dashboardCards()}<div class="grid-2">${roomAvailability()}${activity()}</div><div class="grid-2">${recentBookings()}${monthlyOverview()}</div>`;
  }
  return { pill, dashboardCards, roomAvailability, activity, recentBookings, monthlyOverview, dashboardView };
}
