import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { defaultQuestionnaireTemplate } from './defaultQuestionnaire.js';

const resolvedDatabasePath = path.isAbsolute(config.databasePath)
  ? config.databasePath
  : path.join(config.rootDir, config.databasePath);

fs.mkdirSync(path.dirname(resolvedDatabasePath), { recursive: true });

export const db = new DatabaseSync(resolvedDatabasePath);

export const nowIso = () => new Date().toISOString();
export const json = (value) => JSON.stringify(value);
export const randomId = (prefix) => `${prefix}_${crypto.randomUUID()}`;

export function initializeDatabase() {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'cpa', 'admin')),
      avatar_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_credentials (
      user_id TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS oauth_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      provider_account_id TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (provider, provider_account_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS questionnaire_templates (
      id TEXT PRIMARY KEY,
      tax_year INTEGER NOT NULL,
      version INTEGER NOT NULL,
      title TEXT NOT NULL,
      schema_json TEXT NOT NULL CHECK (json_valid(schema_json)),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (tax_year, version)
    );

    CREATE TABLE IF NOT EXISTS questionnaire_submissions (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      tax_year INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'in_review', 'changes_requested', 'accepted')),
      answers_json TEXT NOT NULL CHECK (json_valid(answers_json)),
      review_notes TEXT,
      submitted_at TEXT,
      reviewed_by_user_id TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_id, template_id),
      FOREIGN KEY (template_id) REFERENCES questionnaire_templates(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      uploaded_by_user_id TEXT,
      tax_year INTEGER NOT NULL,
      category TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      content_type TEXT NOT NULL,
      byte_size INTEGER,
      s3_bucket TEXT NOT NULL,
      s3_key TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending_upload' CHECK (status IN ('pending_upload', 'uploaded', 'reviewed', 'rejected')),
      uploaded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS tax_returns (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      questionnaire_submission_id TEXT,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'queued', 'draft_ready', 'under_review', 'client_review', 'filed', 'blocked')),
      result_s3_bucket TEXT,
      result_s3_key TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (questionnaire_submission_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (questionnaire_submission_id) REFERENCES questionnaire_submissions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      action TEXT NOT NULL,
      subject_type TEXT,
      subject_id TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metadata_json)),
      created_at TEXT NOT NULL,
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questionnaire_submissions_user ON questionnaire_submissions(user_id);
    CREATE INDEX IF NOT EXISTS idx_questionnaire_submissions_template ON questionnaire_submissions(template_id);
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
    CREATE INDEX IF NOT EXISTS idx_tax_returns_user ON tax_returns(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_events_actor ON audit_events(actor_user_id);
  `);

  seedQuestionnaireTemplate();
}

function seedQuestionnaireTemplate() {
  const now = nowIso();
  db.prepare(`
    INSERT INTO questionnaire_templates (id, tax_year, version, title, schema_json, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      schema_json = excluded.schema_json,
      is_active = 1,
      updated_at = excluded.updated_at
  `).run(
    defaultQuestionnaireTemplate.id,
    defaultQuestionnaireTemplate.taxYear,
    defaultQuestionnaireTemplate.version,
    defaultQuestionnaireTemplate.title,
    json(defaultQuestionnaireTemplate.schema),
    now,
    now
  );
}

export function parseJsonColumn(row, columnName) {
  return row && row[columnName] ? JSON.parse(row[columnName]) : null;
}

export function audit(actorUserId, action, subjectType, subjectId, metadata = {}) {
  db.prepare(`
    INSERT INTO audit_events (id, actor_user_id, action, subject_type, subject_id, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomId('evt'), actorUserId || null, action, subjectType || null, subjectId || null, json(metadata), nowIso());
}
