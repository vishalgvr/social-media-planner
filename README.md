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
├── assets/
│   └── logo.png
└── README.md
```

## Running Locally

Open `index.html` directly in your browser or serve the root folder with any static HTTP server:

```bash
python -m http.server 4180
```
