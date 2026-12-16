# Social Media Content Planner

A clean, responsive social media content planning and monthly task organizer built using **HTML5**, **CSS3**, and **Vanilla JavaScript** (no frameworks or build tools required).

## Features

- **Content Planner Table**: Inline-editable Post Title, formatted Publish Date (`DD MMM YYYY`) with native date picker, multi-select Channel tags (without duplicates), Status dropdown (`Draft`, `Scheduled`, `Published`, `Postponed`), synced Published checkbox, Type of Post (`Image`, `Video`, `Carousel`, `Story`, `Link Post`), validated Link to Post with external tab launcher, Edit / Duplicate / Delete actions, search & filters, pagination, and CSV export.
- **Dashboard**: Summary KPI cards (clickable to filter the planner), monthly publishing overview, weekly publishing targets (`Videos`, `Posts`, `Stories`), upcoming / recently published / overdue lists, and channel-wise publishing summary.
- **Calendar & Task Organizer (Dec 2026 & 2027)**: Month, List, and Year overview modes; quick jumps (`Dec 2026`, `2027 Plan`, `Today`); `Auto-Plan Month` weekly task generator; drag-and-drop date rescheduling; inline completion checkboxes; and **Share Preview** read-only monthly links (`#preview=...`).
- **Settings & Data Storage**: Customizable social channels & tag colors, weekly targets, table pagination size, automatic `localStorage` persistence, JSON backup export/import (with confirmation), and CSV export.

## Structure

```text
├── index.html
├── style.css
├── script.js
├── server.js          # Zero-dependency Node.js backend & static server
├── data/
│   └── planner-db.json # Auto-created persistent JSON database
├── assets/
│   └── logo.png
└── README.md
```

## Running Locally with Backend Persistence

Start the built-in Node.js backend (uses only Node's standard library, no `npm install` needed):

```bash
node server.js
```

Then open `http://127.0.0.1:4180/` (or your LAN IP `http://<your-ip>:4180/` for colleagues on the same network). All edits, tasks, channels, and settings are saved automatically to `data/planner-db.json` via `/api/*` endpoints, with `localStorage` fallback when opened statically.
