# BigQuery Release Monitor Dashboard

A premium, interactive web application built with **Python Flask** (backend) and **vanilla HTML5, CSS3, and JavaScript** (frontend). It fetches the official Google Cloud BigQuery Release Notes RSS/Atom feed, parses the individual releases, segments updates (such as Features, Changes, Deprecations, and Fixes), and presents them in a beautiful visual dashboard.

## Features

- **Double layout views**: Switch instantly between a visual vertical **Timeline view** (with connecting node lines) and a **Grid card view**.
- **Instant Search**: Search keywords or specific APIs, with **live search highlighting** directly inside the text contents without breaking HTML tags.
- **Categorized Pills & Filtering**: Fast filtering by Release type (Features, Changes, Deprecations, Fixes) or Starred updates.
- **Bookmarks**: Save important release notes to your bookmarks panel (persisted locally via browser `localStorage`).
- **Interactive Counters**: Real-time stats panel reflecting count numbers of total updates, features, changes, deprecations, and bookmarked notes.
- **Deep Linking**: Share exact updates via URL anchors (e.g. `http://127.0.0.1:5000/?id=...`). Loading the link automatically scrolls to, flashes, and opens the update detail drawer.
- **X / Twitter Sharing**: Instantly tweet about any release note. Clicking the Tweet button dynamically cleans, formats, and truncates the content to fit within the 280-character limit, automatically attaching the official deep link.
- **Export capabilities**: Export filtered release notes list directly to **Markdown (`.md`)** files or raw **JSON** data.
- **Detailed Drawer View**: Click on any release card to slide open a beautiful drawer panel containing copy options, bookmark controls, and official documentation source links.
- **Premium Aesthetics**: Smooth CSS gradients, glassmorphism panel backdrops, custom Google Fonts (`Outfit` and `Inter`), micro-animations, and a fully polished **Dark/Light Mode toggle**.

## Getting Started

Follow these simple steps to run the application on your computer:

### 1. Run the Flask Server

Open your terminal or command prompt inside the project folder (`C:\Users\LENOVO\bigquery-release-notes`) and run:

```bash
# Run using the configured virtual environment Python interpreter
.\venv\Scripts\python.exe app.py
```

### 2. Access the Application

Once the server starts up, open your web browser and navigate to:

```text
http://127.0.0.1:5000
```

---
*Created as part of pairing session with Antigravity.*
