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
  options TEXT NOT NULL DEFAULT '{}',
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

-- 0.7: independent of the rolling list of 20 redacted webhook receipts.
CREATE TABLE IF NOT EXISTS delivery_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt INTEGER NOT NULL,
  recipient TEXT NOT NULL,
  body TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'ready',
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  started INTEGER,
  issue TEXT
);
CREATE INDEX IF NOT EXISTS queue_state ON delivery_queue(state,id);
CREATE INDEX IF NOT EXISTS queue_review_expiry ON delivery_queue(created) WHERE state='review';
CREATE INDEX IF NOT EXISTS queue_contact ON delivery_queue(recipient,id);

CREATE TABLE IF NOT EXISTS contacts (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL DEFAULT '',
  paused INTEGER NOT NULL DEFAULT 0,
  tags TEXT NOT NULL DEFAULT '',
  fields TEXT NOT NULL DEFAULT '',
  email TEXT,
  consent_at INTEGER,
  last_in INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS contacts_time ON contacts(updated);
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  direction TEXT NOT NULL,
  content TEXT NOT NULL,
  mid TEXT UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS conversation ON inbox(user_id,id);
CREATE TABLE IF NOT EXISTS journeys (
  opening INTEGER PRIMARY KEY REFERENCES sent_logs(id),
  account TEXT NOT NULL,
  config TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT 'A',
  stage TEXT NOT NULL DEFAULT 'open',
  branch INTEGER,
  clicked_at INTEGER,
  public_status TEXT,
  gate_status TEXT,
  error TEXT,
  due INTEGER,
  expires INTEGER,
  link_key TEXT UNIQUE,
  destination TEXT,
  visited INTEGER
);
CREATE INDEX IF NOT EXISTS jobs_due ON journeys(due);

CREATE TABLE IF NOT EXISTS login_limits (
  source TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);

-- Reserve at most one AI request per contact per minute, including failures.
CREATE TABLE IF NOT EXISTS ai_limits (user_id TEXT PRIMARY KEY, last_request INTEGER NOT NULL);

-- v0.4: retain both v0.1 unique constraints and the original foreign keys.
-- A repeat uses a namespaced reservation key. Only recipient is sent to Meta.
CREATE VIEW IF NOT EXISTS deliveries AS
SELECT *, substr(user_id,1,instr(user_id||':',':')-1) AS recipient FROM sent_logs;
CREATE INDEX IF NOT EXISTS deliveries_person
ON sent_logs(substr(user_id,1,instr(user_id||':',':')-1),automation_id,step,created_at);
CREATE TABLE IF NOT EXISTS daily_usage (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL,
  reads INTEGER NOT NULL,
  writes INTEGER NOT NULL,
  bytes INTEGER NOT NULL
);

-- UI state and additional messages are independent of the 50-message history.
CREATE TABLE IF NOT EXISTS contact_info (
  user_id TEXT PRIMARY KEY,
  read_id INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS extra_sends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS extra_time ON extra_sends(created_at);
CREATE INDEX IF NOT EXISTS extra_user ON extra_sends(user_id);
CREATE TABLE IF NOT EXISTS inbox_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviewed_errors (
  log_id INTEGER PRIMARY KEY
);
