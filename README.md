# Sweeper

**Scopa Italian card game score calculator & digital companion**

_by [Kim Robinson](https://github.com/kimmykokonut)_

| Home                            | Calculator                            | Scorecard                                                 |
| ------------------------------- | ------------------------------------- | --------------------------------------------------------- |
| ![Home](src/assets/ss-home.png) | ![Calculator](src/assets/ss-calc.png) | ![Scorecard page screenshot](src/assets/ss-scorecard.png) |

| Setup                                                       | Scoring Action                                   | Stats                                             |
| ----------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------- |
| ![Scorecard setup page screenshot](src/assets/ss-setup.png) | ![Scoring screenshot](src/assets/ss-scoring.png) | ![Stats page screenshot](src/assets/ss-stats.png) |

See app [live](https://kimmykokonut.github.io/sweeper/)
_In Browser, choose `Add to Home Screen` for the best mobile experience._

---

📝 No more hunting for scrap paper and a pen to keep score while playing Scopa!

🤯 Discover your Primiera total without a headache.

🧮 Let the smart count assistant balance your cards and coins automatically.

🌞 Save your mental energy for that Settebello swipe.

🤖 Play 1v1 Standard Italian Scopa against a built-in computer opponent—100% offline.

## Jump around

- [Introduction](#introduction)
- [Features](#features)
- [Toolbelt](#toolbelt)
- [Known Bugs](#known-bugs)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Setup](#setup)
  - [Progressive Web App (PWA)](#optional-pwa)
- [Phases & Stretch Goals](#phases--stretch-goals)
- [Contact and Support](#contact-and-support)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## Introduction

This project was originally inspired when teaching friends and family how to play Scopa, specifically the inevitable, collective headache when trying to figure out Primiera scoring at the end of a round.

I **greenfielded the initial project from scratch**—writing the core Primiera calculator logic, card data models, Neapolitan suit point rankings, and table layout by hand to sharpen my TypeScript and React skills. I also set up Vite's Progressive Web App (PWA) plugin on my own so I could have an installable, app-like experience on my phone without needing to manage native code or maintain a mobile app store presence. (And less maintenance on my end!)

Once that foundation was humming, I decided to use the project as an opportunity to dive into **AI-assisted development with Google's Antigravity (AGY)** to ramp up velocity and explore modern agentic workflows. Pairing with AGY as an AI pair-programmer, I directed and reviewed the expansion of Sweeper into a complete Scopa scorekeeping companion: tackling complex multi-player two-way auto-fill math, persistent game state, and dynamic mobile viewports. Every chunk was reviewed, tested, and manually committed, combining handcrafted domain logic with prompt-driven engineering to build a polished, full-featured digital scorepad!

## Features

Here is what Sweeper brings to your game table:

### 🤖 Play Scopa vs. Computer (1v1 Standard Italian Rules)

- **Pure Rules Engine**: Decoupled TypeScript game engine enforcing official Scopa rules—Fisher-Yates shuffling with the 3-King misdeal guard, mandatory single-card match priority, backtracking subset-sum capture solver, and final-trick non-Scopa handling—reusing the existing Primiera and Scorecard calculators with zero duplicated scoring logic (**128 Vitest unit tests**).
- **Fair-Play Heuristic CPU**: **Casual** and **Smart** difficulty tiers that evaluate moves strictly from visible board state without peeking at your hand or remaining stock.
- **Zero-Asset Web Audio API SFX**: Procedural sound engine synthesizing card flicks, table taps, brass trumpet Scopa fanfares, Settebello chimes, and match victory chords live via oscillators, noise buffers, and biquad filters—0 KB of audio files, with persistent mute control.
- **Mobile-First Table UX & Onboarding**: Zero-scroll `100dvh` card table supporting all 7 regional decks, pure-CSS card animations (`prefers-reduced-motion` aware), Italian tricolor confetti & spinning gold Denari coin celebrations, a live 3-step interactive controls walkthrough, and a shared 2-tab Rules & Scoring reference modal.

### 🏆 Full Scopa Scorecard (2–4 Players)

- Set up matches for 2, 3, or 4 players (individuals or 2-teams-of-2) with custom names and target scores (11 pts or custom), plus auto-memory for recent player names.
- **Compact Mobile Scoring**: Responsive multi-player sweep steppers, live round points summary pinned to the bottom, and a smart Save button that only reveals once all categories are decided.
- Live leaderboard, progress bars, collapsible round breakdown, and instant victory banners.

### ⚡ Smart Count Verification Assistant

- **Two-Way Auto-Fill**: In 2-player games, entering 23 cards for Player 1 immediately auto-balances Player 2 to 17 (out of 40 total), and vice versa.
- **Remainder Balancing**: For 3+ players, enter counts for all players except the last and the remainder auto-fills instantly.
- **Deck Safeguards**: Clean backspace deletion without snapbacks, strictly capped at 40 total cards and 10 total coins with auto-winner detection.

### 🃏 Authentic Primiera Calculator (Standalone & Embedded)

- Available as a standalone tab in bottom navigation or embedded right inside the round scoring dialog.
- **Regional Italian Deck Switcher**: Quick-switch among 7 authentic regional deck styles (**Napoletane**, **Piacentine**, **Siciliane**, **Bergamasche**, **Sarde**, **Romagnole**, and **Bresciane**) directly from the Home screen, syncing card art across the calculator, scorecard, and home navigation.
- Accurate Scopa Primiera point values ($7=21, 6=18, \dots$, face cards $=10$) with visual point tier badges (gold for high tier, mint for lower).
- **Deck Uniqueness Locks**: Claimed cards automatically lock for other players with a `🔒 Taken by Player` badge.
- **Direct Hand Transfer**: One-tap transfer from standalone calculator directly into a fresh Round 1 scorecard with the winner pre-selected.

### 📊 Game History, Head-to-Head & Vs. CPU Records

- Archived game history saved directly in browser `localStorage`—no accounts or database servers needed.
- **Head-to-Head, Game Log & Vs. CPU Tabs**: Tracks series records, win rates, total sweeps, and category dominance (Carte, Denari, Settebello, Primiera) across manual and computer matches (auto-hiding the `Vs. CPU` tab until you finish your first CPU match).
- Complete round-by-round reviews with individual game deletion and clear-all controls.

### 💾 Backup, Export & Restore (Zero-Cloud Match Transfer)

- **JSON Backup Export**: Download your completed match history as a portable `.json` file (`sweeper-history-YYYY-MM-DD.json`) with one tap.
- **Cross-Device Restore & Merge**: Transfer your match history between phones, tablets, or browsers with intelligent duplicate detection—choose to **Merge** new games safely or **Replace** completely.
- **Defensive & Private**: 100% client-side validation against corrupted files with zero accounts, cloud tracking, or external server dependencies.

### 📱 Mobile-First Design System & WCAG Accessibility

- Immersive emerald-green card table theme with dynamic viewport sizing (`dvh`) and responsive CSS grids (zero horizontal scrolling).
- **Design Token Discipline**: Refactored static hardcoded magic values (e.g., arbitrary pixel sizes created by AI) into semantic, responsive Tailwind CSS tokens.
- **Full WCAG 2.1 Audit**: Paired with AGY to achieve WCAG AAA contrast ratios (> 7:1), WCAG AA 44px minimum touch targets, and full screen-reader semantics (`role="status"`).
- Consistent modal controls: tap the background or press `Escape` to dismiss.

### 💾 Match Persistence, Paused Games & Crash Recovery

- Active games automatically persist to `localStorage` with defensive schema validation.
- **Multi-Game Pause & Resume**: Pause in-progress games from the Home screen or Scorecard to finish later; review, resume, or delete unfinished matches in a dedicated collapsible drawer in Game History.
- Quick-resume banner on the home screen lets you jump straight back into your active match.
- Styled fallback error boundary with instant recovery options to return home or start fresh.

### 🔔 Centralized Toast Architecture & Feedback

- Non-blocking user feedback for saves, exports, and imports powered by a decoupled `ToastProvider` and typed `useToast` React Context hook.
- Features CSS keyframe slide-in physics, debounced timer cleanup via `useRef` to prevent race conditions, and ARIA live regions.

### 📲 100% Offline Progressive Web App (PWA)

- Install Sweeper directly to your phone's home screen via Safari or Chrome.
- Complete offline precaching: all 40 Italian cards and assets load instantly without internet.

## Toolbelt

![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![React Router](https://img.shields.io/badge/React_Router-%23CA4245.svg?style=for-the-badge&logo=react-router&logoColor=white)
![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-%23449C44.svg?style=for-the-badge&logo=vitest&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=github-actions&logoColor=white)
![HTML5](https://img.shields.io/badge/html5-%23E34F26.svg?style=for-the-badge&logo=html5&logoColor=white)
![Markdown](https://img.shields.io/badge/Markdown-000000?style=for-the-badge&logo=markdown&logoColor=white)
![npm](https://img.shields.io/badge/npm-CB3837?style=for-the-badge&logo=npm&logoColor=white)
![Git](https://img.shields.io/badge/git-%23F05033.svg?style=for-the-badge&logo=git&logoColor=white)
![Visual Studio Code](https://img.shields.io/badge/Visual%20Studio%20Code-0078d7.svg?style=for-the-badge&logo=visual-studio-code&logoColor=white)

## Known Bugs

None at this time

## Getting Started

### Prerequisites

1. Code Editor

   To view or edit the code, you will need a code editor or text editor. The open-source code editor I used is Visual Studio Code.
   - Download: [Visual Studio Code](https://code.visualstudio.com/)
   - Select the download most applicable to your OS and system.
   - Download & install -- Windows will run the setup exe and macOS will drag and drop into Applications.

2. Node (& Homebrew)

```bash
node -v
```

_If you don't have node_, you can easily install via homebrew

```bash
brew install node
```

_If you don't have homebrew_, install instructions [here](https://brew.sh/)

### Setup

1. Navigate to the [repository](https://github.com/kimmykokonut/sweeper).

2. Select the `Fork` button and you will be taken to a new page where you can give your repository a new name and description. Choose "create fork".

3. Select the `Code` button and copy the url for HTTPS.

4. On your local computer, create a working directory of your choice.

5. Clone repo:

```bash
git clone https://github.com/kimmykokonut/sweeper
```

6. Navigate into the project directory:

```bash
cd sweeper
```

7. View/Edit in VS Code:

```bash
code .
```

8. Install dependencies:

```bash
npm install
```

9. Run local server for development:

```bash
npm run dev
```

Open [http://localhost:5173/](http://localhost:5173/) with your browser to see the local app.

10. Run test suite:

```bash
npm run test
```

### Optional (PWA)

Vite's Progressive Web App plugin is configured out of the box with offline card precaching.

Build:

```bash
npm run build
```

Test production build locally:

```bash
npm run preview
```

➜ [Localhost url](http://localhost:4173/)

## Phases & Stretch Goals

### Phases

- [x] **Phase 1**: Greenfield Primiera calculator for 1 person
- [x] **Phase 2**: Primiera calculator for up to 4 players with deck uniqueness locks & winner detection
- [x] **Phase 3**: Full Scopa scorecard (2–4 players, teams, smart count assistant, round history)
- [x] **Phase 4**: Progressive Web App (PWA) with full offline Italian card precaching
- [x] **Phase 5**: Game data persistence (`localStorage`) & active game resume flow
- [x] **Phase 6**: Game history archive, head-to-head rivalry records & category dominance
- [x] **Phase 7**: Comprehensive WCAG accessibility audit (AAA/AA), 74 automated unit tests & CI pipeline
- [x] **Phase 8**: Match history backup, JSON export & cross-device restore with duplicate detection
- [x] **Phase 9**: Paused match manager, centralized toast Context architecture & Tailwind design token audit
- [x] **Phase 10**: Playable 1v1 Scopa vs. Computer mode (pure rules engine, fair-play heuristic CPU, zero-asset Web Audio SFX, interactive onboarding, shared rules modal & 128 unit tests)

### Stretch

- [x] Regional Italian deck art selection (Napoletane, Piacentine, Siciliane, Bergamasche, Sarde, Romagnole, Bresciane)
- [x] Custom sound effects & celebratory animations (zero-asset Web Audio API SFX, Italian tricolor confetti & spinning gold Denari coins)
- [ ] Multi-device live game sync

## Contact and Support

If you have any feedback or concerns:

- [Report Bug](https://github.com/kimmykokonut/sweeper/issues)
- [Request Feature](https://github.com/kimmykokonut/sweeper/issues)

## License

[GNU GENERAL PUBLIC LICENSE](/LICENSE)

## Acknowledgements

Card images:

- [Wikimedia Commons (Naples deck)](https://commons.wikimedia.org/wiki/Category:Naples_deck)
- [Wikimedia Commons (Brescia deck)](https://commons.wikimedia.org/wiki/Category:Brescia_deck)
- [vlvoch gitHub](https://github.com/vlvovch/scopa-ai)
