import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('questionnaire submissions keep a restricted foreign key to templates', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tax-portal-schema-'));
  process.env.DATABASE_PATH = path.join(tempDir, 'portal.sqlite');
  process.env.SESSION_SECRET = 'test-secret';

  const { db, initializeDatabase, json, nowIso } = await import(`../server/database.js?schema-test=${Date.now()}`);
  initializeDatabase();

  const foreignKeys = db.prepare('PRAGMA foreign_key_list(questionnaire_submissions)').all();
  const templateForeignKey = foreignKeys.find(
    (row) => row.from === 'template_id' && row.table === 'questionnaire_templates' && row.to === 'id'
  );

  assert.ok(templateForeignKey);
  assert.equal(templateForeignKey.on_delete, 'RESTRICT');
  assert.equal(templateForeignKey.on_update, 'CASCADE');

  const template = db.prepare('SELECT id, tax_year, schema_json FROM questionnaire_templates LIMIT 1').get();
  const now = nowIso();
  db.prepare(`
    INSERT INTO users (id, email, name, role, created_at, updated_at)
    VALUES ('usr_test', 'client@example.com', 'Client', 'client', ?, ?)
  `).run(now, now);
  db.prepare(`
    INSERT INTO questionnaire_submissions (id, template_id, user_id, tax_year, answers_json, created_at, updated_at)
    VALUES ('qsub_test', ?, 'usr_test', ?, ?, ?, ?)
  `).run(template.id, template.tax_year, json(JSON.parse(template.schema_json).defaultAnswers), now, now);

  assert.throws(
    () => db.prepare('DELETE FROM questionnaire_templates WHERE id = ?').run(template.id),
    /constraint/i
  );
});
