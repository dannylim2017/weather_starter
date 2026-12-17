# Domain docs

How the agent skills should read this repo's domain documentation. Adapted by hand from `setup-matt-pocock-skills` (mattpocock/skills@61703f8): this repo has no `GLOSSARY.md` and no `docs/adr/`.

## Before exploring, read these

- **`AGENTS.md`**: commands, conventions and the Boundaries section (what is never allowed and what needs asking first).
- **`docs/DECISIONS.md`**: numbered decision records. They play the role of ADRs. Read the entries that touch the area you're working in.
- **`docs/STATUS.md`**: current state, known gaps and recent changes.

## Vocabulary

There is no glossary. Use the names the code and `README.md` already use, for example _location_ (a saved point, `/api/locations`), _forecast area_ (a data.gov.sg 2-hour-forecast area such as "Bishan"), _weather snapshot_ and _theme_.

## Flag decision conflicts

If your output contradicts an entry in `docs/DECISIONS.md` or a rule in `AGENTS.md`, say so explicitly rather than silently overriding it, e.g. _Contradicts DECISIONS #11 (keep the last good forecast), but worth reopening because…_
