# 🐺 WolfieWidget — StreamElements Custom Widget

A comprehensive, all-in-one StreamElements overlay widget with a **gothic dark theme**. Handles alerts, timers, event queues, goal bars, tickers, session stats, chat commands, and API integrations — all fully configurable from the StreamElements editor.

---

## 📁 File Structure

```
WolfieWidget/
├── widget.html    → HTML structure (alerts, timers, queues, goals, stats, ticker)
├── widget.css     → CSS styling (gothic theme, animations, responsiveness)
├── widget.js      → JavaScript (event handling, timers, queues, API, dynamic updates)
├── widget.json    → StreamElements Fields configuration (editor settings panel)
└── README.md      → This documentation
```

---

## 🚀 How to Install in StreamElements

1. Go to **[StreamElements Overlay Editor](https://streamelements.com/dashboard/overlays)**
2. Create a new overlay or edit an existing one
3. Click **Add Widget → Static / Custom → Custom Widget**
4. Click the **widget gear icon** to open the editor
5. Paste each file into its corresponding tab:

| Editor Tab   | File            |
|-------------|-----------------|
| **HTML**    | `widget.html`   |
| **CSS**     | `widget.css`    |
| **JS**      | `widget.js`     |
| **Fields**  | `widget.json`   |

6. Click **Done** → position/resize the widget in the overlay
7. Configure settings using the **gear icon** (fields from `widget.json` will appear)

---

## ✨ Features Overview

### 🔔 Alert System (Queue-Based)
- Displays alerts for: **Follows, Subs, Resubs, Gift Subs, Tips, Raids, Cheers/Bits**
- Alerts queue up and display one at a time — no overlapping
- Each event type has unique icon, color theme, and title
- Configurable duration and optional alert sound
- Animated entrance/exit with gothic frame styling

### ⏱️ Timer / Countdown
- **Count-Up Mode**: Stream uptime timer (starts at 00:00:00)
- **Countdown Mode**: Configurable countdown with warning state (flashes red)
- Chat commands for mods: `!timer start`, `!timer stop`, `!timer reset`, `!timer set 30`, `!timer add 5`

### 📋 Event Queue (Recent Events)
- Rolling list of recent stream events with icons and timestamps
- Animated slide-in entries
- Configurable max items (default: 8)
- Auto-trims oldest events

### 📊 Goal Bar
- Track progress toward **Subscriber**, **Follower**, or **Tip** goals
- Animated fill bar with shimmer effect
- Auto-updates from session data
- Chat commands for mods: `!goal set 200`, `!goal label Follower Goal`

### 📰 Ticker / Info Bar
- Scrolling or static text banner
- Customizable message from settings
- Mods can update live via: `!ticker Your new message here`

### 📈 Session Stats
- Live counters for: **Followers, Subscribers, Tips, Cheers**
- Animated bump effect when values change
- Updates in real-time from StreamElements session data

### 🌟 Visual Effects
- Floating ambient particles (configurable count)
- Gothic decorative corners on alert frames
- Glow/pulse animations throughout
- Backdrop blur on all panels

### 🎧 ASMR Sound Queue & Timer
- **Dedicated ASMR countdown timer** — defaults to 5 minutes per sound
- **Visual-only queue** — displays up to 5 queued sounds as text (no audio connection)
- Viewers request sounds via chat: `!queue tapping`, `!queue rain sounds`, etc.
- "Now Playing" display shows the current active sound name
- Timer auto-advances to next queued sound when it expires
- Progress bar drains as the timer counts down
- Last 30 seconds flash crimson as a warning
- Mods can skip, clear, or adjust timer duration via `!asmr` commands
- Configurable: who can queue (everyone vs mods), timer duration, max queue size

### 🔌 API Polling
- Poll any external JSON API at a configurable interval
- Useful for game stats, weather, custom data feeds
- Emits `wolfieApiData` custom event for extensibility

---

## 🎨 Theme Customization

All colors and styling are controlled through **CSS custom properties** and the **StreamElements Fields panel**:

| Setting           | Default     | Description                          |
|-------------------|-------------|--------------------------------------|
| Primary Color     | `#dc143c`   | Crimson — borders, glows, highlights |
| Accent Color      | `#c9a84c`   | Gilded Gold — titles, goals, accents |
| Secondary BG      | smoke black | Smoke Black — panel backgrounds      |
| Text Color        | `#ede6d6`   | Warm parchment text                  |
| Background Opacity| `0.88`      | Panel transparency                   |

### Fonts Used
- **UnifrakturMaguntia** — Gothic display (alert titles)
- **Cinzel** — Elegant serif (headings, values)
- **Raleway** — Clean sans-serif (body text)

---

## 💬 Chat Commands

### Everyone (configurable)
| Command                | Action                              |
|------------------------|-------------------------------------|
| `!queue tapping`       | Add "tapping" to the ASMR queue     |
| `!queue rain sounds`   | Add "rain sounds" to the queue      |

### Mod/Broadcaster Only
| Command                | Action                              |
|------------------------|-------------------------------------|
| `!timer start`         | Start the timer                     |
| `!timer stop`          | Pause the timer                     |
| `!timer reset`         | Reset timer to initial value        |
| `!timer set 30`        | Set a 30-minute countdown           |
| `!timer add 5`         | Add 5 minutes to countdown          |
| `!goal set 200`        | Change goal target to 200           |
| `!goal label New Goal` | Change the goal bar label           |
| `!ticker Hello world`  | Update the ticker text              |
| `!asmr skip`           | Skip current ASMR sound             |
| `!asmr clear`          | Clear the entire ASMR queue         |
| `!asmr time 3`         | Set ASMR timer to 3 minutes         |

---

## 🧩 JavaScript Public API

The widget exposes `window.WolfieWidget` for programmatic control:

```javascript
// Trigger a custom alert
WolfieWidget.queueAlert({
  type: 'tip',
  icon: '🎉',
  title: 'Custom Alert!',
  name: 'WolfieBot',
  message: 'Something cool happened!',
  amount: '$25.00'
});

// Timer controls
WolfieWidget.startTimer();
WolfieWidget.stopTimer();
WolfieWidget.resetTimer();
WolfieWidget.setCountdown(30);  // 30-minute countdown
WolfieWidget.addTime(5);        // add 5 minutes

// Goal controls
WolfieWidget.setGoal(75, 100);  // 75 of 100

// Ticker
WolfieWidget.setTicker('New ticker message!');

// Section visibility
WolfieWidget.showSection('goal-section');
WolfieWidget.hideSection('event-queue');

// Read state
console.log(WolfieWidget.getState());
console.log(WolfieWidget.getConfig());
```

---

## 🔧 Extending the Widget

### Adding a New Event Type
1. Add a new `case` in the `onEventReceived` switch block in `widget.js`
2. Create a handler function following the existing pattern
3. Call `queueAlert()` and `addEventToQueue()` as needed

### Custom API Integration
1. Enable API Polling in the Fields panel
2. Set your API URL and interval
3. Modify `handleApiResponse()` in `widget.js` to process your data
4. Or listen for the custom event:
```javascript
window.addEventListener('wolfieApiData', (e) => {
  console.log('API data:', e.detail);
});
```

### Adding New CSS Animations
Add keyframe animations in `widget.css` and apply them with classes toggled in JS.

---

## 📱 Responsive Design

The widget adapts to different overlay sizes:
- **> 600px** — Full layout with all panels
- **400–600px** — Compact stats, smaller fonts, narrower queue
- **< 400px** — Minimal layout with tighter spacing

---

## 🛡️ Security

- All dynamic text content is HTML-escaped to prevent XSS
- Chat commands are restricted to mods/broadcasters only
- API polling uses standard fetch with error handling

---

## 📝 License

Free to use and modify for your streams. Built with 🐺 by the Wolfie team.
