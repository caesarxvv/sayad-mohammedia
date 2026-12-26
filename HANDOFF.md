# Handoff — Sayad Mohammedia popup rework

Last updated: 2026-12-24
Working folder: `/workspace/chats/2a32761d311caa22412205b2`
Branch: `freebuff/2a32761d311caa22412205b2`
Repo: `https://github.com/caesarxvv/sayad-mohammedia.git`

Read this file first. It says what the app is, what we changed, what is still open, and how to check it.

---

## 1. What we are doing

The user gave an HTML template for the **spot popup** (the panel that opens when you tap a fishing spot) and asked us to:

1. Make the React popup look and work like that template.
2. Use a clearer Arabic font.
3. Keep the teal/mint look with the "our special things" details.
4. Make the layout fit small phones (375×667 and 360×640) so the scrubber and tabs do not eat the fish list.
5. Commit the work and push it to GitHub.

Items 1–4 are done on this branch. Item 5 is blocked — see section 6.

---

## 2. The app

- Morocco sea weather / fishing PWA. Name in `package.json`: `morocco-sea-weather`.
- Stack: Vite + React 18 + TypeScript, MapLibre GL (`MapView.tsx`), Supabase (`src/services/`), service worker `public/sw.js`.
- Languages: English, French, Arabic (RTL). Copy lives in `src/i18n.js` and inside `SpotDetail.tsx` (the `D` object).
- Fish data is generated: `npm run prebuild` runs `scripts/parseDb.cjs` and `scripts/genFishDb.cjs` from `docs/db_part*.json` into `src/data/`.
- `.env` and `.env.local` exist (Supabase keys). Do not commit or print them.

## 3. Commands

```bash
npm install            # only if node_modules is missing (checkpoints drop it)
npm run dev            # port 3000, host 0.0.0.0
npm run build          # tsc --noEmit && vite build   -> must pass
npm test               # node --test tests/*.test.mjs -> 16/16 pass
```

Preview: start `npm run dev` in the background, show port 3000, then open test URL `?spot=oued_mellah`.

---

## 4. What is done

Commit `ebfdbcc` — "Rework the spot popup: template layout, Cairo Arabic font, pinned scrubber" (17 files, +1513 / −461). Only on the local branch.

**Popup (`src/components/SpotDetail.tsx`)**
- Compact hero with a ring, short labels (`أمان` / `Safety` / `Sécurité`), ending in a clickable top-pick row `dx-hero-match`.
- KPI strip back from the template: 4 tiles (tide, wind, water, best time). Tide tile shows only the short state word (`نازل`), no level line, so all tiles are two lines.
- Body is one scrolling sheet `dx-body`. Scrubber + tabs sit in a sticky `dx-dock`, because a fixed top left only 68–96 px for content.
- Scrubber time axis has `dir="ltr"` so hours run 03 → 23 like the tide curve.
- Three tabs: `fish` | `conditions` | `rig`. New `rig` tab has a rig card, a 10-item gear checklist saved in `localStorage` key `sayad-gear-<spotId>` with a count badge, prep limits, local rules and a tip.
- `TabId = 'fish' | 'conditions' | 'rig'`. New strings `rigTitle`, `gearTitle`, `gearDone`, `prepTitle`, `safetyShort` for EN/FR/AR. `GEAR` const and `toggleGear` helper. A language change resets scroll.

**Styles**
- `src/premium.css`: new `.dx-body`, `.dx-dock`, `.dx-kpi*`, `.dx-rig*`, `.dx-gear*`; 3-column `.dx-seg`; compact hero. `@media (max-height:700px)` block is at the **end of the file** so it wins the cascade. Keep it last.
- `src/redesign.css`: full-height mobile sheet (`.app .detail-panel`, `.dx-scroll`).
- `src/styles.css`: desktop `.detail-panel { max-height: calc(100vh - 176px) }`.
- `src/main.tsx` import order matters: `fonts.css` → `styles.css` → `redesign.css` → `premium.css` (premium last).

**Fonts**
- `src/fonts.css`: Manrope 400–800 (Latin) + Cairo 400–700 (Arabic), self-hosted.
- `public/fonts/`: `cairo-arabic-400.woff2`, `cairo-latin-400.woff2`, `manrope-latin-400..800.woff2`.
- `index.html` preloads `/fonts/cairo-arabic-400.woff2`. Old IBM Plex Arabic files were deleted.

**Measured at small sizes (dock and room under it)**

| Viewport | Dock | Room under dock | First-fold content |
|---|---|---|---|
| 375×667 | 206 → 175 px | 334 → 365 px | 99 → 146 px |
| 360×640 | 206 → 175 px | 307 → 338 px | 78 → 119 px |

**Checks run:** `npm run build` passes (the chunk-size warning is normal), `npm test` 16/16 pass.

## 5. Standing design rules

- Arabic text must **never** get letter-spacing. Latin codes, times and units keep theirs.
- Keep the teal/mint palette and the small "our special things" details.
- Do not add pages, auth, extra features or tests unless the user asks.

---

## 6. Blocked: push to GitHub

`git push` fails in this VM:

```
fatal: could not read Username for 'https://github.com': terminal prompts disabled
```

- No SSH key (`~/.ssh` is empty), no `GITHUB_TOKEN`, no `gh` login, no credential helper.
- The GitHub app connection in Freebuff is account-level only. It can write single files where I send the content, but this repo has 141 files and ~4 MB of photos and fonts, so a whole branch cannot be rebuilt that way.

**To finish the push, do one of these:**

1. Save a fine-grained token in Freebuff → Settings → Project settings → Secrets, name `GITHUB_TOKEN`, with Contents: write on `caesarxvv/sayad-mohammedia`. Then run `git push origin ebfdbcc:refs/heads/freebuff/popup-rework`.
2. Or push from a machine that already has your GitHub login.

**Never push to `main`.** Remote `main` (`6623a68`) is a different app: dark theme, AI guide (`src/ai/fishingAgent.js`), `CopilotDrawer`, no `premium.css` / `fonts.css`. Our history `b659e34` is not its ancestor. Pushing our tree there would break that app. Use the new branch `freebuff/popup-rework`.

---

## 7. Next steps

1. Get the token and push `ebfdbcc` to `freebuff/popup-rework` (or any new branch the user names).
2. Optional: open a pull request from that branch.
3. Optional follow-ups the user may ask for:
   - Port the popup onto current `main` (the AI-guide app) so both live together.
   - Check the popup in a real device browser; only the preview browser was used.
   - Extend the gear checklist to more spots or sync it with Supabase.

## 8. Gotchas

- The preview browser sometimes ignores `setViewportSize`; `innerHeight` snaps back to ~693 and screenshots look scaled. Trust the numbers printed right after the resize (`vh`, `body`, `dock`, `room`).
- Switch to Arabic in the preview with:
  `page.evaluate(() => document.querySelectorAll('.lang-seg button')[2].click())`
- Test URL: `?spot=oued_mellah`.
- Untracked leftovers, deliberately not committed: `.claude/`, `skills-lock.json`, `docs/db_part*` and `docs/part*` working files, many `*.png` screenshots, `scratchpad/`, `logo.png`, `public/fonts/manrope-latin.woff2` (unused).
- Commit footer used in this repo:
  `🤖 Generated with Freebuff` + `Co-Authored-By: Freebuff <noreply@freebuff.com>`

---

## 9. Port onto the dark main app (done, pushed)

Branch `port/popup-on-main` is based on `origin/main` (`6623a68`) and holds commit `3fc3adc`
"Port the reworked spot popup onto the dark app".

- Local worktree: `.worktrees/main-port` (branch `port/popup-on-main`). Run commands there.
- Pushed to `origin/port/popup-on-main`. Pull request link:
  `https://github.com/caesarxvv/sayad-mohammedia/pull/new/port/popup-on-main`
- `GITHUB_TOKEN` is now set in the project secrets, so `git push` works.

**What the port does**

- `src/popup.css`: the popup theme from `premium.css`, every rule scoped to `.detail-panel`.
  The sheet stays light with the teal hero; the rest of the app stays dark. Edit this file, not
  `premium.css`, for popup look changes on this branch.
- `src/fonts.css` + `public/fonts/`: Manrope + Cairo, preloaded in `index.html`.
- `src/main.tsx` import order: `fonts.css` → `styles.css` → `redesign.css` → `popup.css`.
- Brought the support modules that `main` referenced but never contained:
  `utils/catchLog.ts`, `utils/depth.ts`, `utils/cellGrid.*`, `utils/debug.ts`, `utils/fishOverrides.ts`,
  `services/community.ts`, `services/auth.ts`, `components/WhyScore.tsx`, `data/moroccoZones.js`,
  `data/speciesRules.js`, plus our `spotScorer.js`, `conditions.ts`, `astro.js`, `types.ts`,
  `openMeteo.ts` and `FlowParticleLayer.ts`.
- Small fixes so `main` builds again: added `fetchElevation` back to `openMeteo.ts`, `aiOpen` prop on
  `MapView`, optional `customNotes` / `onCustomNotes` in `SpotDetail`.

**Checks:** `npm run build` passes, `npm test` does not exist on this branch. Seen in the browser:
desktop and 390×844, EN and AR, fish / sea / rig tabs, correct fonts and colours.

**Known gap:** `origin/main` itself did not typecheck before the port (missing modules, `MapView`
prop errors). This branch repairs that, so it can merge into `main` cleanly.
