# Production security checklist

## Implemented or reviewed in source

- NextAuth separates Student, Teacher, Admin and Guardian privileges. Guardian sessions contain a link to one student and credential version. Server-side guards scope dashboard and billing access.
- Exam writes validate role, enrollment, attempt owner, answers and deadlines. PostgreSQL performs the save and grading in a serializable transaction.
- Cloudflare sends private, no-store for authenticated workspaces and private API responses. The public student-count endpoint independently declares its cache policy. Do not create a zone-wide Cache Everything rule.
- Existing frame denial, MIME-sniffing protection and referrer policy remain. CSP blocks objects, external base URLs and framing. Script and style policy still requires a route inventory and report-only rollout for existing inline code and external embeds.
- Passwords and encryption keys stay server-side. Continue to use the current bcrypt work factor. Staging email and scheduled delivery are disabled.
- Object storage is private. The application checks ownership before issuing signed links. Review media signatures, upload size and declared MIME type across avatar, Q&A and audio endpoints before publishing; external parsers or scanners are a separate deployment decision.

## Release checks on the actual staging hostname

- Verify Access blocks unauthenticated visitors before the application loads. Confirm workers.dev and preview URLs are disabled or independently protected.
- Verify TLS, secure cookies, CSRF denial across origins, allowlisted Google redirect URIs, login rate limits and invalid/revoked sessions.
- Check every role against cross-account reads, admin routes and upload URLs using synthetic data. Verify that logged out requests cannot reuse authenticated cache entries.
- Confirm Worker, provider and GitHub logs redact secrets, passwords, auth cookies, links containing reset tokens and private payloads.
- Verify encrypted backups, database restore, migration review and a rollback rehearsal. Confirm latest dependencies and applicable advisories in CI.
