# Rustic Creek Hours

A polished, mobile-first Progressive Web App for tracking monthly Rustic Creek work hours, estimated pay, and clean end-of-month summaries.

## Features

- Add, edit, view, and delete work entries.
- Track partial hours like `0.5`, `1.25`, `1.5`, and `2.75`.
- Monthly dashboard with total hours, entry count, category subtotals, and estimated pay.
- Editable hourly rate and work categories.
- Professional monthly summary with copy, CSV export, and email draft actions.
- Local JSON backup export and import.
- Local-only storage with `localStorage`.
- Installable PWA with manifest and service worker.

## Install Dependencies

```bash
npm install
```

## Run Locally

```bash
npm run dev
```

Open the local URL Vite prints, usually:

```text
http://localhost:5173
```

## Open From Your Phone On The Same Wi-Fi

1. Make sure your computer and iPhone are on the same Wi-Fi network.
2. Run the app with:

```bash
npm run dev
```

3. Find your computer's local network IP address.

On macOS, you can run:

```bash
ipconfig getifaddr en0
```

4. On your iPhone, open Safari and visit:

```text
http://YOUR-IP-ADDRESS:5173
```

For example:

```text
http://192.168.1.25:5173
```

## Add To iPhone Home Screen

1. Open the app in Safari on your iPhone.
2. Tap the Share button.
3. Tap **Add to Home Screen**.
4. Confirm the name **Rustic Creek Hours**.
5. Tap **Add**.

The app will open like a standalone mobile app from your home screen.

## Build For Production

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Data Safety

All entries and settings are stored locally in the browser using `localStorage`. Clearing browser data, removing the app, or switching devices may erase saved entries. Use **Settings > Export JSON** to save a backup, and **Settings > Import JSON** to restore it.
