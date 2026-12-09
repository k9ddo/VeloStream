# VeloFlix — Architecture Reference

> Keep this updated with every meaningful change. Replace old entries, never duplicate.

---

## Stack
| Layer | Tech |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui |
| Routing | React Router v6 |
| Data fetching | @tanstack/react-query |
| Data source | TMDB API (`src/utils/api.ts`) |
| Persistence | localStorage only (no backend) |
| Deployment | Vercel |

---

## Pages (src/pages/)
| File | Route | Purpose |
|---|---|---|
| Index.tsx | `/` | Homepage — Hero, ContinueWatching, Collections, StreamingCollections, MediaGrid rows |
| Movies.tsx | `/movies` | Movie browse tabs (Popular, Now Playing, Top Rated) |
| TVShows.tsx | `/tv-shows` | TV browse tabs |
| Search.tsx | `/search?q=` | Search results |
| Watchlist.tsx | `/watchlist` | User's saved watchlist + watch history |
| NotFound.tsx | `*` | 404 |

> ❌ NO separate Watch page. NO separate Details page. NO separate Collection page.
> Everything opens as a **modal** via context providers.

---

## Modals (the real "pages")
| Component | Context | Trigger | Does |
|---|---|---|---|
| `DetailsModal.tsx` | `DetailsModalContext` | `openModal(id, type, autoPlay?)` | Full details, embedded video player, episodes, recommendations |
| `CollectionModal.tsx` | `CollectionModalContext` | `openCollectionModal(id)` | Franchise/collection content |

**DetailsModal** has its own `VideoPlayerOverlay` sub-component (iframe player with server picker). The modal handles:
- Details display
- Play button → `openPlayer(season, episode)` → opens `VideoPlayerOverlay`
- Auto-save to watchlist on play
- Progress tracking (interval every 30s, saves on player close)
- autoPlay flag → restores last watched season/episode from history

---

## Key Components
| Component | Purpose |
|---|---|
| `MediaCard.tsx` | Poster card + hover popup (title, synopsis, buttons, progress bar). Popup rendered via **`createPortal` to `document.body`** using `getBoundingClientRect()` — immune to parent `overflow:hidden` or CSS transforms. Props: `media`, `index?`, `autoPlay?` |
| `MediaGrid.tsx` | Responsive auto-fill grid of MediaCards (`minmax(130px, 1fr)`) |
| `ContinueWatching.tsx` | Horizontal scroll row of in-progress items. Uses MediaCard with `autoPlay` to resume immediately |
| `StreamingCollection.tsx` | Carousel of cards for Netflix Originals / Disney+ etc. Uses MediaCard |
| `Hero.tsx` | Full-width backdrop hero on homepage |
| `Collections.tsx` | Popular Collections carousel (franchise collections) |
| `Navbar.tsx` | Top navigation |
| `Layout.tsx` | Wraps all pages; renders Navbar + DetailsModal + CollectionModal |

---

## Watch History & Progress (src/utils/watchlist.ts)
```
localStorage key: "watch-history"   → WatchHistoryItem[]
localStorage key: "watchlist"       → Media[]
```

**WatchHistoryItem** extends Media with:
- `watchedAt: string` — ISO timestamp
- `season?: number`, `episode?: number`, `episodeName?: string` — TV position
- `progressPercent?: number` — 0–99 (capped; 100 = completed, hidden from Continue Watching)
- `runtimeMinutes?: number` — total runtime for progress bar calculation

**How progress is saved:**
1. User clicks Play → `openPlayer()` in DetailsModal → `addToWatchHistory()` with `progressPercent: 5` (started)
2. `useEffect` in DetailsModal fires interval every 30s → updates `progressPercent` based on elapsed time / runtime
3. On player close or episode switch → final save triggered by effect cleanup

**Events:**
- `WATCHLIST_UPDATED_EVENT = 'watchlist-updated'`
- `WATCH_HISTORY_UPDATED_EVENT = 'watch-history-updated'`

Components subscribe to both events to stay in sync.

---

## Data Flow: User Clicks a Card
```
MediaCard click
  → openModal(id, type, autoPlay)      [DetailsModalContext]
    → DetailsModal fetches data         [TMDB API]
      → if autoPlay: check history for last season/episode
        → openPlayer(season, episode)
          → VideoPlayerOverlay renders iframe
          → interval saves progress every 30s
          → on close: final progress saved
```

---

## Providers (src/utils/providers.ts)
Streaming embed URL providers. Two groups:
- `providers[]` — English servers
- `hindiProviders[]` — Hindi dubbed servers

Selected per-session in the DetailsModal player UI. Not persisted.

---

## Auth & Access
- `CaptchaGate` — shown first, must pass captcha
- `AuthGate` — shown after captcha, requires Firebase auth

Both wrap the entire app in `App.tsx`.

---

## Changelog
| Date | Change |
|---|---|
| 2026-02-21 | Added ContinueWatching row to homepage |
| 2026-02-21 | Enhanced MediaCard hover popup (title, synopsis, progress bar from real % ) |
| 2026-02-21 | StreamingCollection now uses MediaCard for hover popup |
| 2026-02-21 | DetailsModal: time-based progress tracking + autoPlay restores last episode |
| 2026-02-21 | WatchHistoryItem gains progressPercent + runtimeMinutes fields |
| 2026-02-21 | MediaCard popup now uses createPortal + getBoundingClientRect — fixes clipping in carousels and scrollable rows |
| 2026-02-21 | ContinueWatching deduplicates by series id — shows one entry per show/movie not per episode |
