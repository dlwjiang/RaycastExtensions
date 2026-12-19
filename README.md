<div align="center">

<img src="byok-calendar/assets/extension-icon.png" alt="BYOK Natural Language Calendar Icon" width="84" height="84" />

# Raycast Extensions

**Native-first, thoughtfully crafted Raycast extensions for macOS.**

[![macOS](https://img.shields.io/badge/macOS-Native_EventKit-111111?style=flat-square&logo=apple&logoColor=white)](byok-calendar/swift/EventKitBridge)
[![Raycast](https://img.shields.io/badge/Raycast-Extension-FF6363?style=flat-square&logo=raycast&logoColor=white)](https://www.raycast.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](byok-calendar/package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-6B7280?style=flat-square)](byok-calendar/package.json)

[Extensions](#extensions) &nbsp;·&nbsp; [Adaptive Views](#adaptive-visual-confirmation) &nbsp;·&nbsp; [Commands](#commands) &nbsp;·&nbsp; [Quick Start](#quick-start) &nbsp;·&nbsp; [Development](#development)

<br />

<a href="media/byok-calendar-demo.mp4">
  <img src="media/byok-calendar-demo.gif" alt="BYOK Natural Language Calendar live demo — natural language parsing, conflict detection, spatial view morphing, and native macOS EventKit sync" width="860" />
</a>

<sub>
  <strong>BYOK Natural Language Calendar</strong> — Type natural language, inspect live calendar conflicts, nudge across days &amp; views with smooth spatial transitions, and save directly to Google / iCloud / Exchange via macOS EventKit.
  <br />
  <a href="media/byok-calendar-demo.mp4">Watch full 24&nbsp;fps HD video (283&nbsp;KB MP4)</a>
</sub>

</div>

---

## Extensions

| Extension | Description | Platform | Docs |
| :--- | :--- | :---: | :---: |
| <img src="byok-calendar/assets/extension-icon.png" width="20" align="absmiddle" /> **[BYOK Natural Language Calendar](byok-calendar/)** | Create macOS & Google Calendar events from natural language on **Raycast Free** using your own LLM key (OpenAI, Gemini, Anthropic, OpenRouter, or Ollama) with zero-input adaptive visual previews and native EventKit sync. | macOS | [README](byok-calendar/README.md) · [Changelog](byok-calendar/CHANGELOG.md) |

---

## Featured: BYOK Natural Language Calendar

Skip Raycast Pro lock-in and skip Google Cloud OAuth setup. **BYOK Natural Language Calendar** parses natural language with your own LLM API key and writes directly through a native Swift **EventKit** bridge — so every Google, iCloud, or Exchange calendar enabled in **System Settings → Internet Accounts** syncs two-way automatically.

### Adaptive Visual Confirmation

Instead of dropping you into a wall of form fields, **Create Calendar Event** lands on a live, zero-input calendar visual tailored to your event's timeframe — complete with real schedule context, conflict detection, and one-keystroke adjustments.

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="byok-calendar/media/byok-calendar-1.png" alt="7-Day Rolling Week View" width="100%" />
      <br />
      <strong>7-Day Rolling Week</strong>
      <br />
      <sub>Today-first stationary hour grid with smooth time gliding and real schedule context.</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="byok-calendar/media/byok-calendar-2.png" alt="Multi-Day Span and Month View" width="100%" />
      <br />
      <strong>Multi-Day &amp; Month</strong>
      <br />
      <sub>Full month layout with range pills and an existing-event heads-up for longer spans.</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="byok-calendar/media/byok-calendar-3.png" alt="Today Timeline View" width="100%" />
      <br />
      <strong>Today Timeline</strong>
      <br />
      <sub>Focused same-day schedule with a live <code>NOW</code> marker and relative countdown.</sub>
    </td>
  </tr>
</table>

> Also adapts automatically for **Conflict Warnings** (hatched overlap + one-key snap to the next free slot), **Timezone Conversions**, **Overnight Midnight Bridges**, **Ambiguous Relative Dates**, and **12-Month Horizons**.

### Commands

| Command | Mode | What It Does |
| :--- | :---: | :--- |
| **Create Calendar Event** | View | Type natural language (or pass it inline) to preview on an adaptive calendar visual, nudge with shortcuts or **Quick Adjust** pills, and press `↵` to save. |
| **Quick Create Calendar Event** | No-View | Instant one-shot creation straight from Raycast root search (pairs great with a short alias like `qe`). |
| **Create Event from Selected Text** | View | Parses highlighted text from any app into the visual confirmation view; safely prefills clipboard text for review if nothing is selected. |
| **Set Default Calendar** | View | Pick your default macOS or Google calendar from a live list of synced calendars (switching calendars inside any preview also persists automatically). |

### Supported BYOK Providers

| Provider | Default Model | Highlights |
| :--- | :--- | :--- |
| **OpenAI** | `gpt-6-luna` | Fast & low-cost (`reasoning_effort: "none"`) |
| **Google Gemini** | `gemini-2.5-flash-lite` | Ultra-fast parsing |
| **Anthropic (Claude)** | `claude-haiku-4-5` | Fast Claude preset |
| **OpenRouter** | `openai/gpt-6-luna` | Unified access to OpenAI, Gemini, Claude & custom slugs |
| **Custom (Ollama, Groq, etc.)** | `llama3.2` | Local `http://localhost` or any `https://` OpenAI-compatible API |

<details>
<summary><strong>Confirmation Keyboard Controls</strong> (click to expand)</summary>

<br />

| Shortcut | Day / Week / Conflict | Month / Multi-Day / Horizon |
| :--- | :--- | :--- |
| `↵` | Save event to calendar | Open Day View *(timed)* · Save *(all-day / multi-day)* |
| `⌘ ↵` | — | Save event directly |
| `⌥ ←` / `⌥ →` | Move ±1 day *(or snap alternate date)* | Move ±1 day *(or snap alternate date)* |
| `⌥ ↑` / `⌥ ↓` | Shift ±30 minutes *(stationary axis)* | Move ±1 week |
| `⌘ S` | Snap to next free slot *(on conflict)* | Snap to next free slot *(on conflict)* |
| `⌘ D` | Change duration | Change duration *(timed)* |
| `⌘ L` | Switch target calendar | Switch target calendar |
| `⌘ ⇧ A` | Toggle All-Day / Timed | Toggle All-Day / Timed |
| `⌘ E` | Open full Edit Form | Open full Edit Form |

</details>

---

## Quick Start

1. **Sync your calendars on macOS**
   Open **System Settings → Internet Accounts** (Google, iCloud, or Exchange) and make sure **Calendars** is enabled.
2. **Clone and load the extension in Raycast**
   ```bash
   git clone https://github.com/dlwjiang/RaycastExtensions.git
   cd RaycastExtensions/byok-calendar
   npm install
   npm run dev
   ```
3. **Add your API key**
   Open **Raycast Settings → Extensions → BYOK Natural Language Calendar**, choose your provider, and paste your key (stored in Raycast's local encrypted password store, scoped per provider).
4. **Grant Calendar access**
   Approve macOS Calendar access on first run — or press `⌘ ⇧ C` inside the extension after enabling it in **System Settings → Privacy & Security → Calendars**.

---

## Development

### Repository Layout

```text
RaycastExtensions/
├── byok-calendar/          # BYOK Natural Language Calendar Raycast extension
│   ├── src/                # React/TypeScript commands, LLM parser, SVG calendar engine & morph transitions
│   ├── swift/              # Native macOS EventKitBridge Swift package
│   ├── assets/             # Extension icon
│   ├── media/              # Extension README screenshots & demo media
│   └── metadata/           # Raycast Store gallery screenshots (2000×1250)
├── media/                  # Repository-level optimized demo GIF & HD MP4
├── tests/                  # Node test suite for date utils, LLM normalization, transitions & visuals
└── _prototypes/            # Interactive HTML design explorations (viz, morphs, icons)
```

### Build, Lint & Test

```bash
cd byok-calendar

npm run typecheck   # TypeScript check
npm run lint        # Raycast ESLint checks
npm run build       # Production Raycast build
```

To run the unit test suite (42 tests covering date utilities, LLM normalization, spatial morph transitions, and SVG visuals):

```bash
cd byok-calendar
npx tsc --outDir dist-test
node --test ../tests/byok-calendar/parser.test.mjs
```

---

<div align="center">
<sub>Built by <a href="https://github.com/dlwjiang">David Jiang</a> · Released under the MIT License</sub>
</div>
