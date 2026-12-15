/* Shared escaping, currency, icons, and date formatting. */
export function createUtils() {
const $ = (s, r = document) => r.querySelector(s);
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
const money = (n) => "₱" + Number(n).toLocaleString("en-PH");
const icon = (n, cls = "") =>
  `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const MON = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAY = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const fmtShort = (s) => {
  const [, m, d] = s.split("-");
  return `${+d} ${MON[+m - 1]}`;
};
const fmtRange = (a, b) => {
  const [, m1, d1] = a.split("-"),
    [, m2, d2] = b.split("-");
  return m1 === m2
    ? `${+d1}–${+d2} ${MON[+m1 - 1]}`
    : `${fmtShort(a)}–${fmtShort(b)}`;
};
const fmtLong = (s) => {
  const [y, m, d] = s.split("-");
  return `${WEEKDAY[new Date(+y, m - 1, +d).getDay()]}, ${+d} ${MONTH_FULL[m - 1]} ${y}`;
};
const addDays = (s, n) =>
  new Date(new Date(s).getTime() + n * 86400000)
    .toISOString()
    .slice(0, 10);  return { $, esc, money, icon, MON, MONTH_FULL, WEEKDAY, fmtShort, fmtRange, fmtLong, addDays };
}