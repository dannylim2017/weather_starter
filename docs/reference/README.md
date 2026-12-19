# Library reference cache

Version-specific notes on the libraries this project uses, fetched from
[Context7](https://context7.com) and kept here so agents read them instead of
querying Context7 again. The `library-docs` skill (`.agents/skills/library-docs/`)
maintains this folder: one file per installed package version, one `##`
section per topic. When a package is upgraded, its file is replaced by one for
the new version.

| File                                                             | Package            | Version                          | Topics                           |
| ---------------------------------------------------------------- | ------------------ | -------------------------------- | -------------------------------- |
| [drizzle-orm@0.45.3.md](drizzle-orm@0.45.3.md)                   | drizzle-orm        | 0.45.3 (Context7 served 0.45.4)  | sqlite-proxy driver and migrator |
| [@astrojs\_\_starlight@0.43.3.md](@astrojs__starlight@0.43.3.md) | @astrojs/starlight | 0.43.3 (Context7 served current) | manual setup                     |
| [astro-mermaid@2.2.2.md](astro-mermaid@2.2.2.md)                 | astro-mermaid      | 2.2.2                            | setup with Starlight             |
