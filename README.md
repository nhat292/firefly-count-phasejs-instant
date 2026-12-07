# Firefly Count (Đếm Đom Đóm)

A Facebook Instant Game built with **Phaser 4** + TypeScript + Vite.

Fireflies in 2–3 colours drift and blink for a moment, then go dark. Say how many of each colour you saw.
10 rounds per game; later rounds have more fireflies, a third colour and less time.

- **Scoring** per colour: exact +100, off by 1 +50, off by 2 +20. Answer within 3 s → ×1.5.
- **Difficulty**: round 1 = 3–6 fireflies, 2 colours, 3.0 s → round 10 = 12–20 fireflies, 3 colours, 1.2 s.
- **Modes**: normal, daily challenge (same seed for everyone each UTC day, one scored run per day, streak),
  friend challenge (same seed as the friend, beat their score).
- **Rewarded ad**: "Replay the fireflies" once per game, normal mode only.
- **Languages**: Vietnamese and English (auto from the Facebook locale, switchable in Settings).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (scoring, difficulty, round generator, RNG, i18n)
npm run build      # type-check + production build into dist/
npm run zip        # dist/ → firefly-count.zip for Facebook Web Hosting (pure Node, works on Windows too)
```

Outside Facebook the game runs with a local fallback: progress is kept in `localStorage`, leaderboards
are empty and the share/challenge/invite/ad buttons say they only work on Facebook. Nothing is faked.
In dev builds, `?seed=123&score=900&from=Nam` opens the game as if from a friend's challenge, and `?local=1`
forces the local fallback.

## Facebook data

All player and social data comes from the Instant Games SDK (`fbinstant.8.0.js`); there is no backend or database.

| Feature | API |
| --- | --- |
| Player name, photo, saved progress | `player.getName/getPhoto`, `player.getDataAsync/setDataAsync` |
| Leaderboards | `getLeaderboardAsync` → `setScoreAsync`, `getConnectedPlayerEntriesAsync`, `getEntriesAsync`, `getPlayerEntryAsync` |
| Share score | `shareAsync` with a 1200×627 image rendered on a canvas |
| Challenge a friend / send result | `context.chooseAsync` or `context.createAsync(playerId)` → `updateAsync` (templates `challenge`, `result`) |
| "You just passed X" | `context.createAsync` → `updateAsync` with `notification: 'PUSH'` (template `beat`), max 1 per chat per day |
| Invite | `inviteAsync` |
| Open from a challenge | `getEntryPointData()` → banner on the main screen |
| Home-screen shortcut | `canCreateShortcutAsync` / `createShortcutAsync` (after game 2 or a new best, max once per 3 days) |
| Rewarded video | `getRewardedVideoAsync(placement)` → `loadAsync` → `showAsync` |

Without a server, the inviter of a friend cannot be verified and rewarded; the invited player gets a welcome message.

## Facebook dashboard checklist

1. Create the app (category **Games**) and add the **Instant Games** product.
2. Instant Games → Settings: orientation **Portrait**; name and description in Vietnamese and English.
3. Leaderboards (integer, higher is better):
   - `firefly_global`: not contextual, never resets
   - `firefly_ctx`: **contextual** (the game calls `firefly_ctx.<contextID>`)
   - `firefly_daily`: not contextual, **Reset Interval: Daily** (the "Today" tab and daily challenge)
4. Custom update templates `challenge`, `beat`, `result` are declared in `public/fbapp-config.json`.
5. Rewarded video: create a placement in Monetization Manager and build with
   `VITE_FB_REWARDED_PLACEMENT=<placement id> npm run build`. Without it the ad button is hidden.
6. `npm run build && npm run zip`, upload `firefly-count.zip` in Web Hosting, push to Testing, and test with
   two real accounts (share, challenge, invite, "tell a friend", leaderboards, ads) on iOS, Android and web.

## If the upload fails

`npm run zip` already produces the layout Facebook expects and stops with an error otherwise:
`index.html` and `fbapp-config.json` at the zip root, only files (no folder entries, no hidden files),
names in lowercase letters, digits, dots and dashes, valid JSON config. Upload that zip as is; do not
re-zip the `dist` folder by hand (zipping the folder itself puts `index.html` one level down).

If Web Hosting still says "Bundle upload failed", open the failed row in Web Hosting for its detail
message, or upload with the Graph API, which returns the exact error:

```bash
curl -X POST "https://graph-video.facebook.com/<APP_ID>/assets" -F "access_token=<APP_TOKEN>" -F "type=BUNDLE" -F "asset=@firefly-count.zip" -F "comment=build"
```

## Project layout

```
src/
  main.ts               Phaser game config (720×1280, Scale.FIT), boot, pause handling
  config.ts             palette, fonts, leaderboard names, ad placement
  fb/                   IFB interface, FBInstantAdapter (real SDK), LocalAdapter (outside Facebook)
  core/                 app services: storage, i18n, RNG, sound synth, ads, growth, share cards
  logic/                pure game rules: difficulty, scoring, round generator (unit-tested)
  art/                  SVG/canvas art ported from the design (fireflies, icons, background, logo, jar, hand)
  ui/                   UIButton, AnswerPanel, TutorialOverlay, Avatar, Toast, theme helpers
  scenes/               Preload, Landing, Game (+tutorial), Pause, Score, Leaderboard, Settings
  locales/              vi.json, en.json (generated by scripts/locales.mjs)
tests/                  vitest unit tests
```

Strings are edited in `scripts/locales.mjs`, then `node scripts/locales.mjs` regenerates both JSON files
(the i18n test fails if vi and en keys or placeholders differ).
