import { logger } from "./logger";

function getOptionalRequestContext(): any {
  try {
    return (globalThis as any)[Symbol.for("__cloudflare-request-context__")] || null;
  } catch {
    return null;
  }
}

export function getEnv(key: string): string | undefined {
  try {
    const ctx = getOptionalRequestContext?.();
    const env = ctx?.env as any;
    if (env && env[key] !== undefined) {
      return String(env[key]);
    }
  } catch {
    // Pages context not bound or throwing in non-edge runtime
  }

  const globalEnv = (globalThis as any).__cloudflare_env;
  if (globalEnv && globalEnv[key] !== undefined) {
    return String(globalEnv[key]);
  }

  if (typeof process !== "undefined" && process.env && process.env[key] !== undefined) {
    return process.env[key];
  }

  return undefined;
}

const getNativeModule = (moduleName: string) => {
  try {
    if (typeof process !== "undefined" && typeof (process as any).getBuiltinModule === "function") {
      return (process as any).getBuiltinModule(moduleName);
    }
  } catch {}
  try {
    const g = globalThis as any;
    if (typeof g["require"] === "function") return g["require"](moduleName);
  } catch {}
  return null;
};

const getCwd = () => {
  try {
    if (typeof process !== "undefined" && typeof process.cwd === "function") {
      return process.cwd();
    }
    const g = globalThis as any;
    const proc = g["process"];
    return proc ? proc["cwd"]() : "";
  } catch {
    return "";
  }
};

export function getDb() {
  try {
    const ctx = getOptionalRequestContext();
    if (ctx?.env?.DB) {
      return ctx.env.DB;
    }
  } catch {
    // Pages context not bound or throwing in non-edge runtime
  }

  const globalEnv = (globalThis as any).__cloudflare_env;
  if (globalEnv?.DB) {
    return globalEnv.DB;
  }

  // Fallback to local D1 SQLite file directly in Node dev / test!
  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    try {
      const fs = getNativeModule("node:fs") || getNativeModule("fs");
      const path = getNativeModule("node:path") || getNativeModule("path");
      const sqliteModule = getNativeModule("node:sqlite");
      const DatabaseSync = sqliteModule?.DatabaseSync;

      if (fs && path && DatabaseSync) {
        const cwd = getCwd();
        const d1Dir = path.join(cwd, ".wrangler", "state", "v3", "d1", "miniflare-D1DatabaseObject");
        if (fs.existsSync(d1Dir)) {
          const files = fs.readdirSync(d1Dir);
          const candidateFiles = files.filter((f: string) => f.endsWith(".sqlite") && !f.startsWith("metadata"));
          let chosenFile: string | null = null;
          for (const cand of candidateFiles) {
            try {
              const testDb = new DatabaseSync(path.join(d1Dir, cand));
              const testRow = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='vault_files'").get();
              if (testRow) {
                chosenFile = cand;
                break;
              }
            } catch {}
          }
          if (!chosenFile && candidateFiles.length > 0) {
            chosenFile = candidateFiles[0];
          }
          if (chosenFile) {
            const dbPath = path.join(d1Dir, chosenFile);
            const sqlDb = new DatabaseSync(dbPath);
            try {
              sqlDb.exec(`
                CREATE TABLE IF NOT EXISTS stealth_pass_items (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  category TEXT NOT NULL CHECK(category IN ('login', 'card', 'identity', 'totp', 'secret')),
                  folder_id TEXT,
                  title TEXT NOT NULL,
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  key_version INTEGER DEFAULT 1,
                  favorite INTEGER DEFAULT 0,
                  is_trashed INTEGER DEFAULT 0,
                  trashed_at DATETIME,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_folders (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  icon TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_audit (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  item_id TEXT,
                  action TEXT NOT NULL,
                  details TEXT,
                  ip_address TEXT,
                  user_agent TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_devices (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT,
                  device_name TEXT,
                  browser TEXT,
                  os TEXT,
                  ip_address TEXT,
                  last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
                  is_current INTEGER DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_emergency (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  contact_email TEXT NOT NULL,
                  delay_days INTEGER DEFAULT 7,
                  status TEXT DEFAULT 'pending',
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_categories (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  icon TEXT DEFAULT 'tag',
                  color TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_pass_tags (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  color TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_pass_user_ws ON stealth_pass_items(user_id, workspace_id, category, is_trashed);
                CREATE INDEX IF NOT EXISTS idx_pass_folders_user_ws ON stealth_pass_folders(user_id, workspace_id);
                CREATE INDEX IF NOT EXISTS idx_pass_audit_user_ws ON stealth_pass_audit(user_id, workspace_id);
                CREATE INDEX IF NOT EXISTS idx_pass_cats_user_ws ON stealth_pass_categories(user_id, workspace_id);
                CREATE INDEX IF NOT EXISTS idx_pass_tags_user_ws ON stealth_pass_tags(user_id, workspace_id);

                CREATE TABLE IF NOT EXISTS stealth_notes_items (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  notebook_id TEXT,
                  title TEXT NOT NULL,
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  key_version INTEGER DEFAULT 1,
                  is_favorite INTEGER DEFAULT 0,
                  is_trashed INTEGER DEFAULT 0,
                  trashed_at DATETIME,
                  is_archived INTEGER DEFAULT 0,
                  is_pinned INTEGER DEFAULT 0,
                  color TEXT DEFAULT '#FFFFFF',
                  has_password INTEGER DEFAULT 0,
                  reminder_at DATETIME,
                  version INTEGER DEFAULT 1,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_notes_notebooks (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  icon TEXT DEFAULT 'book',
                  color TEXT DEFAULT '#111111',
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_notes_versions (
                  id TEXT PRIMARY KEY,
                  note_id TEXT NOT NULL,
                  version INTEGER NOT NULL,
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_notes_tags (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  color TEXT DEFAULT '#111111',
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_notes_item_tags (
                  note_id TEXT NOT NULL,
                  tag_id TEXT NOT NULL,
                  PRIMARY KEY(note_id, tag_id)
                );
                CREATE TABLE IF NOT EXISTS stealth_notes_audit (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  note_id TEXT,
                  action TEXT NOT NULL,
                  details TEXT,
                  ip_address TEXT,
                  user_agent TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_notes_user_ws ON stealth_notes_items(user_id, workspace_id, is_trashed, notebook_id);
                CREATE INDEX IF NOT EXISTS idx_notes_notebooks_user_ws ON stealth_notes_notebooks(user_id, workspace_id);
                CREATE INDEX IF NOT EXISTS idx_notes_versions_note ON stealth_notes_versions(note_id, version);
                CREATE INDEX IF NOT EXISTS idx_notes_tags_user ON stealth_notes_tags(user_id, workspace_id);
                CREATE INDEX IF NOT EXISTS idx_notes_audit_user ON stealth_notes_audit(user_id, workspace_id);

                CREATE TABLE IF NOT EXISTS stealth_calendar_calendars (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  name TEXT NOT NULL,
                  color TEXT DEFAULT '#111111',
                  encrypted_key TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  key_version INTEGER DEFAULT 1,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_calendar_events (
                  id TEXT PRIMARY KEY,
                  calendar_id TEXT NOT NULL,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  start_at DATETIME NOT NULL,
                  end_at DATETIME NOT NULL,
                  is_all_day INTEGER DEFAULT 0,
                  recurrence TEXT DEFAULT 'none',
                  encrypted_key TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  is_trashed INTEGER DEFAULT 0,
                  is_archived INTEGER DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS stealth_calendar_booking_pages (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  slug TEXT UNIQUE NOT NULL,
                  title TEXT NOT NULL,
                  duration INTEGER DEFAULT 30,
                  encrypted_config TEXT DEFAULT '',
                  iv TEXT DEFAULT '',
                  is_active INTEGER DEFAULT 1,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_calendar_booking_slots (
                  id TEXT PRIMARY KEY,
                  booking_page_id TEXT NOT NULL,
                  date TEXT NOT NULL,
                  busy_hash TEXT NOT NULL,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS stealth_calendar_attendees (
                  event_id TEXT NOT NULL,
                  email TEXT NOT NULL,
                  encrypted_key TEXT NOT NULL,
                  status TEXT DEFAULT 'pending',
                  PRIMARY KEY (event_id, email)
                );
                CREATE INDEX IF NOT EXISTS idx_cal_user ON stealth_calendar_events(user_id, workspace_id, calendar_id, start_at);
                CREATE INDEX IF NOT EXISTS idx_cal_events_time ON stealth_calendar_events(user_id, start_at, end_at, is_trashed);
                CREATE INDEX IF NOT EXISTS idx_cal_booking_slug ON stealth_calendar_booking_pages(slug, is_active);
                CREATE INDEX IF NOT EXISTS idx_cal_booking_slots ON stealth_calendar_booking_slots(booking_page_id, date);
                CREATE INDEX IF NOT EXISTS idx_cal_calendars_user ON stealth_calendar_calendars(user_id, workspace_id);

                CREATE TABLE IF NOT EXISTS stealth_contacts (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  blind_tokens TEXT NOT NULL,
                  organization TEXT DEFAULT 'Personal',
                  category TEXT DEFAULT 'General',
                  has_birthday INTEGER DEFAULT 0,
                  birthday_month INTEGER DEFAULT 0,
                  birthday_day INTEGER DEFAULT 0,
                  is_archived INTEGER DEFAULT 0,
                  is_trashed INTEGER DEFAULT 0,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_contacts_user ON stealth_contacts(user_id, workspace_id, is_trashed, is_archived);
                CREATE INDEX IF NOT EXISTS idx_contacts_org ON stealth_contacts(user_id, organization);
                CREATE INDEX IF NOT EXISTS idx_contacts_bday ON stealth_contacts(user_id, has_birthday, birthday_month, birthday_day);

                CREATE TABLE IF NOT EXISTS stealth_bookings_items (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  workspace_id TEXT NOT NULL,
                  item_type TEXT NOT NULL, /* 'event_type' | 'appointment' | 'schedule' | 'staff' */
                  encrypted_data TEXT NOT NULL,
                  iv TEXT NOT NULL,
                  blind_tokens TEXT NOT NULL,
                  status TEXT DEFAULT 'active',
                  start_time DATETIME,
                  end_time DATETIME,
                  is_archived INTEGER DEFAULT 0,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_bookings_user_type ON stealth_bookings_items(user_id, workspace_id, item_type);
                CREATE INDEX IF NOT EXISTS idx_bookings_time ON stealth_bookings_items(user_id, start_time, end_time);
                CREATE TABLE IF NOT EXISTS vault_storage_ledger (
                  id TEXT PRIMARY KEY,
                  user_id TEXT NOT NULL,
                  product TEXT NOT NULL,
                  storage_key TEXT NOT NULL,
                  storage_backend TEXT DEFAULT 'r2',
                  size_bytes INTEGER NOT NULL DEFAULT 0,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_vault_ledger_user_prod ON vault_storage_ledger(user_id, product);
                CREATE INDEX IF NOT EXISTS idx_vault_ledger_key ON vault_storage_ledger(storage_key);
              `);
              try { sqlDb.exec(`ALTER TABLE stealth_calendar_events ADD COLUMN is_archived INTEGER DEFAULT 0;`); } catch {}
              try { sqlDb.exec(`ALTER TABLE vault_files ADD COLUMN storage_backend TEXT DEFAULT 'r2';`); } catch {}
              try { sqlDb.exec(`ALTER TABLE vault_file_chunks ADD COLUMN storage_backend TEXT DEFAULT 'r2';`); } catch {}
              try { sqlDb.exec(`ALTER TABLE stealth_secrets ADD COLUMN user_id TEXT;`); } catch {}
              try { sqlDb.exec(`ALTER TABLE stealth_secrets ADD COLUMN size_bytes INTEGER DEFAULT 0;`); } catch {}
            } catch (migErr) {
              logger.error("[STEALTH_PASS_MIGRATION_ERROR]", migErr);
            }
            return {
              exec(sql: string) {
                try {
                  sqlDb.exec(sql);
                } catch {}
              },
              prepare(query: string) {
                const stmt = sqlDb.prepare(query);
                let boundParams: any[] = [];
                return {
                  bind(...params: any[]) {
                    boundParams = params.map(p => {
                      if (p === undefined) return null;
                      return p;
                    });
                    return this;
                  },
                  async first() {
                    const result = stmt.get(...boundParams);
                    return result || null;
                  },
                  async all() {
                    const results = stmt.all(...boundParams);
                    return { results };
                  },
                  async run() {
                    stmt.run(...boundParams);
                    return { success: true };
                  }
                };
              },
              async batch(statements: any[]) {
                const results: any[] = [];
                for (const s of statements) {
                  results.push(await s.run());
                }
                return results;
              }
            } as any;
          }
        }
      }
    } catch (err) {
      logger.error("[LOCAL_DB_FALLBACK_ERROR]", err);
    }
  }

  throw new Error("Security database offline. Please retry in clean runtime.");
}

export function getRequestContext() {
  try {
    const ctx = getOptionalRequestContext();
    if (ctx?.env?.DB) {
      return ctx;
    }
  } catch {
    // Fallback to mock dev context
  }

  // Return mock context for local development!
  return {
    env: {
      DB: getDb(),
      STEALTH_STORAGE: {
        // Async filesystem-backed R2 storage in local development (non-blocking for parallel 300MB+ chunks)
        async put(key: string, value: any) {
          try {
            const fsMod = getNativeModule("node:fs") || getNativeModule("fs");
            const fsp = fsMod?.promises || getNativeModule("node:fs/promises");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fsp && path) {
              const cwd = getCwd();
              const r2Dir = path.join(cwd, ".wrangler", "state", "v3", "r2", "stealth-vault-storage");
              await fsp.mkdir(r2Dir, { recursive: true });
              const filePath = path.join(r2Dir, encodeURIComponent(key));
              if (value instanceof ArrayBuffer) {
                await fsp.writeFile(filePath, Buffer.from(value));
              } else if (value instanceof Uint8Array || Buffer.isBuffer(value)) {
                await fsp.writeFile(filePath, Buffer.from(value.buffer, value.byteOffset, value.byteLength));
              } else if (typeof value === "string") {
                await fsp.writeFile(filePath, value);
              } else if (value?.arrayBuffer) {
                const buf = await value.arrayBuffer();
                await fsp.writeFile(filePath, Buffer.from(buf));
              } else {
                await fsp.writeFile(filePath, value);
              }
            }
          } catch (err) {
            logger.error("[MOCK_R2_PUT_ERROR]", err);
          }
          return {};
        },
        async get(key: string) {
          try {
            const fsMod = getNativeModule("node:fs") || getNativeModule("fs");
            const fsp = fsMod?.promises || getNativeModule("node:fs/promises");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fsp && path) {
              const cwd = getCwd();
              const r2Dir = path.join(cwd, ".wrangler", "state", "v3", "r2", "stealth-vault-storage");
              const filePath = path.join(r2Dir, encodeURIComponent(key));
              const data = await fsp.readFile(filePath);
              const arrayBuffer = () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
              return {
                arrayBuffer: async () => arrayBuffer(),
                text: async () => data.toString("utf8"),
                body: new ReadableStream({
                  start(controller) {
                    controller.enqueue(new Uint8Array(data));
                    controller.close();
                  }
                })
              };
            }
          } catch (err: any) {
            if (err?.code !== 'ENOENT') {
              logger.error("[MOCK_R2_GET_ERROR]", err);
            }
          }
          return null;
        },
        async delete(key: string) {
          try {
            const fsMod = getNativeModule("node:fs") || getNativeModule("fs");
            const fsp = fsMod?.promises || getNativeModule("node:fs/promises");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fsp && path) {
              const cwd = getCwd();
              const r2Dir = path.join(cwd, ".wrangler", "state", "v3", "r2", "stealth-vault-storage");
              const filePath = path.join(r2Dir, encodeURIComponent(key));
              await fsp.unlink(filePath).catch(() => {});
            }
          } catch (err) {
            logger.error("[MOCK_R2_DELETE_ERROR]", err);
          }
          return {};
        }
      } as any,
      STEALTH_KV: {
        async get(key: string) {
          try {
            const fs = getNativeModule("node:fs") || getNativeModule("fs");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fs && path) {
              const cwd = getCwd();
              const kvDir = path.join(cwd, ".wrangler", "state", "v3", "kv", "stealth-secret-kv");
              const filePath = path.join(kvDir, encodeURIComponent(key));
              if (fs.existsSync(filePath)) {
                const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
                if (data.expiresAt && Date.now() > data.expiresAt) {
                  fs.unlinkSync(filePath);
                  return null;
                }
                return data.value;
              }
            }
          } catch (err) {
            logger.error("[MOCK_KV_GET_ERROR]", err);
          }
          return null;
        },
        async put(key: string, value: string, options?: { expirationTtl?: number; expiration?: number }) {
          try {
            const fs = getNativeModule("node:fs") || getNativeModule("fs");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fs && path) {
              const cwd = getCwd();
              const kvDir = path.join(cwd, ".wrangler", "state", "v3", "kv", "stealth-secret-kv");
              if (!fs.existsSync(kvDir)) {
                fs.mkdirSync(kvDir, { recursive: true });
              }
              const filePath = path.join(kvDir, encodeURIComponent(key));
              let expiresAt: number | undefined = undefined;
              if (options?.expirationTtl) {
                expiresAt = Date.now() + options.expirationTtl * 1000;
              } else if (options?.expiration) {
                expiresAt = options.expiration * 1000;
              }
              fs.writeFileSync(filePath, JSON.stringify({ value, expiresAt }), "utf8");
            }
          } catch (err) {
            logger.error("[MOCK_KV_PUT_ERROR]", err);
          }
        },
        async delete(key: string) {
          try {
            const fs = getNativeModule("node:fs") || getNativeModule("fs");
            const path = getNativeModule("node:path") || getNativeModule("path");
            if (fs && path) {
              const cwd = getCwd();
              const kvDir = path.join(cwd, ".wrangler", "state", "v3", "kv", "stealth-secret-kv");
              const filePath = path.join(kvDir, encodeURIComponent(key));
              if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
              }
            }
          } catch (err) {
            logger.error("[MOCK_KV_DELETE_ERROR]", err);
          }
        }
      } as any,
      AI: {
        async run(model: string, input: any) {
          // Cloudflare Workers AI mock for development / fallback
          // Returns embeddings or semantic similarity rankings
          if (model.includes('bge-') || model.includes('embedding')) {
            const texts: string[] = Array.isArray(input.text) ? input.text : [input.text || ''];
            // Generate deterministic 768-dim pseudo embedding for local dev
            const data = texts.map((t: string) => {
              const hash = Array.from(t).reduce((acc, char) => acc + char.charCodeAt(0), 0);
              return Array.from({ length: 768 }, (_, idx) => Math.sin(hash + idx));
            });
            return { shape: [texts.length, 768], data };
          }
          return { response: 'AI Search active' };
        }
      } as any
    },
    ctx: {
      waitUntil(promise: Promise<any>) {
        promise.catch(err => logger.error("[MOCK_WAIT_UNTIL_ERROR]", err));
      }
    }
  } as any;
}

export async function ensureStealthPassTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_pass_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        category TEXT NOT NULL CHECK(category IN ('login', 'card', 'identity', 'totp', 'secret')),
        folder_id TEXT,
        title TEXT NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        key_version INTEGER DEFAULT 1,
        favorite INTEGER DEFAULT 0,
        is_trashed INTEGER DEFAULT 0,
        trashed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_folders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_audit (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        item_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_devices (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT,
        device_name TEXT,
        browser TEXT,
        os TEXT,
        ip_address TEXT,
        last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_current INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_emergency (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        contact_email TEXT NOT NULL,
        delay_days INTEGER DEFAULT 7,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_categories (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT DEFAULT 'tag',
        color TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_pass_tags (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_pass_user_ws ON stealth_pass_items(user_id, workspace_id, category, is_trashed);
      CREATE INDEX IF NOT EXISTS idx_pass_folders_user_ws ON stealth_pass_folders(user_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_pass_audit_user_ws ON stealth_pass_audit(user_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_pass_cats_user_ws ON stealth_pass_categories(user_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_pass_tags_user_ws ON stealth_pass_tags(user_id, workspace_id);
    `);
  } catch (err) {
    // Already exists or edge D1 batch fallback
  }
}

export async function ensureStealthNotesTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_notes_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        notebook_id TEXT,
        title TEXT NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        key_version INTEGER DEFAULT 1,
        is_favorite INTEGER DEFAULT 0,
        is_trashed INTEGER DEFAULT 0,
        trashed_at DATETIME,
        is_archived INTEGER DEFAULT 0,
        is_pinned INTEGER DEFAULT 0,
        color TEXT DEFAULT '#FFFFFF',
        has_password INTEGER DEFAULT 0,
        reminder_at DATETIME,
        version INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_notes_notebooks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT DEFAULT 'book',
        color TEXT DEFAULT '#111111',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_notes_versions (
        id TEXT PRIMARY KEY,
        note_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_notes_tags (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT DEFAULT '#111111',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_notes_item_tags (
        note_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY(note_id, tag_id)
      );
      CREATE TABLE IF NOT EXISTS stealth_notes_audit (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        note_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_notes_user_ws ON stealth_notes_items(user_id, workspace_id, is_trashed, notebook_id);
      CREATE INDEX IF NOT EXISTS idx_notes_archived ON stealth_notes_items(user_id, workspace_id, is_archived);
      CREATE INDEX IF NOT EXISTS idx_notes_pinned ON stealth_notes_items(user_id, workspace_id, is_pinned);
      CREATE INDEX IF NOT EXISTS idx_notes_notebooks_user_ws ON stealth_notes_notebooks(user_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_notes_versions_note ON stealth_notes_versions(note_id, version);
      CREATE INDEX IF NOT EXISTS idx_notes_tags_user ON stealth_notes_tags(user_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_notes_audit_user ON stealth_notes_audit(user_id, workspace_id);
    `);

    // Safely apply column migrations if existing database table already exists
    try { await db.prepare("ALTER TABLE stealth_notes_items ADD COLUMN is_archived INTEGER DEFAULT 0").run(); } catch {}
    try { await db.prepare("ALTER TABLE stealth_notes_items ADD COLUMN is_pinned INTEGER DEFAULT 0").run(); } catch {}
    try { await db.prepare("ALTER TABLE stealth_notes_items ADD COLUMN color TEXT DEFAULT '#FFFFFF'").run(); } catch {}
    try { await db.prepare("ALTER TABLE stealth_notes_items ADD COLUMN has_password INTEGER DEFAULT 0").run(); } catch {}
    try { await db.prepare("ALTER TABLE stealth_notes_items ADD COLUMN reminder_at DATETIME").run(); } catch {}
  } catch (err) {
    // Already exists or edge D1 batch fallback
  }
}

export async function ensureStealthCalendarTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_calendar_calendars (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT DEFAULT '#111111',
        encrypted_key TEXT NOT NULL,
        iv TEXT NOT NULL,
        key_version INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_calendar_events (
        id TEXT PRIMARY KEY,
        calendar_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        start_at DATETIME NOT NULL,
        end_at DATETIME NOT NULL,
        is_all_day INTEGER DEFAULT 0,
        recurrence TEXT DEFAULT 'none',
        encrypted_key TEXT,
        key_version INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_trashed INTEGER DEFAULT 0,
        is_archived INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS stealth_calendar_booking_pages (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        duration INTEGER DEFAULT 30,
        encrypted_config TEXT NOT NULL,
        iv TEXT NOT NULL,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_calendar_booking_slots (
        id TEXT PRIMARY KEY,
        booking_page_id TEXT NOT NULL,
        date TEXT NOT NULL,
        busy_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_calendar_attendees (
        event_id TEXT NOT NULL,
        email TEXT NOT NULL,
        encrypted_key TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        PRIMARY KEY (event_id, email)
      );
      CREATE INDEX IF NOT EXISTS idx_cal_user ON stealth_calendar_events(user_id, workspace_id, calendar_id, start_at);
      CREATE INDEX IF NOT EXISTS idx_cal_events_time ON stealth_calendar_events(user_id, start_at, end_at, is_trashed);
      CREATE INDEX IF NOT EXISTS idx_cal_booking_slug ON stealth_calendar_booking_pages(slug, is_active);
      CREATE INDEX IF NOT EXISTS idx_cal_booking_slots ON stealth_calendar_booking_slots(booking_page_id, date);
      CREATE INDEX IF NOT EXISTS idx_cal_calendars_user ON stealth_calendar_calendars(user_id, workspace_id);
    `);
    try { await db.exec?.(`ALTER TABLE stealth_calendar_events ADD COLUMN is_archived INTEGER DEFAULT 0;`); } catch {}
  } catch (err) {
    // Already exists or edge D1 batch fallback
  }
}

export async function ensureStealthContactsTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_contacts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        blind_tokens TEXT NOT NULL,
        organization TEXT DEFAULT 'Personal',
        category TEXT DEFAULT 'General',
        has_birthday INTEGER DEFAULT 0,
        birthday_month INTEGER DEFAULT 0,
        birthday_day INTEGER DEFAULT 0,
        is_archived INTEGER DEFAULT 0,
        is_trashed INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_contacts_user ON stealth_contacts(user_id, workspace_id, is_trashed, is_archived);
      CREATE INDEX IF NOT EXISTS idx_contacts_org ON stealth_contacts(user_id, organization);
      CREATE INDEX IF NOT EXISTS idx_contacts_bday ON stealth_contacts(user_id, has_birthday, birthday_month, birthday_day);
    `);
  } catch (err) {
    // Fallback for edge / already exists
  }
}

export async function ensureStealthBookingsTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_bookings_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        encrypted_data TEXT NOT NULL,
        iv TEXT NOT NULL,
        blind_tokens TEXT NOT NULL,
        status TEXT DEFAULT 'active',
        start_time DATETIME,
        end_time DATETIME,
        is_archived INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_bookings_user_type ON stealth_bookings_items(user_id, workspace_id, item_type);
      CREATE INDEX IF NOT EXISTS idx_bookings_time ON stealth_bookings_items(user_id, start_time, end_time);
    `);
  } catch (err) {
    // Fallback for edge / already exists
  }
}

export async function ensureStealthMeetingTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_meetings (
        id TEXT PRIMARY KEY,
        room_slug TEXT UNIQUE NOT NULL,
        host_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        encrypted_config TEXT NOT NULL,
        iv TEXT NOT NULL,
        ml_kem_pubkey TEXT NOT NULL,
        is_locked INTEGER DEFAULT 0,
        mls_epoch INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_meeting_recordings (
        id TEXT PRIMARY KEY,
        meeting_id TEXT NOT NULL,
        r2_key TEXT NOT NULL,
        iv TEXT NOT NULL,
        duration INTEGER DEFAULT 0,
        size_bytes INTEGER DEFAULT 0,
        encrypted_metadata TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS stealth_meeting_transcripts (
        id TEXT PRIMARY KEY,
        meeting_id TEXT NOT NULL,
        encrypted_notes TEXT NOT NULL,
        iv TEXT NOT NULL,
        ai_summary_enc TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_meetings_slug ON stealth_meetings(room_slug);
      CREATE INDEX IF NOT EXISTS idx_meetings_host ON stealth_meetings(host_id, workspace_id);
      CREATE INDEX IF NOT EXISTS idx_meeting_recs ON stealth_meeting_recordings(meeting_id);
    `);
  } catch (err) {
    // Fallback for edge / already exists
  }
}

export async function ensureStealthCrmTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS crm_companies (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        encrypted_name TEXT NOT NULL,
        currency TEXT NOT NULL DEFAULT 'EUR',
        encrypted_custom_currencies_json TEXT,
        hmac TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS crm_pipelines (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        encrypted_stages_json TEXT NOT NULL,
        hmac TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS crm_deals (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        owner_name TEXT,
        encrypted_name TEXT NOT NULL,
        encrypted_company_name TEXT NOT NULL,
        encrypted_amount TEXT NOT NULL,
        stage TEXT NOT NULL,
        company_hmac TEXT NOT NULL,
        contact_id TEXT,
        currency TEXT DEFAULT 'USD',
        start_date TEXT,
        closing_date TEXT,
        encrypted_description TEXT,
        encrypted_product TEXT,
        category TEXT,
        tags TEXT,
        hmac TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS crm_contacts_link (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        verified_badge TEXT DEFAULT 'ML-DSA-65',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS crm_audit (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        deal_id TEXT,
        encrypted_event TEXT NOT NULL,
        event_type_hmac TEXT NOT NULL,
        hmac TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_crm_companies_owner ON crm_companies(owner_id);
      CREATE INDEX IF NOT EXISTS idx_crm_pipelines_company ON crm_pipelines(company_id);
      CREATE INDEX IF NOT EXISTS idx_crm_deals_company ON crm_deals(company_id, stage);
      CREATE INDEX IF NOT EXISTS idx_crm_deals_owner ON crm_deals(owner_id);
      CREATE INDEX IF NOT EXISTS idx_crm_deals_hmac ON crm_deals(hmac);
      CREATE INDEX IF NOT EXISTS idx_crm_contacts_link ON crm_contacts_link(company_id, contact_id);
      CREATE INDEX IF NOT EXISTS idx_crm_audit_company ON crm_audit(company_id, timestamp);
    `);
    try { await db.prepare("ALTER TABLE crm_deals ADD COLUMN currency TEXT DEFAULT 'USD'").run(); } catch {}
    try { await db.prepare("ALTER TABLE crm_deals ADD COLUMN start_date TEXT").run(); } catch {}
    try { await db.prepare("ALTER TABLE crm_deals ADD COLUMN owner_name TEXT").run(); } catch {}
  } catch (err) {
    // Fallback for edge / already exists
  }
}

export async function ensureStealthSignTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS stealth_sign_envelopes (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        envelope_json TEXT NOT NULL,
        is_trashed INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_sign_envelopes_owner ON stealth_sign_envelopes(owner_id, updated_at);
    `);
  } catch (err) {
    // Fallback for edge / already exists
  }
}



