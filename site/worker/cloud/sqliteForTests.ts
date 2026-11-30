import { Database } from "bun:sqlite";
import type { Sql } from "./store";

/** Durable Object SQL on bun:sqlite, for tests and local tools. */
export function sqliteSql(db = new Database(":memory:")): Sql {
  return {
    exec(query: string, ...bindings: unknown[]) {
      if (bindings.length === 0 && query.trim().replace(/;\s*$/, "").includes(";")) {
        db.exec(query);
        return { toArray: () => [] };
      }
      const rows = db.query(query).all(...(bindings as never[]));
      return { toArray: () => rows };
    },
  };
}
