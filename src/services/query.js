/**
 * Two ways to finish a Supabase call:
 *   unwrap     - writes and must-have reads: throw, so the screen can report it.
 *   unwrapOr   - lists that should still render: log the error, use the fallback.
 */
export function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

export function unwrapOr(fallback, label, { data, error }) {
  if (error) {
    console.error(`Error fetching ${label}:`, error);
    return fallback;
  }
  return data;
}

/** For something this account may not be allowed to read, so that the rest of the screen still opens. */
export async function readOr(fallback, label, reading) {
  try {
    return await reading;
  } catch (error) {
    console.error(`Error reading ${label}:`, error);
    return fallback;
  }
}

/** Supabase answers with this many rows at most, without saying that there are more. */
const PAGE_ROWS = 1000;

/** Every row of a long list, in parts. `makeQuery` returns a new query each time, always in the same order. */
export async function readAll(makeQuery) {
  const rows = [];
  for (;;) {
    const part = unwrap(await makeQuery().range(rows.length, rows.length + PAGE_ROWS - 1));
    rows.push(...part);
    if (part.length < PAGE_ROWS) return rows;
  }
}

/** Ids travel in the address, which must not grow too long. */
const IDS_AT_ONCE = 100;

/** Rows that belong to any of these ids. `makeQuery` gets a part of the ids. */
export async function readByIds(ids, makeQuery) {
  const unique = [...new Set(ids)];
  const parts = Array.from({ length: Math.ceil(unique.length / IDS_AT_ONCE) }, (_, i) => unique.slice(i * IDS_AT_ONCE, (i + 1) * IDS_AT_ONCE));
  return (await Promise.all(parts.map(async (part) => unwrap(await makeQuery(part))))).flat();
}
