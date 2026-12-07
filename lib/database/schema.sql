-- Daily Startup Finder schema. Idempotent: safe to run on every start.
-- NULL means "unknown / not verified". The UI renders NULL as "Unknown".

CREATE TABLE IF NOT EXISTS candidate_profile (
  id          SERIAL PRIMARY KEY,
  data        JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sources (
  id            TEXT PRIMARY KEY,          -- e.g. 'yc', 'remotive', 'funding_rss'
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL,             -- 'directory' | 'job_board' | 'news' | 'search' | 'company'
  base_url      TEXT,
  enabled       BOOLEAN NOT NULL DEFAULT true,
  last_run_at   TIMESTAMPTZ,
  last_status   TEXT,
  notes         TEXT
);

CREATE TABLE IF NOT EXISTS startups (
  id                        SERIAL PRIMARY KEY,
  name                      TEXT NOT NULL,
  normalized_name           TEXT NOT NULL,
  website                   TEXT,
  domain                    TEXT,
  linkedin_url              TEXT,
  careers_url               TEXT,
  description               TEXT,
  location                  TEXT,
  remote_available          BOOLEAN,       -- true only if a job/source explicitly says remote
  industry                  TEXT,
  is_ai                     BOOLEAN,
  ai_category               TEXT,
  classification_confidence TEXT,          -- 'high' | 'medium' | 'low'
  classification_reasons    JSONB NOT NULL DEFAULT '[]',
  founded_year              INT,
  is_new_startup            BOOLEAN,
  funding_status            TEXT,          -- computed on read too; stored for convenience
  last_funding_date         DATE,
  last_funding_amount       TEXT,          -- verbatim from source, e.g. '₹25 Cr'
  funding_round             TEXT,
  investors                 TEXT[],
  funding_source            TEXT,
  funding_source_url        TEXT,
  source                    TEXT NOT NULL, -- first source that found it
  source_url                TEXT,
  sources_seen              TEXT[] NOT NULL DEFAULT '{}',
  field_sources             JSONB NOT NULL DEFAULT '{}', -- field -> source URL
  raw_tags                  TEXT[] NOT NULL DEFAULT '{}',
  first_discovered_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_change_reason        TEXT,
  show_again                BOOLEAN NOT NULL DEFAULT false
);
-- Contact emails found on the startup's own site: [{email, type, source_url, domain_accepts_mail}]
ALTER TABLE startups ADD COLUMN IF NOT EXISTS emails JSONB NOT NULL DEFAULT '[]';
ALTER TABLE startups ADD COLUMN IF NOT EXISTS emails_checked_at TIMESTAMPTZ;
-- Headquarters country (India / United States) with the evidence behind it. `location` stays the HQ text.
ALTER TABLE startups ADD COLUMN IF NOT EXISTS hq_country TEXT;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS hq_confidence TEXT;           -- 'high' | 'medium' | 'low'
ALTER TABLE startups ADD COLUMN IF NOT EXISTS hq_evidence TEXT;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS hq_source_url TEXT;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS other_locations TEXT[] NOT NULL DEFAULT '{}';
-- Founders only from structured public pages (YC): [{name, title, profile_url, source_url}]
ALTER TABLE startups ADD COLUMN IF NOT EXISTS founders JSONB NOT NULL DEFAULT '[]';
-- Company GitHub account as listed on its YC page.
ALTER TABLE startups ADD COLUMN IF NOT EXISTS github_url TEXT;
-- Latest Product Hunt launch (from the official API).
ALTER TABLE startups ADD COLUMN IF NOT EXISTS ph_launched_at DATE;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS ph_votes INT;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS ph_url TEXT;
-- Funding details. last_funding_* above stay the primary round; every report is kept for verification.
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_stage TEXT;           -- pre_seed | seed | series_a | series_b_plus | accelerator | debt | other
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_kind TEXT;            -- confirmed | planned | rumored
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_currency TEXT;        -- INR | USD | EUR | GBP
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_amount_value NUMERIC; -- in funding_currency units
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_amount_usd NUMERIC;   -- only when a free FX rate was available
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_verification_url TEXT;
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_conflicts JSONB NOT NULL DEFAULT '[]';
ALTER TABLE startups ADD COLUMN IF NOT EXISTS funding_reports JSONB NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS startups_hq_country_idx ON startups (hq_country);
CREATE UNIQUE INDEX IF NOT EXISTS startups_domain_uq ON startups (domain) WHERE domain IS NOT NULL;
CREATE INDEX IF NOT EXISTS startups_norm_idx ON startups (normalized_name);
CREATE INDEX IF NOT EXISTS startups_linkedin_idx ON startups (linkedin_url);

CREATE TABLE IF NOT EXISTS jobs (
  id               SERIAL PRIMARY KEY,
  startup_id       INT NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  job_title        TEXT NOT NULL,
  job_url          TEXT NOT NULL UNIQUE,
  apply_url        TEXT,
  location         TEXT,
  remote           TEXT NOT NULL DEFAULT 'unknown', -- 'yes' | 'no' | 'unknown'
  remote_scope     TEXT,                            -- 'India' | 'Worldwide' | 'US' | ... | NULL
  employment_type  TEXT,
  posted_date      TEXT,                            -- as given by source (may be relative)
  min_experience   TEXT,
  salary           TEXT,                            -- only if the source states it
  skills           TEXT[] NOT NULL DEFAULT '{}',
  description      TEXT,
  source           TEXT NOT NULL,
  source_url       TEXT,
  discovered_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active        BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS jobs_startup_idx ON jobs (startup_id);

CREATE TABLE IF NOT EXISTS applications (
  id               SERIAL PRIMARY KEY,
  startup_id       INT NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  job_id           INT REFERENCES jobs(id) ON DELETE SET NULL,
  status           TEXT NOT NULL DEFAULT 'Saved',
  applied_at       DATE,
  application_url  TEXT,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- ---------- multi-user ----------
-- Each visitor is a user (no passwords). Startups and jobs are shared; profile, pins and
-- applications are per user.
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  token       TEXT UNIQUE,                 -- legacy plain token; emptied by the migration below
  profile     JSONB NOT NULL,
  pinned      INT[] NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ALTER COLUMN token DROP NOT NULL;

-- One session per signed-in browser. The cookie holds a random token; only its SHA-256 is stored,
-- so a database leak doesn't hand out working logins. Signing out deletes the row.
CREATE TABLE IF NOT EXISTS sessions (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

-- Private link: its own random token (hash only), separate from any session. Asking for a new
-- link replaces it, so the old link stops working.
ALTER TABLE users ADD COLUMN IF NOT EXISTS link_token_hash TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS link_created_at TIMESTAMPTZ;

-- Migration from plain tokens (idempotent): each old token becomes a hashed session, and keeps
-- working as that user's private link until they ask for a new one. Then the plain token is erased.
INSERT INTO sessions (user_id, token_hash)
  SELECT id, encode(sha256(convert_to(token, 'UTF8')), 'hex') FROM users WHERE token IS NOT NULL
  ON CONFLICT (token_hash) DO NOTHING;
UPDATE users
  SET link_token_hash = COALESCE(link_token_hash, encode(sha256(convert_to(token, 'UTF8')), 'hex')),
      link_created_at = COALESCE(link_created_at, created_at),
      token = NULL
  WHERE token IS NOT NULL;

ALTER TABLE applications ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE CASCADE;
DROP INDEX IF EXISTS applications_startup_job_uq;
CREATE UNIQUE INDEX IF NOT EXISTS applications_user_startup_job_uq
  ON applications (COALESCE(user_id, 0), startup_id, COALESCE(job_id, 0));

-- ---------- open source ----------
-- YC companies tagged Open Source and the GitHub account their YC page lists (null = none listed).
CREATE TABLE IF NOT EXISTS oss_orgs (
  slug          TEXT PRIMARY KEY,            -- YC company slug
  company_name  TEXT NOT NULL,
  github_org    TEXT,
  checked_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  searched_at   TIMESTAMPTZ
);
-- One row per GitHub repo with an open beginner issue, plus the one issue we suggest.
CREATE TABLE IF NOT EXISTS oss_projects (
  repo              TEXT PRIMARY KEY,        -- "owner/name"
  github_org        TEXT NOT NULL,
  company_name      TEXT NOT NULL,
  company_yc_url    TEXT,
  company_website   TEXT,
  one_liner         TEXT,
  yc_batch          TEXT,
  hiring            BOOLEAN NOT NULL DEFAULT false,
  beginner_issues   INT NOT NULL DEFAULT 0,  -- open, unassigned beginner issues found in this repo
  issue_title       TEXT NOT NULL,
  issue_url         TEXT NOT NULL,
  issue_labels      TEXT[] NOT NULL DEFAULT '{}',
  issue_comments    INT NOT NULL DEFAULT 0,
  issue_updated_at  TIMESTAMPTZ,
  fetched_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- 'yc' = a YC open-source company's repo; 'popular' = an active, well-starred GitHub project.
ALTER TABLE oss_projects ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'yc';
ALTER TABLE oss_projects ADD COLUMN IF NOT EXISTS stars INT;
ALTER TABLE oss_projects ADD COLUMN IF NOT EXISTS language TEXT;
ALTER TABLE oss_projects ADD COLUMN IF NOT EXISTS repo_description TEXT;

-- One row per "Find Startups Today" run, so the dashboard can say what is new today.
CREATE TABLE IF NOT EXISTS discovery_runs (
  id           SERIAL PRIMARY KEY,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ,
  status       TEXT NOT NULL DEFAULT 'running',
  log          JSONB NOT NULL DEFAULT '[]',
  stats        JSONB NOT NULL DEFAULT '{}'
);

-- Social hiring posts are separate from company job-board listings. These records are
-- explicitly sourced from public social posts and are never treated as verified jobs.
CREATE TABLE IF NOT EXISTS social_hiring_posts (
  id                  SERIAL PRIMARY KEY,
  source_platform     TEXT NOT NULL CHECK (source_platform IN ('x', 'reddit')),
  original_post_url   TEXT NOT NULL UNIQUE,
  post_content        TEXT NOT NULL,
  job_title           TEXT,
  hiring_entity       TEXT,
  location            TEXT,
  work_mode           TEXT,
  application_url     TEXT,
  contact_info        TEXT,
  original_posted_at  TIMESTAMPTZ,
  discovered_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  dedupe_key          TEXT NOT NULL UNIQUE,
  metadata            JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS social_hiring_posts_platform_posted_idx
  ON social_hiring_posts (source_platform, original_posted_at DESC NULLS LAST, discovered_at DESC);
CREATE INDEX IF NOT EXISTS social_hiring_posts_discovered_idx
  ON social_hiring_posts (discovered_at DESC);

CREATE TABLE IF NOT EXISTS social_ingestion_runs (
  id           SERIAL PRIMARY KEY,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  status       TEXT NOT NULL CHECK (status IN ('done', 'partial', 'failed')),
  results      JSONB NOT NULL DEFAULT '{}',
  errors       JSONB NOT NULL DEFAULT '[]',
  inserted     INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS social_ingestion_runs_started_idx
  ON social_ingestion_runs (started_at DESC);

-- ---------- live hiring posts (X / Reddit / HN), written only by POST /api/social-ingest ----------
-- Upgrades the table above in place (idempotent). Dedupe: one row per (source_platform, external_id);
-- dedupe_key (a hash of the normalized text) also drops the same post cross-posted to several places.
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS external_id TEXT;
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS author TEXT;
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS community TEXT;           -- subreddit, "x", "hn"
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS hiring_score INT NOT NULL DEFAULT 0;
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS remote_scope TEXT;
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS location_tags TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE social_hiring_posts ADD COLUMN IF NOT EXISTS flags TEXT[] NOT NULL DEFAULT '{}';   -- e.g. "unpaid", "equity_only"
ALTER TABLE social_hiring_posts DROP CONSTRAINT IF EXISTS social_hiring_posts_source_platform_check;
ALTER TABLE social_hiring_posts ADD CONSTRAINT social_hiring_posts_source_platform_check
  CHECK (source_platform IN ('x', 'reddit', 'hn'));
CREATE UNIQUE INDEX IF NOT EXISTS social_hiring_posts_source_external_uq
  ON social_hiring_posts (source_platform, external_id);

-- Opt-in alerts. alert_prefs: { enabled, telegram, minScore }. Telegram chat id is set only by the
-- bot webhook after the user opens their one-time link; never exposed by /api/me.
ALTER TABLE users ADD COLUMN IF NOT EXISTS alert_prefs JSONB NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_hash TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_seen_at TIMESTAMPTZ;

-- One row per (user, post, channel): the unique key is what stops duplicate alerts.
CREATE TABLE IF NOT EXISTS social_notifications (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id     INT NOT NULL REFERENCES social_hiring_posts(id) ON DELETE CASCADE,
  channel     TEXT NOT NULL CHECK (channel IN ('telegram')),
  match_score INT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  error       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at     TIMESTAMPTZ,
  UNIQUE (user_id, post_id, channel)
);
CREATE INDEX IF NOT EXISTS social_notifications_pending_idx ON social_notifications (status, created_at) WHERE status = 'pending';
