# Spark Academy deployment

Use a staging Worker and an isolated PostgreSQL database first. The branch is based on the Guardian update, including its additive migration. Existing Vercel configuration and the local Next.js command remain available. Keep production DNS, the existing origin, and production integrations in place until acceptance.

| Environment | Branch or checkout | Host | Database |
| --- | --- | --- | --- |
| Development | Local feature checkout | localhost:3000 | Local PostgreSQL |
| Staging | cloudflare-staging | dev.sparkacademyedu.com | Disposable, synthetic records only |
| Production | main after approval | sparkacademyedu.com | Existing production database |

## Release order

1. Pass the validation workflow and the staging checks in [CLOUDFLARE_SETUP.md](CLOUDFLARE_SETUP.md).
2. Verify peak authentication and exam performance against the selected runtime. Record results in [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).
3. Review migration status using the direct database endpoint. Run migrations from a trusted terminal or protected deployment job, never from ordinary previews.
4. Retain the previous application version, database recovery point, and DNS configuration. Release only after the domain owner approves the cutover.
5. Smoke-test homepage, every role, OAuth, password reset, enrollment, payment visibility, uploads and the full exam flow. Monitor Worker CPU, database pool, login errors and submission errors.

## Database backup and migration

Verify the target host, database and role from sanitized connection metadata. Use separate environment-scoped secrets for staging and production. The runtime URL may use a provider pooler, while backups and migrations use a direct, TLS-verified endpoint. Use pg_dump from a compatible PostgreSQL version. Supply credentials through the host secret manager, PostgreSQL service configuration, or protected environment, without echoing them or pasting them into shell history.

```sh
pg_dump --format=custom --file=spark-pre-release.dump --dbname='service=spark_production'
pg_restore --list spark-pre-release.dump
npm run db:generate
npx prisma migrate status
npm run db:deploy
npx prisma migrate status
```

Before production, restore the dump into a separate recovery database using pg_restore without --clean or --create. Verify row counts and login against that recovery copy. Check the SQL in pending migrations and verify backup/PITR retention with the current database provider. Copy the backup to approved encrypted storage with restricted access.

## Rollback

Roll the application back to the previous healthy Worker version or restore the earlier origin routing. An older app can operate with the additive Guardian table. For a data incident, restore into a separate PostgreSQL instance, compare affected records and reconcile writes performed since the backup before any approved traffic switch. Preserve the current database for recovery and audit. Never reset, drop, or blindly restore over a live database.
