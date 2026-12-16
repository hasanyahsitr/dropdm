CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS automations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  media_id TEXT,
  keywords TEXT NOT NULL,
  opening TEXT NOT NULL,
  button TEXT,
  followup TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  CHECK ((button IS NULL) = (followup IS NULL))
);

CREATE TABLE IF NOT EXISTS opt_outs (
  user_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Keep history and duplicate protection even after deleting a rule.
CREATE TABLE IF NOT EXISTS sent_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  automation_id INTEGER NOT NULL,
  automation_name TEXT NOT NULL,
  comment_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  step INTEGER NOT NULL CHECK(step IN (1,2)),
  payload TEXT UNIQUE,
  followup TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','error')),
  error TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(comment_id, step),
  UNIQUE(user_id, automation_id, step)
);
CREATE INDEX IF NOT EXISTS logs_status_time ON sent_logs(status, created_at);

-- Only the most recent 20 POSTs. No raw request bodies or signatures.
CREATE TABLE IF NOT EXISTS webhook_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  http_status INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  signature TEXT NOT NULL,
  result TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS login_limits (
  source TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
