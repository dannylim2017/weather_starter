# astro-mermaid 2.2.2

- Context7 ID: /joesaby/astro-mermaid
- Version served by Context7: 2.2.2
- Source: `docs/API.md` and `README.md` (Integration Order) in the astro-mermaid repo

## Setup with Starlight

_Fetched 2026-12-19. Queries: "Starlight setup: astro.config integration order of mermaid() and starlight(), options like theme and autoTheme"_

- `import mermaid from 'astro-mermaid'`; add `mermaid()` to `integrations` **before** `starlight()`, or the blocks reach Starlight's code highlighting first.
- Peer dependencies: `astro >=4`, `mermaid ^10 || ^11 || ^12` (npm's latest mermaid, 13.0.0, is outside the range, so this project pins `^12`), optional `@mermaid-js/layout-elk` (not installed; the build logs "Skipping ELK support").
- Options (all optional): `theme` (`default | dark | forest | neutral | base`, used when `autoTheme` is off), `autoTheme` (default `true`: follows `data-theme` on `<html>`, which Starlight sets), `mermaidConfig` (passed to Mermaid), `iconPacks`.
- Diagrams are rendered in the browser. A page-level script dynamically imports the Mermaid bundle only when the page has a `pre.mermaid`.

```js
integrations: [mermaid(), starlight({ title: 'Weather Starter Docs' })],
```
