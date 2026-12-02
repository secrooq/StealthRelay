import { describe, it, expect } from 'vitest';
import { getDb, ensureStealthCalendarTables } from '../src/lib/db';

describe('Stealth Calendar DB Test', () => {
  it('initializes calendar tables and executes query', async () => {
    process.env.LOCAL_DB_PATH = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject';
    const db = getDb();
    expect(db).toBeDefined();
    await ensureStealthCalendarTables(db);
    const result: any = await db.prepare('SELECT count(*) as count FROM stealth_calendar_calendars').all();
    expect(result).toBeDefined();
    expect(result.results).toBeDefined();
  });
});
