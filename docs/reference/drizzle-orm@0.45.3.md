# drizzle-orm 0.45.3

- Context7 ID: /drizzle-team/drizzle-orm
- Version served by Context7: closest: 0.45.4 (0.45.3 is not indexed)
- Source: Context7 (https://context7.com/drizzle-team/drizzle-orm), from the drizzle-orm repo's `sqlite-core/README.md` and changelogs 0.17.4, 0.29.0, 0.29.5

## sqlite-proxy driver and migrator

_Fetched 2026-12-14. Queries: "sqlite-proxy driver: drizzle() callback signature and migrate() from sqlite-proxy/migrator"; "migrate() from drizzle-orm/sqlite-proxy/migrator: callback receiving queries array and migrationsFolder option"_

This project uses `drizzle-orm/sqlite-proxy` on top of Node's built-in `node:sqlite` (`DatabaseSync`), not `better-sqlite3` (see `backend/src/db.ts`).

**Driver.** `drizzle(callback, batchCallback?)` from `drizzle-orm/sqlite-proxy`. The callback is async and receives `(sql, params, method)`, with `method` one of `'all' | 'run' | 'get' | 'values'`. It returns `{ rows }`: an array of raw row arrays (values in column order, not objects), or a single row array for `get`. All queries through a proxy `db` are async, so `await` them (unlike `better-sqlite3`, whose calls are sync).

```ts
import { drizzle } from 'drizzle-orm/sqlite-proxy';

const db = drizzle(async (sql, params, method) => {
  // run sql with params, return raw values
  return { rows };
});
```

The optional second argument is a batch callback that receives `{ sql, params, method }[]` and must return results in the same order (added in 0.29.5). This project doesn't use it.

**Migrator.** `migrate()` from `drizzle-orm/sqlite-proxy/migrator` takes the `db`, then a callback that receives the migration SQL statements as a `string[]` and runs them, then the config. Options seen in the docs:

- `migrationsFolder`: the folder `drizzle-kit generate` writes to (here `backend/drizzle`).
- `migrationsTable`: the table name for applied migrations (default `__drizzle_migrations`).

```ts
import { migrate } from 'drizzle-orm/sqlite-proxy/migrator';

await migrate(
  db,
  async (queries) => {
    for (const query of queries) sqlite.exec(query);
  },
  { migrationsFolder: './backend/drizzle' }
);
```

Context7's results didn't include the sqlite-proxy migrator itself. The signature above was checked against the installed 0.45.3 types (`node_modules/drizzle-orm/sqlite-proxy/migrator.d.ts`): `migrate(db, callback: (migrationQueries: string[]) => Promise<void>, config: MigrationConfig): Promise<void>`.
