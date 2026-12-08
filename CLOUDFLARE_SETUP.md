# Cloudflare Workers staging setup

OpenNext packages the existing Next.js App Router. It preserves the framework's route handlers, middleware conventions, RSC and NextAuth catch-all. The official Next.js guide also describes vinext, which changes the Next.js runtime to a Vite-based compatibility layer. Re-evaluate it only after running its actual compatibility check and a separate parity test for NextAuth, Prisma transactions, protected file access and all dynamic routes. The OpenNext Worker wrapper owns request-scoped PostgreSQL clients and protects private responses from shared caching.

## Dashboard

Create the Worker and staging Access application separately from the production site. Configure Access before routing the staging hostname. Leave workers.dev and public preview URLs off while staging has any sensitive configuration. The included config intentionally has no domain route or schedule binding.

| Field | Value |
| --- | --- |
| GitHub repository | Fakhrul04066/Spark_Academy |
| Worker application | spark-academy-staging |
| Staging Worker's deployment branch | cloudflare-staging |
| Future production Worker branch | main, through a protected release workflow |
| Root directory / Path | / (repository root) |
| Build command | npm run cf:build |
| Deploy command | npm run cf:deploy |
| Preview command | npm run cf:upload |
| Enable preview builds | Off initially. Enable only on the dedicated staging Worker after configuring protected access and verifying the version's bindings. |
| Protect with Cloudflare Access | On for dev.sparkacademyedu.com, with an explicit staff allowlist. Use a separate service-token policy for approved test runners. |
| API token name | spark-academy-staging-build. Prefer the token created by Workers Builds and scope it to the staging account/resources. |
| Node.js | 22 LTS using NODE_VERSION=22 |
| Compatibility | 2026-12-08, nodejs_compat and nodejs_compat_populate_process_env |
| Assets | ASSETS, from .open-next/assets |
| Optional Hyperdrive | HYPERDRIVE pointed at staging PostgreSQL. Add its assigned ID to Wrangler configuration under hyperdrive before enabling it. |
| Private object storage | Existing S3-compatible config or staging R2 bucket with private access and scoped S3 credentials. |
| Domain | Attach dev.sparkacademyedu.com only after the Access policy is active. Leave sparkacademyedu.com on the current origin. |

The build token belongs in the Workers Builds integration. Database, authentication and storage secrets belong in the Worker's runtime **Variables and Secrets**. Workers Builds branch previews may share bindings. Keep their build settings separate from production and use synthetic staging data only. The workflow in GitHub validates source and builds without deployment credentials. A controlled production publish should require owner approval, a protected main branch, successful release checks and a separate production Worker configuration. Use TLS Full (strict) at a proxied Node origin. Keep standard Cloudflare compression and static asset caching, and verify Content-Encoding and Cache-Control from real browser requests. Never apply a shared cache rule to authenticated routes.

## Variables and secrets

| Variable | Required | Phase and type | Source and location |
| --- | --- | --- | --- |
| NODE_ENV / VERCEL_ENV | Platform-supplied | Build/runtime flags | Next and the existing Vercel pipeline set these. Keep them out of custom Worker secrets. |
| NODE_VERSION | Yes for Builds | Build variable | 22 in Workers Builds |
| DATABASE_URL | Yes unless HYPERDRIVE exists | Runtime secret | PostgreSQL provider pooled connection URI, distinct per environment |
| NEXTAUTH_URL | Yes | Runtime variable | Exact public HTTPS origin, staging https://dev.sparkacademyedu.com |
| NEXTAUTH_SECRET | Yes | Runtime secret | Generate at least 32 random bytes per environment and keep stable |
| GUARDIAN_ENCRYPTION_KEY | Optional, recommended before creating credentials | Runtime secret | Random 32-byte standard Base64 key. Existing records require their original key or original stable NEXTAUTH_SECRET fallback. Do not rotate either blindly. |
| GOOGLE_CLIENT_ID | For OAuth | Runtime variable | Google Cloud OAuth web application client ID |
| GOOGLE_CLIENT_SECRET | For OAuth | Runtime secret | Matching Google OAuth client secret |
| RESEND_API_KEY | For production OTP/reset/reminders | Runtime secret | Resend API dashboard, production only |
| EMAIL_FROM | For production email | Runtime variable | Verified sender in existing Resend account |
| CRON_SECRET | For production scheduled jobs | Runtime secret | Separate random bearer secret |
| STORAGE_MODE | For uploads | Runtime variable | s3 in Workers, local in development |
| S3_ENDPOINT | For S3-compatible non-AWS storage | Runtime variable | Provider endpoint, e.g. R2 account S3 endpoint |
| S3_REGION | For uploads | Runtime variable | auto for R2 |
| S3_BUCKET | For uploads | Runtime variable | Private environment-specific bucket |
| S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY | For uploads | Runtime secrets | Bucket-scoped object read/write credential from the storage dashboard |
| GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SPREADSHEET_ID | Optional sync | Runtime variables | Google service account and approved sheet; omit from staging |
| GOOGLE_PRIVATE_KEY | Optional sync | Runtime secret | Service-account key, with newline handling implemented in the app |
| SPARK_STAGING | Yes on staging | Runtime variable | 1 in staging Wrangler config. Disables real email and scheduled sends. |
| EMAIL_MODE | Local only | Local environment variable | local writes test email previews |
| PLAYWRIGHT_BASE_URL | Optional local/CI | Test runner variable | App URL for local or isolated browser verification |
| SPARK_BUILD_DIR | Optional local only | Local build variable | Keep default .next for OpenNext |
| DEMO_SEED_PASSWORD / ADMIN_INITIAL_PASSWORD | Only for relevant operator scripts | Operator secrets | Terminal or protected runner, never Worker Builds |
| HYPERDRIVE | Optional | Runtime binding | Environment-specific pool, start with caching disabled for private transactional queries |

For local Worker preview place synthetic settings in ignored .dev.vars and run npm run cf:build, npm run cf:dry-run, then npm run cf:preview. Use NEXTAUTH_URL=http://127.0.0.1:8787 locally. Do not copy prod secrets into this file. NextAuth's Google provider is built from runtime credentials, so both must be configured. The source catch-all is /api/auth/[...nextauth] and the provider ID is google. Register origin https://dev.sparkacademyedu.com and redirect https://dev.sparkacademyedu.com/api/auth/callback/google on the staging OAuth client. Use the matching production origin and /api/auth/callback/google for the production client. Verify the HTTPS cookie has Secure and HttpOnly and verify logout and unauthorized requests on each host.

## Optional production scheduling

After approval add the schedule 15 18 * * * to the separate production Wrangler config. Set its own NEXTAUTH_URL and CRON_SECRET. The Worker dispatches /api/jobs internally. Disable the old Vercel schedule only after the replacement job is verified, so the two systems do not both send reminders. Do not enable production mail, Sheets, or scheduled jobs against staging.

Official references: [OpenNext](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/), [vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).
