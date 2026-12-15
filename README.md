# Paurido Inn

The app is split into a page shell, stylesheets, and JavaScript modules.

## Run it

Open a terminal in this folder and start a local server:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000/`. Use a local server because browsers restrict ES module imports from `file://` URLs.

## Structure

- `index.html` â€” page shell and icon sprite
- `css/` â€” design tokens, base layout, components, dialogs, responsive rules
- `js/main.js` â€” application startup and event listeners
- `js/store.js` â€” sample data, persistence, UI state
- `js/utils.js` â€” escaping, currency, icons, date formatting
- `js/rules.js` â€” stay, room status, occupancy, booking conflicts
- `js/router.js` â€” navigation, route handling, page rendering
- `js/dialogs.js` â€” booking, room, check-in/out, and cancellation flows
- `js/views/` â€” dashboard and bookings screens
- `paurido-inn-demo.html` â€” original unrefined demo