# Issue tracker: local Markdown

Specs and issues for this repo live as Markdown files under `.scratch/`, committed with the code. Nothing is posted to GitHub or any other service.

Adapted by hand from the local-markdown template of `setup-matt-pocock-skills` (mattpocock/skills@61703f8), trimmed to what the installed skills use.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/` (kebab-case, e.g. `use-my-location`).
- The spec is `.scratch/<feature-slug>/spec.md`.
- Implementation issues, if any, are one file per ticket: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`.
- Comments and follow-ups are appended at the bottom of the file under a `## Comments` heading.
- Implementation plans are the exception: the `prd-to-plan` skill writes them to `./plans/<feature-slug>.md` at the repo root, as the skill says, and they are committed too. Use the same slug as the feature's `.scratch/` folder and link the spec from the plan, so the two stay paired (e.g. `.scratch/use-my-location/spec.md` and `plans/use-my-location.md`).

## When a skill says "publish to the issue tracker"

Create the file under `.scratch/<feature-slug>/` (create the directory if needed). Do not create GitHub issues for this repo, and never anything in `upstream` (`AISG-AIAP/weather_starter`).

## Triage labels

Not used here (the `triage` skill isn't installed). When a skill says to apply a triage label such as `ready-for-agent`, put a `Status: ready-for-agent` line near the top of the file instead. No other triage step.

## When a skill says "fetch the relevant ticket"

Read the file at the path the user gives.
