# AI CPA Firm Portal

Full-stack MVP for a secure tax intake portal:

- React/Vite client
- Node/Express API
- SQLite database with foreign keys and JSON validation
- Google OAuth and email/password login
- Role-aware client, CPA, and admin dashboards
- S3 presigned uploads for IRS/tax documents

## Database Recommendation

This MVP uses SQLite because it is fast to ship and easy to run locally. The schema is intentionally shaped for a later PostgreSQL migration: IDs are text UUIDs, questionnaire answers are stored as validated JSON text, documents live in S3, and relationships are explicit.

For real production taxpayer data, PostgreSQL is the better long-term database because of stronger concurrent write behavior, managed operational tooling, and native `jsonb` indexing.

## Questionnaire Linkage

Questionnaire submissions are connected to the exact template version used:

```sql
FOREIGN KEY (template_id)
  REFERENCES questionnaire_templates(id)
  ON UPDATE CASCADE
  ON DELETE RESTRICT
```

That means a submitted intake keeps its historical template reference and cannot be orphaned by deleting a template.

## Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Client: `http://127.0.0.1:5173`

API: `http://127.0.0.1:3001`

## First Admin

Set `ADMIN_EMAILS` in `.env` before registering or signing in with Google. Matching users are automatically assigned the `admin` role.

Admins can promote users to `cpa` or `admin` from the staff dashboard.

## S3 Uploads

The app stores document metadata in SQLite and uploads document bytes directly to S3 using presigned PUT URLs. Uploaded objects are private; the app stores S3 bucket/key metadata rather than public URLs.

Required variables:

```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET=...
```

For production, use least-privilege IAM permissions scoped to the bucket/prefix, default bucket encryption, versioning, access logging, and lifecycle rules appropriate for taxpayer records.
