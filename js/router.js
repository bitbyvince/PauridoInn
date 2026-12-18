/* Navigation, page titles, routes, and shell rendering. */
export function createRouter(ctx) {
  const { $, icon, state, ui } = ctx;
  const VIEWS = ctx.VIEWS;
    const NAV = [
      [
        "Front Desk",
        [
          ["dashboard", "Dashboard"],
          ["bookings", "Bookings"],
          ["guests", "Guests"],
          ["rooms", "Rooms"],
        ],
      ],
      [
        "Records & Reports",
        [
          ["daily", "Daily Records"],
          ["monthly", "Monthly Records"],
          ["dot", "DOT Reports"],
        ],
      ],
      [
        "Setup",
        [
          ["rates", "Rates & Charges"],
          ["settings", "Settings"],
        ],
      ],
      ["Project", [["tasks", "Intern Tasks"]]],
    ];
    const PAGES = Object.fromEntries(
      NAV.flatMap(([g, items]) =>
        items.map(([k, label]) => [k, { label, group: g }]),
      ),
    );
    const BUILT = new Set(["dashboard", "bookings", "guests", "rooms", "daily", "monthly", "dot", "rates", "settings", "tasks"]);

    function renderNav() {
      $("#nav").innerHTML = NAV.map(
        ([group, items]) => `
<div class="nav-group"><p class="nav-label">${group}</p>
  ${items.map(([k, label]) => `<a href="#/${k}" ${k === ui.page ? 'aria-current="page"' : ""}>${icon(k)}${label}</a>`).join("")}
</div>`,
      ).join("");
    }
    function renderHeader() {
      const p = PAGES[ui.page];
      $("#crumb").textContent = ui.roomEditor
        ? "Front Desk / Rooms"
        : ui.guestEditor ? "Front Desk / Guests"
        : ui.bookingEditor ? "Front Desk / Bookings" : p.group;
      $("#pageTitle").textContent = ui.roomEditor
        ? ui.roomEditor.isNew ? "New room" : "Edit room"
        : ui.guestEditor ? ui.guestEditor.id ? "Edit guest" : "New guest"
        : ui.bookingEditor ? (ui.bookingEditor.id ? "Edit booking" : "New booking") : p.label;
      $("#brandName").textContent = state.name;
      document.title = ui.monthlyPrintPreview ? `Monthly Report ${ui.month} | ${state.name}` : ui.dailyPrintPreview ? `Daily Report ${ui.today} | ${state.name}` : `${ui.roomEditor ? (ui.roomEditor.isNew ? "New room" : "Edit room") : ui.guestEditor ? (ui.guestEditor.id ? "Edit guest" : "New guest") : ui.bookingEditor ? (ui.bookingEditor.id ? "Edit booking" : "New booking") : p.label} | ${state.name}`;
      $("#today").value = ui.today;
      $("#month").value = ui.month;
    }
    function route() {
      const k = (location.hash.match(/^#\/(\w+)/) || [])[1];
      ui.bookingEditor = null;
      ui.guestEditor = null;
      ui.roomEditor = null;
      ui.dailyPrintPreview = false;
      ui.monthlyPrintPreview = false;
      ui.page = PAGES[k] ? k : "bookings";
      document.body.classList.remove("nav-open");
      document.querySelectorAll(".menu-btn").forEach((button) => button.setAttribute("aria-expanded", "false"));
      render();
    }
    function render() {
      document.body.classList.toggle("daily-print-preview", !!ui.dailyPrintPreview);
      document.body.classList.toggle("monthly-print-preview", !!ui.monthlyPrintPreview);
      renderNav();
      renderHeader();
      $("#view").innerHTML = ui.monthlyPrintPreview
        ? ctx.monthlyPrintView()
        : ui.dailyPrintPreview
        ? ctx.dailyPrintView()
        : ui.roomEditor
        ? ctx.roomFormView()
        : ui.guestEditor ? ctx.guestFormView()
        : ui.bookingEditor ? ctx.bookingFormView()
        : BUILT.has(ui.page)
          ? VIEWS[ui.page]()
          : placeholder();
      if (ui.bookingEditor) ctx.refreshBookingForm();
      if (ui.guestEditor) ctx.refreshGuestForm();
      if (ui.roomEditor) ctx.refreshRoomForm();
    }
    function placeholder() {
      const p = PAGES[ui.page];
      return `<div class="panel placeholder">${icon(ui.page)}<h2>${p.label}</h2>
<a class="btn" href="#/dashboard">${icon("arrow-left", "sm")}Back to Dashboard</a></div>`;
    }  return { NAV, PAGES, BUILT, renderNav, renderHeader, route, render, placeholder };
}
