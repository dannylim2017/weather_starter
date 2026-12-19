# Themes

The app has 19 themes: the original look (`apple`) plus 18 designed from a list of ideas. Pick one from the **Theme** dropdown in the top right. The choice is saved in `localStorage` (`weather-theme`).

For how to add or change a theme, see the "Themes" section of `AGENTS.md`. For why they are built this way, see `docs/DECISIONS.md`. For known gaps, see `docs/STATUS.md`.

## How themes work

- A theme is a `data-theme` value on `<html>`, set by `useTheme()` in `frontend/src/theme.ts`.
- Themes **do not change components**. Each theme restyles the existing Tailwind classes with CSS attribute selectors, for example `[data-theme='x'] [class*='bg-white/[']` for cards and `[class*='text-white']` for text.
- The page background is the `--app-background` CSS variable. Each theme sets it.
- The map tiles are recoloured with a CSS `filter` on `.leaflet-tile-pane`.
- Files: `apple`, `clear-sky` and `midnight-observatory` are in `frontend/src/index.css`. The other 16 are in `frontend/src/themes/<id>.css`.
- Fonts load from Google Fonts in `frontend/index.html`.

## The themes

"Density" is how tightly the layout is packed. Where a theme changes the base font size, it is noted.

| #   | Theme (`id`)                                  | Idea                                              | Colour                                                   | Type                                                    | Cards                                                                             | Density                 |
| --- | --------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------- |
| –   | Apple (`apple`)                               | The original look, saved as a theme. The default. | Blue-grey gradient, white text                           | System sans, light weights                              | Frosted translucent white, blur                                                   | Comfortable             |
| 1   | Clear Sky (`clear-sky`)                       | Bright, optimistic daytime                        | Sky blue and white, sun-yellow focus ring and glow       | Nunito                                                  | Soft white cards, light shadow, 16px radius                                       | Comfortable             |
| 2   | Midnight Observatory (`midnight-observatory`) | Calm night-sky dark mode                          | Navy and indigo, star-white text, cyan accents           | Space Grotesk                                           | Translucent navy panels, thin indigo borders                                      | Comfortable             |
| 3   | Glassmorphism (`glassmorphism`)               | Frosted layers over a vivid gradient              | Pink, violet and blue gradient, white text               | Poppins, light                                          | Blurred translucent glass, glowing edges, 24px radius                             | Airy                    |
| 4   | Retro Terminal (`retro-terminal`)             | Old-school CRT weather station                    | Black with phosphor green                                | IBM Plex Mono, VT323 headings                           | Square bordered boxes, `>` before section labels, scanlines                       | Dense (14px base)       |
| 5   | Paper Almanac (`paper-almanac`)               | Farmer's almanac on aged stock                    | Cream, ink brown, brick red                              | Lora body, Playfair Display headings, small caps labels | Flat, 3px double-rule border, 4px radius                                          | Comfortable             |
| 6   | Swiss Minimal (`swiss-minimal`)               | Typographic, grid-driven                          | White and black, one red accent                          | Inter Tight, very large temperature                     | No shadows, no radius, hairline rules, red left bar on selected                   | Compact (15px base)     |
| 7   | Neo-Brutalist (`neo-brutalist`)               | Loud, chunky, playful                             | Yellow, pink and blue on off-white                       | Space Mono, Archivo Black headings                      | 3px black borders, hard offset shadows, 4px radius                                | Comfortable             |
| 8   | Pastel Soft (`pastel-soft`)                   | Gentle and friendly                               | Peach, mint and lavender, warm grey text                 | Quicksand, Fredoka headings                             | Pill-shaped, soft inner shadows, 28px radius                                      | Airy                    |
| 9   | Aurora (`aurora`)                             | Northern lights on a dark base                    | Black-green base, teal, violet and magenta glows         | Sora                                                    | Dark cards with gradient borders                                                  | Comfortable             |
| 10  | Storm Front (`storm-front`)                   | Moody, high-contrast                              | Charcoal, lightning yellow, electric blue                | Barlow Condensed, Oswald headings                       | Clipped corners, blue left edge, strong shadows                                   | Dense (14.5px base)     |
| 11  | Solarized Warm (`solarized-warm`)             | Easy on the eyes, developer-friendly              | Solarized cream and slate, orange, blue and teal accents | Inter body, JetBrains Mono for numbers and labels       | Flat, thin tan border, 6px radius, no shadow                                      | Compact (15px base)     |
| 12  | Tropical Sunset (`tropical-sunset`)           | Vacation-brochure warmth                          | Deep teal with gold, coral and magenta gradients         | Poppins, Pacifico city name                             | Blurred teal cards, warm glow, 24px radius                                        | Airy                    |
| 13  | Nordic Frost (`nordic-frost`)                 | Cool, clean Scandinavian winter                   | Ice blue, pale grey, white, muted pine green             | DM Sans, light weights                                  | Faint borders, no shadow, 16px radius                                             | Airy                    |
| 14  | Newspaper Forecast (`newspaper-forecast`)     | Broadsheet weather page                           | Off-white, black ink, one red spot colour                | DM Serif Display headlines, Inter body                  | Rule lines instead of boxes, double rule under the city                           | Dense (14.5px base)     |
| 15  | Cyberpunk Neon (`cyberpunk-neon`)             | Futuristic city at night                          | Near-black with neon magenta, cyan and yellow            | Orbitron, Rajdhani                                      | Neon outlines, notched corners, glow                                              | Dense (14.5px base)     |
| 16  | Cockpit HUD (`cockpit-hud`)                   | Instrument-panel precision                        | Dark grey, aviation green, amber, white                  | Share Tech Mono                                         | Thin bordered panels, tick marks along the top, 2px radius                        | Dense (14px base)       |
| 17  | High Contrast (`high-contrast`)               | Maximum legibility, accessibility                 | Black on white, bold blue and yellow                     | Atkinson Hyperlegible, large                            | 2px black borders, no transparency, 44px minimum control height, thick focus ring | Comfortable, large type |
| 18  | Adaptive Weather (`adaptive`)                 | Palette follows live conditions                   | Changes by sky (see below)                               | Inter                                                   | Cards tinted to match the current sky                                             | Comfortable             |

## Design considerations

These are the decisions and trade-offs worked out while building the themes.

### Shared approach

- **No component changes.** The goal was to keep the existing data, map, add-location flow, refresh behaviour and backend API unchanged. Overriding classes from CSS guarantees the original look (`apple`) is untouched.
- **Cost of that choice.** Themes depend on the components' class names. Changing `text-white*`, `bg-white/*`, `border-white/*`, `bg-black/*` or `uppercase` in a component can silently break every theme. Check all themes after such a change.
- **Alternative if it hurts.** Move component colours into CSS variables and have themes set only variables. That touches every component, so it was deferred.
- **Specificity traps found while building.**
  - A rule for `bg-black/*` (meant for the small delete button) also matched the sidebar and turned it pink in Neo-Brutalist. Such rules are now written as `:not(aside)[class*='bg-black/']`, and sidebar rules as `aside[class]`.
  - The selected sidebar card uses `bg-white/20`, which needs its own rule, or it falls back to grey.
  - A 0.6s colour transition can make a computed-colour check look wrong; wait for it to finish.
  - The Theme dropdown's open list is drawn by the browser from the `<option>` colours and the `color-scheme`. `index.css` gives `option` `Canvas`/`CanvasText`, so a theme only needs the right `color-scheme`; don't give options a fixed text colour.
- **Contrast.** Light themes remap the white text classes to dark ink. Dark themes keep light text and soften the dimmer text classes.
- **Map.** Tiles are recoloured with a CSS filter: dark themes invert them, warm themes add sepia, minimal themes use greyscale. Selected pins and map labels take the theme's accent colour. A large `hue-rotate` on un-inverted tiles turns the sea pink, so check the water after changing a filter.
- **Classes outside the white/black set.** Light themes must also restyle the red error classes (`bg-red-500/*`, `text-red-100*`) and the fullscreen close button (`bg-slate-800/*`), or their remapped ink text ends up on a dark or red-tinted fill.
- **Fonts.** Every theme font loads up front from Google Fonts, about 20 families. Loading them per theme would cut first-load weight. Fonts also need an internet connection.
- **One-off pieces.** Gradient text (Aurora, Tropical Sunset) uses `background-clip: text`. Cut corners (Storm Front, Cyberpunk Neon) use `clip-path`, so shadows are drawn inside the shape.

### Per-theme notes

- **Apple.** Its only variable is `--app-background`; the rest of its look is the components' own classes.
- **Midnight Observatory.** Stars are tiny radial gradients in the background. The selected card gets a cyan glow.
- **Glassmorphism.** Uses `backdrop-filter`, so it needs a browser that supports it. The vivid background is what makes the blur visible.
- **Retro Terminal.** Scanlines are a repeating gradient. The `> ` prefix is added with `::before` on uppercase labels, so it appears wherever those classes are used.
- **Paper Almanac.** The double border and small caps give the almanac feel. Uppercase labels are changed to small caps in brick red.
- **Swiss Minimal.** Squares everything and removes shadows. Sections get a heavy top rule instead of a box.
- **Neo-Brutalist.** The blue sidebar and pink outlined temperature are deliberate. Hover moves the card up and left and grows the shadow.
- **Storm Front.** Uses a blue left edge on cards that turns yellow on hover or selection.
- **Solarized Warm.** Mixes Inter for text with JetBrains Mono for numbers and labels, as in the original idea.
- **Newspaper Forecast.** Panels are transparent with a heavy top rule, and the selected card gets a faint red tint.
- **Cockpit HUD.** The tick marks along the top of each panel are a repeating gradient.

### High Contrast

This is the one theme that changes size and layout, not just colour. It enlarges the body text, sets `min-height: 44px` on buttons and inputs, and uses a thick blue outline with a yellow halo for focus.

- **Narrow screens.** At a narrow pane width (about 535px) the large type looked cramped beside the sidebar. Since 2026-12-19 the sidebar stacks above the weather below 640px (`docs/DECISIONS.md` #15); checked at 375px wide, where it reads well. At 1280px wide it is fine.
- **Not verified.** It has not been run through a contrast checker or a screen reader, so the "WCAG AAA" goal is unconfirmed.

### Adaptive Weather

The only theme whose look depends on data.

- **How it works.** `useAdaptiveSky()` in `frontend/src/adaptiveSky.ts` (called from `ThemeSelector`) sets `data-sky` on `<html>` while the theme is active. It reads the selected location's condition and the Singapore time. It never changes app data, and it removes the attribute when you switch theme. It re-checks every minute.
- **Skies.** `day-fair`, `day-cloud`, `rain`, `storm`, `night`, each with its own gradient, card tint and accent.
  - Thunder in the condition text gives `storm`, then rain or showers give `rain`.
  - Otherwise it is `night` or day: night is 19:00 to 06:59 Singapore time, unless the NEA text says "(Day)" or "(Night)", which wins.
  - Fair, sunny or clear gives `day-fair`. Anything else is `day-cloud`.
- **Text stays white** on every sky, so each card tint is dark enough to keep contrast.
- **Limits.** The sky is only as good as the forecast text. Live data only produced `day-cloud` while testing, so the other four skies were checked by setting `data-sky` by hand. The mapping has no unit test yet.

## Testing status

- Each theme was checked visually in the browser preview, mostly at the top of the page. A few were also checked at the tiles and map.
- **2026-12-09: every theme checked** at 1280×800 for the add-location form (open, with its error), the error banner under the hero, "No matches", the empty state ("No locations yet" / "Select a location") and the fullscreen map. Each was checked by screenshot and by measuring text contrast in the page. The empty state was produced by faking an empty location list in the browser, not by deleting data.
- **Found and fixed in that pass:**
  - **Error text was unreadable in the 9 light themes** (Clear Sky, Paper Almanac, Swiss Minimal, Neo-Brutalist, Pastel Soft, Solarized Warm, Nordic Frost, Newspaper Forecast, High Contrast). The components use `text-red-100` on `bg-red-500/15`, which only works on a dark background, and no theme restyled them. Each of those themes now has rules for `[class*='bg-red-500/']` and `[class*='text-red-100']`; all are at least 4.5:1 now (they were about 1:1).
  - **Fullscreen map close button was invisible in the same 9 themes.** They turn its white icon into dark ink but left its `bg-slate-800/85` background. Each now gives `[class*='bg-slate-800/']` a light background.
  - **Nordic Frost's map had pink water**, from `hue-rotate(160deg)` in its tile filter. The hue rotation is removed; the filter is now `saturate(0.45) brightness(1.04)`.
  - Two bugs in all themes, Apple included, were fixed in the components (see `docs/STATUS.md`): the Latitude and Longitude inputs overflowed the form, and the Theme selector covered the fullscreen map's close button.
- **Left as is:** small labels and "×" buttons below 4.5:1 in several themes are as faint as in Apple's own design. Glassmorphism's form error is about 3.4:1 (readable). The pastel peach pin in Pastel Soft is faint on its pale map.
- The theme work has no automated tests. `npm test` and the frontend type check pass, but they don't cover themes.

## Ideas not built

None are left from the original 18. Add new ideas here.
