// @ts-check
// Astro Starlight documentation site. Pages go in src/content/docs/ (Markdown or MDX).
// Start it with `npm run docs` from the repo root: http://localhost:4321
// The pages, image and sidebar below are Starlight's starter template, to be replaced.
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';

export default defineConfig({
  integrations: [
    // Renders ```mermaid fenced code blocks as diagrams (in the browser). It must come before
    // Starlight, so its plugin sees the blocks before Starlight's code highlighting does.
    // autoTheme (on by default) follows Starlight's light/dark switch via data-theme on <html>.
    mermaid(),
    starlight({
      title: 'Weather Starter Docs',
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/dannylim2017/weather_starter',
        },
      ],
      sidebar: [
        {
          label: 'Guides',
          items: [
            // Each item here is one entry in the navigation menu.
            { label: 'Example Guide', slug: 'guides/example' },
          ],
        },
        {
          label: 'Reference',
          items: [{ autogenerate: { directory: 'reference' } }],
        },
      ],
    }),
  ],
});
