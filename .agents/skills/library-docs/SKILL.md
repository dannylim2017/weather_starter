---
name: library-docs
description: "Look up a library's API for the exact version installed in this project, reading the committed cache in docs/reference/ first and calling Context7 only on a cache miss or after an upgrade. Use before writing or changing code that uses a library API you are not sure of for the installed version (Drizzle, Express, Vite, React, Leaflet, Vitest, supertest, pino, Tailwind, ...)."
---

# Library docs (cache first, Context7 on a miss)

Project-specific skill for `weather_starter`. The cache lives in `docs/reference/` and is committed, so every PC and agent shares it. Keep it small: save only what was needed.

## 1. Find the installed version

```powershell
npm ls <package> --depth=0
```

It is a workspace: if the root shows nothing, try `npm ls <package> -w backend` or `-w frontend`. Use the exact version printed (for example `0.45.3`), not the range in `package.json`.

## 2. Read the cache

Look for `docs/reference/<package>@<version>.md` (scoped packages: replace `/` with `__`, for example `@tanstack__query@5.0.0.md`).

- **Hit, and it has a `##` section on your topic:** use it. Stop here; don't call Context7.
- **Hit, but no section on your topic:** go to step 3 and add a section to that file.
- **A file for another version of the package:** the package was upgraded. Go to step 3, write a file for the new version, and delete the old one.
- **No file:** go to step 3.

## 3. Ask Context7

With the Context7 MCP tools (`resolve-library-id`, then `query-docs` with `version` set to the installed version), one topic per query, at most 3 calls per question. Without them, the CLI calls the same service:

```powershell
npx -y ctx7 docs <libraryId> "<question>" --tag <version>
```

Never put secrets, personal data or project code in a query. Context7 may serve the closest indexed version instead of the exact one: record which one it served. If Context7 fails or hits its quota, check the installed package's own types and README in `node_modules/<package>/` instead, and say what you could not check.

## 4. Save a short summary

Write or update `docs/reference/<package>@<version>.md` in this shape:

```markdown
# <package> <version>

- Context7 ID: /org/project
- Version served by Context7: <exact, or "closest: x.y.z (x.y.z is not indexed)">
- Source: <where in the docs it came from>

## <topic>

_Fetched YYYY-MM-DD. Queries: "<query 1>"; "<query 2>"_

<Only what this project needs: the signature, a minimal example in this project's style, and any gotcha. Note how this project uses it differently from the docs' default, if it does.>
```

Then add or update its row in the table in `docs/reference/README.md` (file, package, version, topics).

Check anything you will rely on against the installed types (`node_modules/<package>/**/*.d.ts`) when the served version differs from the installed one.

## Rules

- One file per installed package version, one `##` section per topic.
- Summaries, not copies: a few lines and a short example, written in your own words.
- Commit cache changes with the code change that needed them.
