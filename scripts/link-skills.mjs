// Links every skill in .agents/skills/ into .claude/skills/ so Claude Code finds it.
// .claude/ is gitignored (except launch.json), so a fresh clone has no links; run
// `npm run skills:link` once per clone. Safe to re-run: existing links are left alone.
// (`npx skills install` only restores the skills pinned in skills-lock.json; prd-to-plan and
// library-docs are not in it.)
import { existsSync, lstatSync, mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = join(root, '.agents', 'skills');
const target = join(root, '.claude', 'skills');
mkdirSync(target, { recursive: true });

for (const entry of readdirSync(source, { withFileTypes: true })) {
  if (!entry.isDirectory() || !existsSync(join(source, entry.name, 'SKILL.md'))) continue;
  const link = join(target, entry.name);
  let exists = false;
  try {
    lstatSync(link);
    exists = true;
  } catch {
    // not there yet
  }
  if (exists) {
    console.log(`ok      ${entry.name}`);
    continue;
  }
  // Junctions need no admin rights or Developer Mode on Windows.
  symlinkSync(join(source, entry.name), link, process.platform === 'win32' ? 'junction' : 'dir');
  console.log(`linked  ${entry.name}`);
}
