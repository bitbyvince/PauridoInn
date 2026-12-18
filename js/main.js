import { createStore } from "./store.js";
import { createUtils } from "./utils.js";
import { createRules } from "./rules.js";
import { createRouter } from "./router.js";
import { createDialogs } from "./dialogs.js";
import { createDashboard } from "./views/dashboard.js";
import { createBookings } from "./views/bookings.js";
import { createGuests } from "./views/guests.js";
import { createRooms } from "./views/rooms.js";
import { createDaily } from "./views/daily_report.js";
import { createMonthlyReport } from "./views/monthly_report.js";
import { createDotReports } from "./views/dot_reports.js";
import { createRatesAndCharges } from "./views/rates_and_charges.js";
import { createSettings } from "./views/settings.js";
import { createIntern } from "./views/intern.js";

const ctx = { ...createStore(), ...createUtils() };
Object.assign(ctx, createRules(ctx));
Object.assign(ctx, createDashboard(ctx));
Object.assign(ctx, createBookings(ctx));
Object.assign(ctx, createGuests(ctx));
Object.assign(ctx, createRooms(ctx));
Object.assign(ctx, createDaily(ctx));
Object.assign(ctx, createMonthlyReport(ctx));
Object.assign(ctx, createDotReports(ctx));
Object.assign(ctx, createRatesAndCharges(ctx));
Object.assign(ctx, createSettings(ctx));
Object.assign(ctx, createIntern(ctx));
ctx.VIEWS = { dashboard: ctx.dashboardView, bookings: ctx.bookingsView, guests: ctx.guestsView, rooms: ctx.roomsView, daily: ctx.dailyView, monthly: ctx.monthlyReportView, dot: ctx.dotReportsView, rates: ctx.ratesView, settings: ctx.settingsView, tasks: ctx.internView };
Object.assign(ctx, createRouter(ctx));
Object.assign(ctx, createDialogs(ctx));

const { $, state, ui, esc, fmtRange, pill, render, route, closeModal, quickDialog, bookingDialog, manage, transition, doCancel, roomDialog, saveRoom, guestDialog, viewGuest, saveGuest, refreshBookingForm, fillBookingGuest, saveBookingForm } = ctx;
const headerTools = document.querySelector(".header-tools");
const headerToolsBreakpoint = window.matchMedia("(min-width: 768px)");
const syncHeaderTools = (event = headerToolsBreakpoint) => {
  if (headerTools) headerTools.open = event.matches;
};
syncHeaderTools();
headerToolsBreakpoint.addEventListener("change", syncHeaderTools);
function runSearch() {
  const q = ui.search.trim().toLowerCase(), box = $("#results");
  if (!q) { box.hidden = true; return; }
  const hits = state.bookings.filter((b) => `${b.name} bk-${b.id} ${b.id} room ${b.room}`.toLowerCase().includes(q)).slice(0, 6);
  box.innerHTML = hits.map((b) => `<button data-action="manage" data-id="${b.id}"><span><b>${esc(b.name)}</b><small>BK-${b.id} Â· Room ${b.room} Â· ${fmtRange(b.start, b.end)}</small></span>${pill(b.status)}</button>`).join("") || '<div class="none">No guest, booking or room found.</div>';
  box.hidden = false;
}
const actions = {
  close: () => closeModal(),
  "toggle-nav": () => { const open = document.body.classList.toggle("nav-open"); document.querySelectorAll(".menu-btn").forEach((button) => button.setAttribute("aria-expanded", String(open))); },
  "close-nav": () => { document.body.classList.remove("nav-open"); document.querySelectorAll(".menu-btn").forEach((button) => button.setAttribute("aria-expanded", "false")); },
  "new-booking": (d) => bookingDialog(undefined, d.room ? +d.room : undefined, d.name),
  "edit-booking": (d) => bookingDialog(+d.id),
  "quick-in": () => quickDialog("in"),
  "quick-out": () => quickDialog("out"),
  manage: (d) => { $("#results").hidden = true; manage(+d.id, d.mode); },
  "bill-view": (d) => ctx.bookingBill(d.id),
  "bill-print": (d) => ctx.printBookingBill(d.id),
  "bill-payment-cancel": () => ctx.cancelBookingPayment(),
  "bill-payment-confirm": () => ctx.confirmBookingPayment(),
  transition: (d) => transition(+d.id, d.to),
  "do-cancel": (d) => doCancel(+d.id),
  room: (d) => roomDialog(+d.id),
  "room-filter": (d) => { ui.roomFilter = d.filter; ui.roomDirectoryPage = ui.roomCalendarPage = 1; render(); },
  "room-page": (d) => { const key = d.target === "calendar" ? "roomCalendarPage" : "roomDirectoryPage"; ui[key] = Math.max(1, ui[key] + Number(d.delta)); render(); },
  "daily-day": (d) => { ui.today = ctx.addDays(ui.today, Number(d.delta)); render(); },
  "daily-save": () => ctx.showDailySaveDialog(),
  "daily-save-confirm": () => ctx.saveDailyRecord(false),
  "daily-save-print": () => ctx.saveDailyRecord(true),
  "daily-save-cancel": () => closeModal(),
  "daily-print": () => window.print(),
  "daily-preview": () => { ui.dailyPrintPreview = true; render(); },
  "daily-preview-back": () => { ui.dailyPrintPreview = false; render(); },
  "daily-download-pdf": () => window.print(),
  "daily-export": () => { const menu = $("#dailyExportMenu"), button = $(".daily-export-wrap [data-action='daily-export']"); menu.hidden = !menu.hidden; button.setAttribute("aria-expanded", String(!menu.hidden)); },
  "daily-export-excel": () => { const menu = $("#dailyExportMenu"), button = $(".daily-export-wrap [data-action='daily-export']"); if (menu) menu.hidden = true; if (button) button.setAttribute("aria-expanded", "false"); ctx.exportDailyRecord(); },
  "daily-export-pdf": () => { ui.dailyPrintPreview = true; render(); },
  "monthly-month": (d) => { const current = new Date(+ui.month.slice(0, 4), +ui.month.slice(5, 7) - 1 + Number(d.delta), 1); ctx.setMonth(`${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`); },
  "monthly-day": (d) => ctx.moveToDaily(d.date),
  "monthly-close": () => ctx.openCloseDialog(),
  "monthly-save-days": () => ctx.goToNextDraft(),
  "monthly-review": () => ctx.reviewTotals(),
  "monthly-review-confirm": () => ctx.markReviewed(),
  "monthly-lock": () => ctx.confirmLockDialog(),
  "monthly-lock-confirm": () => ctx.lockMonth(),
  "monthly-print": () => { ui.monthlyPrintPreview = true; render(); },
  "monthly-preview-back": () => { ui.monthlyPrintPreview = false; render(); },
  "monthly-download-pdf": () => window.print(),
  "monthly-export-excel": () => ctx.exportMonthly(),
  "monthly-print-page": () => window.print(),
  "monthly-export-toggle": () => { const menu = $("#monthlyExportMenu"), button = $(".monthly-export-wrap [data-action='monthly-export-toggle']"); menu.hidden = !menu.hidden; button.setAttribute("aria-expanded", String(!menu.hidden)); },
  "monthly-export-csv": () => { const menu = $("#monthlyExportMenu"), button = $(".monthly-export-wrap [data-action='monthly-export-toggle']"); if (menu) menu.hidden = true; if (button) button.setAttribute("aria-expanded", "false"); ctx.exportMonthly(); },
  "monthly-export-pdf": () => window.print(),
  "dot-month": (d) => ctx.setDotMonth(d.delta),
  "dot-tab": (d) => { ui.dotTab = d.tab; render(); },
  "dot-monthly": () => ctx.openDotMonthly(),
  "dot-settings": () => ctx.openDotSettings(),
  "dot-save-settings": () => ctx.saveDotSettings(),
  "dot-print": () => ctx.printDotReport(),
  "dot-download-pdf": () => ctx.printDotReport(),
  "dot-export-csv": () => ctx.exportDotCSV(),
  "dot-export-excel": () => ctx.exportDotExcel(),
  "dot-lock": () => ctx.openDotMonthly(),
  "add-room": () => { const id = Math.max(0, ...state.rooms.map((room) => room.id)) + 1; roomDialog(id, true); },
  "room-save": () => saveRoom(),
  "room-cancel": () => { ui.roomEditor = null; ui.page = "rooms"; render(); },
  "booking-filter": (d) => { ui.bookingFilter = d.filter; render(); },
  "booking-back": () => { ui.bookingEditor = null; render(); },
  "booking-step": (d) => { const f = $("#bf"), x = f.elements[d.field]; x.value = Math.max(0, (+x.value || 0) + +d.delta); $(`#${d.field}Count`).textContent = x.value; refreshBookingForm(); },
  "guest-filter": (d) => { ui.guestFilter = d.filter; render(); },
  "add-guest": () => guestDialog(),
  "guest-view": (d) => viewGuest(d.name),
  "guest-edit": (d) => guestDialog(d.name),
  "guest-save": () => saveGuest(),
  "guest-save-booking": () => saveGuest(true),
  "guest-create-anyway": () => ctx.allowDuplicateGuest(),
  "guest-use-existing": () => ctx.useExistingGuest(),
  "guest-cancel": () => { ui.guestEditor = null; render(); },
  "rate-edit": (d) => ctx.editRate(d.room),
  "rate-apply": () => ctx.applyTypeRate(),
  "charge-add": () => ctx.editCharge(),
  "charge-edit": (d) => ctx.editCharge(Number(d.index)),
  "rate-rule-add": () => ctx.addRateRule(),
  "rate-rule-remove": (d) => ctx.removeRule(d.index),
  "rates-print": () => ctx.printPriceList(),
  "settings-discard": () => ctx.discardEstablishment(),
  "settings-list-add": (d) => ctx.editListItem(d.list),
  "settings-list-edit": (d) => ctx.editListItem(d.list, Number(d.index)),
  "settings-list-remove": (d) => ctx.removeListItem(d.list, d.index),
  "settings-countries": () => ctx.showCountries(),
  "settings-import": () => ctx.chooseImport(),
  "settings-import-browse": () => ctx.browseImport(),
  "settings-import-next": () => ctx.nextImportStep(),
  "settings-import-back": () => ctx.backImportStep(),
  "settings-import-cancel": () => ctx.cancelImport(),
  "settings-import-template": () => ctx.importTemplate(),
  "settings-import-commit": () => ctx.commitImport(),
  "settings-export": () => ctx.exportBackup(),
  "settings-import-confirm": () => ctx.confirmImport(),
  "settings-reset": () => ctx.confirmReset(),
  "settings-reset-confirm": () => ctx.resetData(),
};
document.addEventListener("click", (e) => { const t = e.target.closest("[data-action]"); if (!e.target.closest(".daily-export-wrap")) { const menu = $("#dailyExportMenu"), button = $(".daily-export-wrap [data-action='daily-export']"); if (menu) menu.hidden = true; if (button) button.setAttribute("aria-expanded", "false"); } if (!e.target.closest(".monthly-export-wrap")) { const menu = $("#monthlyExportMenu"), button = $(".monthly-export-wrap [data-action='monthly-export-toggle']"); if (menu) menu.hidden = true; if (button) button.setAttribute("aria-expanded", "false"); } if (t && actions[t.dataset.action]) { e.preventDefault(); actions[t.dataset.action](t.dataset); return; } if (e.target === $("#modal")) closeModal(); if (!e.target.closest(".search")) $("#results").hidden = true; if (e.target.closest("#nav a")) actions["close-nav"](); });
document.addEventListener("keydown", (e) => { if (e.target.matches(".import-dropzone") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ctx.browseImport(); } });
document.addEventListener("dragover", (e) => { if (e.target.closest(".import-dropzone")) e.preventDefault(); });
document.addEventListener("drop", (e) => { if (e.target.closest(".import-dropzone")) { e.preventDefault(); ctx.importFile(e.dataTransfer.files?.[0]); } });
document.addEventListener("input", (e) => { if (e.target.closest("#bf")) refreshBookingForm(); if (e.target.closest("#guestForm")) ctx.refreshGuestForm(); if (e.target.closest("#roomForm")) ctx.refreshRoomForm(); if (e.target.id === "guestSearch") { const q = e.target.value.trim().toLowerCase(); const b = state.bookings.find((x) => x.name.toLowerCase() === q || `bk-${x.id}` === q || String(x.id) === q || (x.phone && String(x.phone).toLowerCase() === q)) || (state.guests || []).find((x) => x.name.toLowerCase() === q || (x.phone && String(x.phone).toLowerCase() === q)); if (b) fillBookingGuest(b); } });
document.addEventListener("change", (e) => { if (e.target.id === "f_room") { const r = state.rooms.find((x) => x.id === +e.target.value); if (r) $("#bf").elements.rate.value = r.rate; refreshBookingForm(); } if (e.target.closest("#bf")) refreshBookingForm(); if (e.target.closest("#guestForm")) ctx.refreshGuestForm(); if (e.target.closest("#roomForm")) ctx.refreshRoomForm(); if (e.target.id === "bookingSort") { ui.bookingSort = e.target.value; render(); } if (e.target.id === "guestNationality") { ui.guestNationality = e.target.value; render(); } if (e.target.id === "guestSort") { ui.guestSort = e.target.value; render(); } if (e.target.id === "roomTypeFilter") { ui.roomType = e.target.value; ui.roomDirectoryPage = ui.roomCalendarPage = 1; render(); } if (e.target.id === "roomSort") { ui.roomSort = e.target.value; ui.roomDirectoryPage = 1; render(); } });
document.addEventListener("change", (e) => { if (e.target.id === "monthlyImport") ctx.importMonthly(e.target.files?.[0]); if (e.target.id === "settingsImportFile") ctx.importFile(e.target.files?.[0]); if (e.target.id === "resetAcknowledge") $("#confirmSampleReset").disabled = !e.target.checked; if (e.target.dataset.reportPref) ctx.updateReportPref(e.target); if (e.target.id === "f_room") { const r = state.rooms.find((x) => x.id === +e.target.value); if (r) $("#bf").elements.rate.value = r.rate; refreshBookingForm(); } if (e.target.closest("#bf")) refreshBookingForm(); if (e.target.closest("#guestForm")) ctx.refreshGuestForm(); if (e.target.closest("#roomForm")) ctx.refreshRoomForm(); if (e.target.id === "bookingSort") { ui.bookingSort = e.target.value; render(); } if (e.target.id === "guestNationality") { ui.guestNationality = e.target.value; render(); } if (e.target.id === "guestSort") { ui.guestSort = e.target.value; render(); } if (e.target.id === "roomTypeFilter") { ui.roomType = e.target.value; ui.roomDirectoryPage = ui.roomCalendarPage = 1; render(); } if (e.target.id === "roomSort") { ui.roomSort = e.target.value; ui.roomDirectoryPage = 1; render(); } if (e.target.id === "rateType") { ui.rateType = e.target.value; const rate = state.rooms.find((r) => r.type === ui.rateType)?.rate || 0; $("#newRate").value = rate; $(".rate-wide[data-action='rate-apply']").textContent = `Apply to ${state.rooms.filter((r) => r.type === ui.rateType).length} rooms`; } if (e.target.dataset.rateSetting) { state.rateSettings[e.target.dataset.rateSetting] = e.target.checked; ctx.save(); render(); } });
document.addEventListener("change", (e) => { if (e.target.id === "settingsWizardFile") ctx.importFile(e.target.files?.[0]); if (e.target.dataset.importCategory) ctx.setImportCategory(e.target); if (e.target.dataset.importMap) ctx.setImportMapping(e.target); if (e.target.dataset.internTask !== undefined) ctx.updateTask(e.target); });
document.addEventListener("submit", (e) => { if (e.target.id === "bf") { e.preventDefault(); saveBookingForm(); } if (e.target.id === "bookingPaymentForm") { e.preventDefault(); ctx.saveBookingPayment(e.target); } if (e.target.id === "guestForm") { e.preventDefault(); saveGuest(); } if (e.target.id === "roomForm") { e.preventDefault(); saveRoom(); } if (e.target.id === "rateEditForm") { e.preventDefault(); ctx.saveRoomRate(e.target); } if (e.target.id === "chargeForm") { e.preventDefault(); ctx.saveCharge(e.target); } if (e.target.id === "rateRuleForm") { e.preventDefault(); ctx.saveRateRule(e.target); } if (e.target.id === "establishmentSettingsForm") { e.preventDefault(); ctx.saveEstablishment(e.target); } if (e.target.id === "settingsListForm") { e.preventDefault(); ctx.saveListItem(e.target); } });
$("#search").addEventListener("input", (e) => { ui.search = e.target.value; ui.roomDirectoryPage = ui.roomCalendarPage = 1; runSearch(); if (["bookings", "guests", "rooms"].includes(ui.page)) render(); });
$("#search").addEventListener("focus", runSearch);
$("#today").addEventListener("change", (e) => { if (e.target.value) { ui.today = e.target.value; render(); } });
$("#month").addEventListener("change", (e) => { if (e.target.value) { ui.month = e.target.value; render(); } });
window.addEventListener("hashchange", route);
route();
