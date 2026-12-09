# Firefly Count (Đếm Đom Đóm)

An HTML5 game for **Playgama** (Bridge SDK), built with **Phaser 4**, TypeScript and Vite.
It reaches Facebook and other portals through Playgama's distribution; there is no own backend.

Fireflies in 2–3 colours drift and blink for a moment, then go dark. Say how many of each colour you saw.
10 rounds per game; later rounds have more fireflies, a third colour and less time.

- **Scoring** per colour: exact +100, off by 1 +50, off by 2 +20. Answer within 3 s → ×1.5. 1 coin per 100 points.
- **Daily challenge**: the same fireflies for everyone each UTC day (seed `hash32('g01-' + date)`, date from
  Bridge server time), one scored run per day, streak.
- **Daily reward** (Bridge `dailyRewards`): days 1–6 give coins, day 7 the rare *Moon moth* skin. "Watch ad: ×2" doubles it.
- **Skins**: Classic (free), Lantern (200 coins), Star (300 coins), Moon moth (day-7 reward). Cosmetic only: the three
  colours never change.
- **Rewarded ad**: "Watch ad: replay fireflies" once per game, normal mode only. **Interstitial** only when leaving the
  results screen, at least 60 s apart.
- **Languages**: English (default) and Vietnamese, from `bridge.platform.language` at start; the switch in Settings
  applies to the session only.
- **Layout**: portrait 720×1280, landscape 1280×720 and square 1000×1000 frames, chosen from the screen shape; the
  background always covers the whole screen. Rotating mid-round keeps the round going.
- **Controls** follow `bridge.device.type`. Mobile: touch. Desktop: mouse plus keyboard — digits type a count (two digits
  within 0.6 s make 10–20), Tab / Shift+Tab or ←/→ change colour, ↑/↓ or +/− adjust, Backspace clears, Enter confirms,
  **P** pauses.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (Bridge runs in its mock mode)
npm test           # scoring, difficulty, round generator, RNG, storage, layout, i18n
npm run build      # type-check + production build into dist/
npm run zip        # dist/ → firefly-count.zip for the Playgama Developer Console
```

Dev-only URL flags (stripped from production builds, Playgama rule 1.2.7): `?features=all` shows every optional
button (share, invite, community, add to home, more games, ads, in-game leaderboard), `?device=desktop|mobile`
forces the control scheme, `?cover=1` draws the store cover.

Other scripts: `npm run locales` regenerates `src/locales/*.json` from `scripts/locales.mjs`; `npm run audio`
re-renders `public/audio/*` (needs ffmpeg and Playwright); `npm run media` captures the store media into `media/`
while `npm run dev` is running (needs Playwright).

## Playgama Bridge

`@playgama/bridge` is bundled by its Vite plugin in `local` mode: `playgama-bridge.js` ships inside the build, nothing
loads from a CDN (rule 1.2.5). `src/platform/PlatformService.ts` is the only file that talks to Bridge; the UI shows a
button only when the platform supports it.

| Feature | Bridge API |
| --- | --- |
| Start, loading, ready | `initialize()`, `setGameLoadingProgress()`, `platform.sendMessage('game_ready')` |
| Level events | `sendMessage('level_started' / 'level_completed' / 'level_paused' / 'level_resumed')` |
| Language, device, pause, audio | `platform.language`, `device.type`, `PAUSE_STATE_CHANGED`, `AUDIO_STATE_CHANGED` |
| Saved progress | `storage.get / set` (best, streak, settings, coins, skins…), saved after a game or a change, never per frame |
| Daily seed | `platform.getServerTime()` (falls back to the device clock) |
| Leaderboard | `leaderboards.setScore('main')`; `in_game`: `getEntries('main', {period: daily / permanent})` → Today / All time tabs and "#N today"; `native_popup`: `showNativePopup('main')`; otherwise hidden |
| Ads | `showRewarded()` (reward only on state `rewarded`), `showInterstitial()` |
| Social | `share('score')`, `inviteFriends('default')`, `joinCommunity()`, `addToHomeScreen()` — each only if `is…Supported` |
| Daily reward | `dailyRewards.getRewards / getCurrentDay / getCurrentReward / claimCurrentReward` |
| More games | `crossPromo.show()`, only when `platform.isExternalLinksAllowed` |
| Version, telemetry | `gameVersion` (from `package.json`, set before `initialize`), `analytics.send` via `PlatformService.track()` |

### Telemetry (custom events)

Bridge already records sessions, ads, `game_ready` and the `level_*` messages; the game adds only what it alone knows.
All values are bounded; no ids, text or URLs.

| Event | When | Data |
| --- | --- | --- |
| `round_started` | A round's fireflies appear | `round_index` 1–10, `mode` normal/daily, `first_game` |
| `round_completed` | The player confirms an answer | the above + `points`, `quality` perfect/partial/miss, `speed_bonus`, `replayed`, `answer_s` (0–30) |
| `game_abandoned` | Menu or Play again from the pause menu mid-game | `round_index`, `mode`, `first_game`, `via` home/restart |
| `results_exit` | Leaving the results screen | `to` again/menu/leaderboard, `mode` |
| `performance_sample` | Every ~30 s of active, visible play (never menus, pause or a hidden tab) | Playgama's contract: `target_fps` 60, frame-time percentiles, long-frame counts, `game_version` |

`first_game` is true until the player finishes a game, so the funnel of new players can be read on its own. A
`round_started` without a `round_completed` and without `game_abandoned` is a player who closed the game mid-round.
Bump `version` in `package.json` for every upload.

`public/playgama-bridge-config.json` (copied to the build root) holds the leaderboard, share/invite ids, daily rewards,
cross-promo and ad settings.

## Before publishing

1. In the Playgama Developer Console, create the game and a **SaaS leaderboard** with id `main` (higher is better),
   then put its public token in `saas.publicToken` of `public/playgama-bridge-config.json` (already set for this app). A player must have a Playgama account id for a score to be saved; signed-out players get a "Sign in to save scores" button on the leaderboard.
   The Config Editor can edit the rest of that file.
2. Optional: add games to `crossPromo.games`, and the Facebook page for "Community".
3. `npm run build && npm run zip`, upload `firefly-count.zip`, run the **QA Tool** / "Test Game" and fix what it reports.
4. Orientation: **both** (all three frames are supported). Languages: en, vi. Category: puzzle.
5. Media from `media/`: covers 800×800, 1080×1920, 1920×1080; screenshots portrait and landscape; `share.png` 1200×627.

Store text (en):

- **Title**: Firefly Count
- **Description**: Fireflies in yellow, green and pink light up the bamboo night for a moment, then go dark. How many of
  each colour did you see? Ten quick rounds, faster and busier each time. Beat your best, play the same daily challenge as
  everyone else, collect coins and unlock new firefly skins.
- **How to play**: Watch the fireflies while they glow. When they go dark, pick each colour and enter how many you saw
  (tap the numbers, or type them on a keyboard), then Confirm. Exact counts score 100 per colour, close counts score less,
  and answering within 3 seconds multiplies the round by 1.5.

## Project layout

```
src/
  platform/PlatformService.ts   all Bridge calls
  core/      app services: storage (Bridge), i18n, sound (Phaser audio files), rng / daily seed, events
  logic/     pure game rules: difficulty, round generator, scoring (unit-tested)
  ui/        layout (frames), BaseScene, Popup, AnswerPanel, TutorialOverlay, buttons, chips, theme
  scenes/    Preload, Landing, Game, Pause, Score, Leaderboard, Settings, DailyReward, Skins, HomePrompt, Cover (dev)
  art/       SVG/Canvas art ported from the design (fireflies and skins, icons, background, jar, hand, logo)
public/
  playgama-bridge-config.json
  audio/     sfx and music (.ogg + .mp3), rendered by scripts/render-audio.mjs
scripts/     zip, locales, render-audio, media
media/       store covers and screenshots
```
