# Decisions

One short entry per non-obvious choice: what, why, and what it costs. Newest at the bottom. Don't record things the code or git history already makes obvious.

## 1. Themes restyle existing classes instead of changing components

- **Decision:** a theme is a CSS file that overrides the existing Tailwind classes with attribute selectors (for example `[data-theme='x'] [class*='bg-white/[']`), not a rewrite of the components or a set of Tailwind theme tokens.
- **Why:** the request was to keep the existing data, map, add-location flow and refresh behaviour unchanged, and to save the current look as a theme. Overriding from CSS means zero component edits, so the original look (`apple`) is guaranteed untouched, and each new theme is one self-contained file.
- **Cost:** it depends on the components' class names. Changing `text-white*`, `bg-white/*`, `border-white/*`, `bg-black/*` or `uppercase` in a component can break every theme without any error.
- **Alternative if it hurts:** move component colours into CSS variables (`--card`, `--text`, ...) and have themes only set variables. This touches every component, so it was deferred.

## 2. `apple` is the original look and the default

- **Decision:** the design that existed before the theme work is saved as the theme `apple`, and it is the default. Its only variable is `--app-background`; the rest of its look is the components' own Tailwind classes.
- **Why:** the user asked for the current design to be saved as a theme named "apple". Leaving the components alone makes it identical to before.

## 3. Page background goes through `--app-background`

- **Decision:** `body` uses `background: var(--app-background)`, and each theme sets that variable.
- **Why:** the background is the one thing every theme changes completely, and a variable keeps `body` rules in one place.

## 4. One CSS file per theme, imported in `main.tsx`

- **Decision:** from Glassmorphism on, each theme is its own file under `frontend/src/themes/`. The first three (Apple, Clear Sky, Midnight Observatory) were appended to `index.css`.
- **Why:** a heredoc append of three long themes failed with a shell quoting error, and separate files are easier to review and delete. All files are imported eagerly, so every theme's CSS ships to every user (small compared with the fonts).
- **Cost:** the first three themes are inconsistent with the rest. Moving them into `themes/` would be a harmless cleanup.

## 5. Theme choice is stored in `localStorage`

- **Decision:** `useTheme()` reads and writes `weather-theme`, and sets `data-theme` on `<html>`. No backend change, no store change.
- **Why:** it keeps the theme purely a frontend concern, so the backend API is untouched. It is per browser, not per user.

## 6. Fonts come from Google Fonts in `index.html`

- **Decision:** one `<link>` loads all fonts the themes use.
- **Why:** simplest option with no build changes.
- **Cost:** about 20 font families load on every first visit, even for themes nobody picked, and it needs internet access. Per-theme font loading would fix this.

## 7. Documentation set: `AGENTS.md` + `docs/STATUS.md` + `docs/DECISIONS.md`

- **Decision:** `AGENTS.md` holds stable rules, `STATUS.md` holds current state and next steps, `DECISIONS.md` holds the reasons. No separate changelog and no `CLAUDE.md`.
- **Why:** the project is worked on from several tools and PCs, and tool memory and chat history do not travel. These files are committed, so they do. Git history already serves as the changelog. Claude Code reads `AGENTS.md` directly when there is no `CLAUDE.md`; if one is ever added, its first line should be `@AGENTS.md`.

## 8. Adaptive Weather sets a `data-sky` attribute from a hook

- **Decision:** `useAdaptiveSky()` (called in `ThemeSelector`) sets `data-sky` on `<html>` only while the `adaptive` theme is active. It maps the selected location's condition text and the Singapore hour to one of five skies; `themes/adaptive.css` swaps CSS variables per sky. The attribute is removed when you switch theme.
- **Why:** it is the only theme whose look depends on data, but the CSS still has to stay presentation-only. A `data-` attribute keeps the data logic in one small file, and it reads from the store without writing to it, so the data, refresh and API behaviour stay as they were.
- **Detail:** night is 19:00–06:59 Singapore time unless the NEA text says "(Day)" or "(Night)", which wins. The hook re-checks every minute so the sky follows the clock.
- **Cost:** the sky is only as good as the forecast text. Anything that is not thunder, rain or fair counts as cloud.

## 9. High Contrast is a different kind of theme

- **Decision:** unlike the decorative themes it enlarges text and sets `min-height: 44px` on buttons and inputs, in addition to colours.
- **Why:** its purpose is accessibility, which is about size and focus as much as colour.
- **Cost:** it changes layout, not just paint, so it is the theme most likely to look cramped on a narrow screen. It has not been audited with a contrast checker.
