# @astrojs/starlight 0.43.3

- Context7 ID: /withastro/starlight
- Version served by Context7: closest: current docs (0.43.3 is not indexed)
- Source: `docs/src/content/docs/manual-setup.mdx` in the Starlight repo

## Manual setup (with astro 7.5.2)

_Fetched 2026-12-19. Queries: "Manual setup: add Starlight integration to astro.config.mjs, src/content.config.ts with docsLoader and docsSchema, required dependencies"_

Two files, both in the `docs` workspace:

- `astro.config.mjs`: `integrations: [starlight({ title })]`, with `starlight` imported from `@astrojs/starlight`. `title` is the only required option.
- `src/content.config.ts`: a `docs` collection, `defineCollection({ loader: docsLoader(), schema: docsSchema() })`, with `docsLoader` from `@astrojs/starlight/loaders` and `docsSchema` from `@astrojs/starlight/schema`.

Pages are Markdown/MDX in `src/content/docs/`; the file path is the URL (`index.md` is `/`). With no pages the dev server warns and `/` is Starlight's 404, and `astro build` still passes. The official starter content (splash `index.mdx` with a `hero`, `guides/example.md`, `reference/example.md`, `src/assets/houston.webp`) comes from `npm create astro@latest -- --template starlight`; its package also adds `sharp` for image optimisation.

Gotcha in this repo (see `docs/DECISIONS.md` #13): `astro build` imports its server bundle from `docs/dist/.prerender/`, so its `cookie` import resolves from `docs/`; the workspace needs its own `cookie@^2` or it gets Express's root `cookie@0.7.2`.
