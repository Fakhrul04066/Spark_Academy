<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Deployment preference

The user wants completed website changes deployed to the existing Vercel production project after relevant checks pass, so their teammate can review them. This deployment is already authorized; do not ask for confirmation again for routine updates. Verify the deployed changes at https://sparkacademyedu.com and share that public URL. If deployment fails, state that the live site has not been updated.

## Preserve existing functionality

- Before implementing a request, inspect the current checkout, Git status, relevant code, and recent history. Start from the latest agreed branch or production baseline; do not assume the default branch contains the latest deployed features.
- Limit changes to the requested behavior and its necessary dependencies. Preserve existing features, styling, data, and unrelated local changes unless the user explicitly requests otherwise.
- Do not reset, overwrite, or discard existing work to make a new change. Investigate differences between branches before merging or deploying, and retain existing database migrations and backwards compatibility.
- Run checks relevant to the requested change, including focused regression tests for existing behavior affected by shared code. Explain any known limitations or unverified behavior instead of claiming that regressions are impossible.
- Production is currently served at https://sparkacademyedu.com. Check the active project and deployment before shipping; report the actual branch and deployment status.
