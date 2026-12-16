/* Sample records, persistence, and transient UI state. */
export function createStore() {
const STORE_KEY = "paurido-v2";
const seed = {
  name: "Paurido Inn",
  rooms: Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    type: i < 10 ? "Standard" : i < 24 ? "Deluxe" : "Family",
    rate: i < 10 ? 2500 : i < 24 ? 3500 : 5000,
    maintenance: i === 29,
  })),
  bookings: [
    {
      id: 1001,
      name: "Juan Dela Cruz",
      room: 3,
      start: "2026-12-07",
      end: "2026-12-09",
      nation: "Filipino",
      residence: "Philippines",
      female: 1,
      male: 1,
      rate: 2500,
      status: "Checked-in",
      actualIn: "2026-12-07",
    },
    {
      id: 1002,
      name: "Maria Santos",
      room: 7,
      start: "2026-12-06",
      end: "2026-12-09",
      nation: "Filipino",
      residence: "Philippines",
      female: 2,
      male: 1,
      rate: 2500,
      status: "Checked-in",
      actualIn: "2026-12-06",
    },
    {
      id: 1003,
      name: "Daniel Kim",
      room: 12,
      start: "2026-12-03",
      end: "2026-12-05",
      nation: "South Korean",
      residence: "South Korea",
      female: 1,
      male: 1,
      rate: 3500,
      status: "Checked-out",
      actualIn: "2026-12-03",
      actualOut: "2026-12-05",
    },
    {
      id: 1004,
      name: "Ana Reyes",
      room: 18,
      start: "2026-12-08",
      end: "2026-12-11",
      nation: "Filipino",
      residence: "Canada",
      female: 1,
      male: 0,
      rate: 3500,
      status: "Reserved",
    },
  ],
};
let state = structuredClone(seed);
try {
  const s = JSON.parse(localStorage.getItem(STORE_KEY));
  if (s && s.rooms && s.bookings) state = s;
} catch (e) {}
if (!Array.isArray(state.guests)) state.guests = [];
if (!Array.isArray(state.dailyRecords)) state.dailyRecords = [];
if (!state.monthCloses || typeof state.monthCloses !== "object") state.monthCloses = {};
const save = () => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {}
};
const ui = {
  page: "dashboard",
  today: "2026-12-07",
  dailyBaseDate: "2026-12-07",
  month: "2026-12",
  search: "",
  bookingFilter: "All",
  bookingSort: "newest",
  guestFilter: "All",
  guestNationality: "All",
  guestSort: "latest",
  roomFilter: "All",
  roomType: "All",
  roomSort: "number",
  roomDirectoryPage: 1,
  roomCalendarPage: 1,
};  return { state, save, ui };
}
