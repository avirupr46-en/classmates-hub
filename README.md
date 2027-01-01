# Classmates Hub

A simple, responsive static website for school friends to stay connected.

## Features

- **Friends Directory** — Add, edit, search, and filter school friends by class/batch, with optional photo uploads (auto-resized), contact details, birthdays, and favorite memories.
- **Notice Board** — Post, edit, delete, and pin announcements under categories (`General`, `Event`, `Reunion`, `Urgent`).
- **Help Box** — Submit questions or requests (optionally anonymously), add replies, and toggle between `Open` and `Resolved`.
- **Local Persistence & Backups** — Saves entries in browser `localStorage` with one-click **Export JSON**, **Import JSON**, and **Reset Demo** controls.

## Run Locally

Open `index.html` directly in any web browser, or serve the folder with any static file server:

```bash
python3 -m http.server 8080
```

## Files

- `index.html` — Page structure and modals
- `styles.css` — Responsive styling
- `app.js` — Application logic and `localStorage` state
