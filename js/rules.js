/* Stay calculations, occupancy, room availability, and booking conflicts. */
export function createRules(ctx) {
  const { state, ui } = ctx;
const nights = (a, b) =>
  Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000));
const guests = (b) => +b.female + +b.male;
const estimate = (b) => b.rate * nights(b.start, b.end);
// a booking occupies its room from actual check-in until actual check-out (or planned end)
const stay = (b, d) =>
  b.status !== "Cancelled" &&
  b.actualIn &&
  b.actualIn <= d &&
  d < (b.actualOut || b.end);
const roomStatus = (r) =>
  r.maintenance
    ? "Maintenance"
    : state.bookings.some((b) => b.room === r.id && stay(b, ui.today))
      ? "Occupied"
      : state.bookings.some(
            (b) =>
              b.room === r.id &&
              b.status === "Reserved" &&
              b.start <= ui.today &&
              ui.today < b.end,
          )
        ? "Reserved"
        : "Available";
const count = (s) =>
  state.rooms.filter((r) => roomStatus(r) === s).length;
// daily row: [date, arrivals, departures, guest nights, occupied rooms, revenue]
const daily = (d) => {
  const inn = state.bookings.filter((b) => stay(b, d));
  const arr = state.bookings.filter(
    (b) => b.actualIn === d && b.status !== "Cancelled",
  );
  const dep = state.bookings.filter((b) => b.actualOut === d);
  return [
    d,
    arr.reduce((s, b) => s + guests(b), 0),
    dep.reduce((s, b) => s + guests(b), 0),
    inn.reduce((s, b) => s + guests(b), 0),
    new Set(inn.map((b) => b.room)).size,
    inn.reduce((s, b) => s + b.rate, 0),
  ];
};
const daysInMonth = () =>
  new Date(+ui.month.slice(0, 4), +ui.month.slice(5), 0).getDate();
const monthRows = () =>
  Array.from({ length: daysInMonth() }, (_, i) =>
    daily(ui.month + "-" + String(i + 1).padStart(2, "0")),
  );
const sum = (i) => monthRows().reduce((s, r) => s + r[i], 0);
const occupancy = () =>
  (100 * sum(4)) / (daysInMonth() * state.rooms.length);
const bookingConflict = (d, ignoreId) =>
  state.bookings.some(
    (x) =>
      x.id !== ignoreId &&
      x.room === d.room &&
      x.status !== "Cancelled" &&
      d.start < (x.actualOut || x.end) &&
      d.end > (x.actualIn || x.start),
  );  return { nights, guests, estimate, stay, roomStatus, count, daily, daysInMonth, monthRows, sum, occupancy, bookingConflict };
}
