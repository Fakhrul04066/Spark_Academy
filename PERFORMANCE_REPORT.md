# Performance and cost report

## Measured

One existing bcrypt cost-12 hash on the Windows development host completed in about 780 ms wall time. A second run recorded 672 ms of local process CPU time. Worker CPU remains unmeasured. It identifies credential login, signup/reset and Guardian provisioning as likely Free-plan CPU blockers. Preserve password strength and measure representative deployed authentication paths before choosing a runtime.

The exam save path now batches validated answers into one parameterized PostgreSQL upsert, replacing one upsert per answer. Concurrent serialization conflicts are retried in a bounded loop. Final submission retries return the completed state without regrading. The Worker Cache API caches successful responses from the public student-count endpoint and excludes responses with cookies. Edge hit rates are unmeasured.

## Unverified

Workers cold/warm latency, startup CPU, bundle admission, Lighthouse, LCP/INP/CLS, p95/p99, database region latency and 50–300 concurrency require a representative authorized staging Worker. Current database region and provider could not be inferred safely from the repo. Preserve that provider unless measured network latency or pool capacity warrants a change. If evaluating other providers, verify regional availability and backups directly and measure from the chosen Worker location before migrating any data.

## Quota model

Assumptions per active student per busy day: 60 Worker requests and four PostgreSQL statements per request including session lookup, exam and billing. Static asset requests served directly do not count here. Multiply by actual behavior and account-wide traffic.

| Active students | Dynamic requests/day | Approx. statements/day |
| --- | ---: | ---: |
| 100 | 6,000 | 24,000 |
| 200 | 12,000 | 48,000 |
| 300 | 18,000 | 72,000 |

Workers Free documents 100,000 requests/day, 10 ms CPU/invocation and a 64 MiB uncompressed Worker bundle limit. Hyperdrive Free documents 100,000 database statements/day. A $0 Worker bill does not guarantee usable authentication, database capacity, email, domain renewal or support. Workers Paid starts at USD 5/month, before overages and add-ons. With existing hosting, the lowest-cost compatibility option may be Cloudflare DNS/CDN/TLS in front of an existing Node.js origin while keeping PostgreSQL and auth there. Validate account terms and plan eligibility. R2 Standard offers a free allocation of 10 GB-month and operation quotas, with zero R2 Internet egress charges. Do not enable billing or provision storage without approval. Use existing hosted video/YouTube links or an approved private streaming provider for large recordings, never application route streaming. Retain existing email provider within its verifiable quota; the current OTP path uses email, not an SMS gateway.

Workers Builds Free includes 3,000 build minutes per month, one concurrent build and a 20-minute build timeout. Resend transactional Free includes 100 emails/day and 3,000/month. A one-day onboarding batch of 200–300 users would exceed the daily free email allocation even before password resets or reminders. Existing external class recordings are the low-cost option if their privacy settings are suitable. For private video, Cloudflare Stream lists USD 5 per 1,000 stored minutes and USD 1 per 1,000 delivered minutes. At 60 watched minutes/student/month, delivery alone would be approximately USD 6, 12 or 18 for 100, 200 or 300 students, respectively, plus storage and applicable tax.

Sources: [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Resend pricing](https://resend.com/pricing?product=transactional), [Stream pricing](https://developers.cloudflare.com/stream/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/).

## Reproduce on staging

Use dedicated synthetic accounts and an open synthetic exam with separate fixtures for each concurrency run. The exam fixture JSON is an array of objects containing email (ending in @example.test), cookieName, sessionToken and examId. Login-mode fixtures use email and password. Store the fixture file outside Git and keep Access credentials in the runner secret store. Do not log or upload session cookies. One source IP is still limited by ordinary login rate limits. Use distributed authorized agents or pre-issued staging sessions for exam tests; report login throttling separately without bypassing it.

```sh
export STAGING_URL=https://dev.sparkacademyedu.com AUTHORIZED_STAGING=yes
STUDENTS=50 LOAD_MODE=browse k6 run tests/load/staging.js
STUDENTS=100 LOAD_MODE=exam SYNTHETIC_FIXTURES=/secure/staging-exam.local.json k6 run tests/load/staging.js
STUDENTS=200 LOAD_MODE=exam SYNTHETIC_FIXTURES=/secure/staging-exam-200.local.json k6 run tests/load/staging.js
STUDENTS=300 LOAD_MODE=exam SYNTHETIC_FIXTURES=/secure/staging-exam-300.local.json k6 run tests/load/staging.js
```

Record avg, median, p95, p99, request rate, failures and submission success from k6. Compare with Worker CPU and database pool metrics during the same time window. Run cold and warm separately and preserve timestamps and the deployment version. Run Lighthouse mobile and desktop against the staging landing page with Access authorized, then capture browser interaction and layout shift traces. Compare against the acceptance targets in the request, rather than interpreting k6 HTTP timings as browser LCP.

## Local verification

- Dependency installation, Prisma 6.19.3 generation, TypeScript, 58 automated tests, and all 17 migrations on an isolated PostgreSQL schema passed. The exam test covers concurrent start and duplicate final submission.
- Next.js production build, OpenNext packaging and Wrangler 4.171.1 dry-run passed. Windows packaging needed a local-only directory-junction workaround for OpenNext symlinks. Use the Ubuntu CI workflow for a clean build.
- Wrangler packaged 43 assets and reported 14,747.19 KiB uncompressed and 3,437.24 KiB gzip. This is below the documented 64 MiB uncompressed limit. Cloudflare deployment admission and startup CPU remain unverified.
- The rebuilt local Worker returned public stats from PostgreSQL, authenticated a synthetic Admin and Guardian, and rendered the linked student's due fee with private, no-store caching. It returned 401 when the Guardian requested the Student profile API.
- The local Guardian Playwright run timed out at the login form. The targeted HTTP checks passed, and the complete browser run still needs a green Ubuntu CI result.
- Public DNS returned Cloudflare nameservers for sparkacademyedu.com. The Cloudflare account plan, GitHub connection and protected staging route require dashboard verification.
