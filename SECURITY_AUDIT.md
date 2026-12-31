# Kato Security & Bug Audit

Audit date: 2026-12-30. Scope: full app review (Nuxt 4 / Nitro server, Prisma/Postgres, single Coolify deployment).

Severity: 🔴 critical · 🟠 high · 🟡 medium · 🟢 low

---

## Authentication & sessions

1. 🔴 **No brute-force protection on login** — `server/api/auth/login.post.ts` has no rate limiting or failed-attempt lockout. An attacker can guess passwords unlimitedly (the in-memory limiter exists but is only used for countdown parsing). Add per-IP + per-username throttling and temporary lockout, like the TOTP path already does.

2. 🟠 **2FA is not required to log in** — `login.post.ts` comment says codes "protect password changes and resets instead", but that means a stolen password alone fully signs in; TOTP never gates the session itself. Also the admin UI (`app/pages/admin/users.vue`) tells users "Sign-in requires a code from an authenticator app" when 2FA is on — that's inaccurate. Decide on the intended model and make code + UI agree.

3. 🟠 **No rate limit on signup** — unlimited account creation. Argon2 hashing caps CPU per request but not storage; nobody can be locked out of a fresh account. Add IP-based throttling.

4. 🟠 **Users without 2FA can never reset a forgotten password** — `forgot-password.post.ts` requires a TOTP code, and `user/password.post.ts` refuses password changes until 2FA is set up. A user who loses their authenticator and never enabled 2FA is permanently locked out, with no recovery path (email is unused). Even if intentional, it needs a documented support/recovery process.

5. 🟡 **Sessions never invalidated server-side** — logout just clears the cookie; sessions are signed cookies (nuxt-auth-utils). A stolen session cookie stays valid for its full 30-day maxAge even after password change, 2FA disable, or account deletion. Consider a session version/epoch column bumped on password change.

6. 🟡 **No session regeneration after login** — nuxt-auth-utils signs a fresh cookie per login so classic session fixation is mostly moot, but the anonymous→authenticated transition should be verified; low risk, worth a test.

7. 🟡 **Username enumeration on login is fine, but forgot-password leaks via timing** — `forgot-password.post.ts` returns the same message for missing user vs. no-2FA (good), but the Argon2 verify only runs for existing users, so response timing differs. Minor; consider always hashing a dummy password for missing users.

8. 🟡 **No password strength checking** — min 8 chars only; no breach-list or common-password check (`signup.post.ts`, `password.post.ts`, `forgot-password.post.ts`).

9. 🟢 **No password history** — users can rotate back to old passwords.

## 2FA / TOTP

10. 🟡 **`totpPendingSecret` is returned by the setup endpoint and visible to admins in raw form** — `server/api/admin/users/index.get.ts` selects `tottpPendingSecret` (note: the comment says "never the TOTP secrets themselves" but it selects the pending one and only derives a boolean from it — fine as returned, but the select pulls the secret into admin memory unnecessarily). Don't select fields you don't return.

11. 🟡 **TOTP verify during 2FA setup (`otp/verify.post.ts`) has no attempt limiting** — the lockout logic lives in `verifyUserOtp`, but setup verification calls `matchTotpStep` directly, so an attacker with a hijacked session can brute-force the pending secret unthrottled (6-digit code, unlimited tries).

12. 🟢 **SHA1/HMAC TOTP is standard** — fine; all authenticator apps support it.

## Authorization

13. 🟠 **Admin check is client-side on pages** — `app/pages/admin/*.vue` rely on the `auth` middleware (logged-in only) plus a client-side `navigateTo("/")` for non-admins. The APIs do check `isAdmin`, so data is protected, but admin pages render for a moment / the check is bypassable. Add a server route middleware or check in page middleware via `useUserSession` server-side.

14. 🟡 **No admin role management** — the `admin` flag can only be flipped in the DB. Fine for now; just be aware there's no audit of privilege changes.

15. 🟢 **Ownership checks look consistently applied** — todos, notes, habits, countdowns, RSS all scope by `userId`. Good.

## Injection / XSS

16. ✅ **Resolved: Markdown renderer removed** — `MarkdownRenderer.vue` was unused (notes render as plain text), so it was deleted along with `marked`, `sanitize-html` and `@tailwindcss/typography`.

17. 🟡 **RSS item titles/descriptions are stripped of HTML server-side** (`stripHtml` in `server/utils/rss.ts`) — good, but `stripHtml` uses a regex `<[^>]*>` which mishandles attributes containing `>`; worst case is garbled text, not XSS, since output is text. Acceptable.

18. 🟢 **Raw SQL usage is parameterized** — the only `$executeRaw` (advisory lock in signup) is templated correctly. No injection found.

19. 🟢 **`safeRedirectPath` exists and blocks `//evil.com`** — audit that every `?redirect=` consumer uses it.

## SSRF / fetching

20. 🟢 **RSS fetching has solid SSRF protection** — BlockList for private ranges, DNS-lookup-level check (defeats rebinding), redirect re-validation, size cap, timeout. Well done. Two notes:
    - IPv6 ULA `fc00::/7` blocked, good. IPv4-mapped addresses are blocked in both dotted-quad (`::ffff:127.0.0.1`) and hex (`::ffff:7f00:1`) form, because `BlockList.check` applies the IPv4 rules to them. *Corrected: this audit first said the hex form was missed.* **Fixed:** other ranges that embed an IPv4 address (NAT64, 6to4, IPv4-compatible) were not blocked and now are.
    - No DNS pinning of the resolved IP at connect time beyond the custom lookup — the lookup approach is the right one; keep it.

21. 🟢 **OpenRouter proxy abuse is bounded** — `/api/countdown/parse` rate limits per user (10/min, 100/day) but not globally, so someone with many accounts could use up the OpenRouter credit. The key has a $5 credit limit, which caps the spend, and countdown parsing falls back to chrono-node in the browser once it runs out. No global daily cap needed.

## Data & bugs

22. 🟠 **`prisma db push` at container start** (`scripts/start.sh`) — schema drift is silent and irreversible-ish; `db push` can drop columns. Use real migrations (`prisma migrate deploy`) in the start script for production.

23. 🟡 **Habit completion "today" is decided by the client** (schema comment) — a user can backfill/forge completions for any date, and streaks differ across timezones. Acceptable for a habits app, just know it's trust-based.

24. 🟡 **Countdown `rollForward` only rolls 2 years** — `parse.post.ts` increments the year at most twice; a date like 2023-02-30-ish edge or text from 2020 will produce past dates. Minor. **Fixed:** a date without a year in the text now rolls to its next real occurrence, however old the year the model returned (February 29 goes to the next leap year), and dates that don't exist are dropped. Text that names a past year still keeps it, on purpose.

25. 🟡 **`normalizeFeedUrl` lowercases the entire URL** including path — two feeds differing only by path case merge into one row (unique constraint on url). Rare but real for some hosts.

26. 🟡 **RSS `bypassCache` feeds refresh every 10 min regardless of subscribers** — `refreshDueFeeds` refreshes all bypass feeds even if nobody subscribes (`userRssFeeds: { some: {} }` filter is missing on the bypass query). Wasted fetches. **Fixed:** the bypass query now has the same subscriber filter as the regular one.

27. 🟡 **`/api/rss/index.get` fetches all feeds then sorts client-side in JS** — fine at current scale (10 feeds/user × 100 items); would degrade if limits grow. **Fixed:** the database now sorts and limits the items across all of the user's feeds in one query, backed by a new index on `feedId` and `pubDate`.

28. 🟢 **Log middleware logs every request URL including query strings** — `server/middleware/log.ts` logs unconditionally (comment says "development" but there's no dev check). Query strings could contain sensitive values; gate on `import.meta.dev` or drop it in prod.

29. 🟢 **`devtools: { enabled: true }` in nuxt.config** — verify this doesn't ship to production builds (Nuxt strips it in prod builds, but double-check `.output`).

## Config / ops

30. 🟠 **No security headers** — nothing sets CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, or HSTS. Add via nitro routeRules headers. The app renders user content (notes, RSS titles) so a CSP is worth it.

31. 🟡 **Session cookie flags not verified** — nuxt-auth-utils defaults to httpOnly + sameSite=lax; ensure `NUXT_APP_SECRET` is set in production (it's required, good) and is 32+ random bytes. Also consider `__Host-` prefix / secure enforcement behind Coolify's proxy.

32. 🟡 **`.env` present in working tree** — gitignored correctly (`.env`, `.env.*`, `!.env.example`), but confirm it was never committed: `git log --all -- .env`. Also `.dockerignore` should exclude it from build context (check it does).

33. 🟡 **Dockerfile runs as root** — no `USER` directive. Add a non-root user.

34. 🟡 **No dependency audit in CI** — add `pnpm audit` / Dependabot to `.github/workflows`.

35. 🟢 **`vue: "latest"` in devDependencies** — floating version; pin it for reproducible builds.

36. 🟢 **robots.txt blocks crawling on non-production hosts** — good pattern, keep.

---

## What's already good 👍

- Argon2id password hashing with proper verify-failure handling
- SSRF-hardened RSS fetcher (DNS-level blocklist, redirect re-checks, size/timeout caps)
- Zod validation on every mutating endpoint; text length limits from runtime config
- Case-insensitive duplicate-username prevention with advisory locks
- Reserved username list with normalization
- TOTP: timing-safe compare, replay protection via `totpLastUsedStep`, lockout after 5 failures
- Ownership scoping consistent across all user-data endpoints
- Open redirect guard (`safeRedirectPath`) and feed link sanitization (`sanitizeLink`)
- Rate limiting utility exists and is used for the LLM endpoint

## Suggested priority order

1. Login rate limiting + lockout (#1)
2. Decide and align the 2FA-at-login model (#2) and recovery path for no-2FA users (#4)
3. Real migrations instead of `db push` (#22)
4. Security headers + CSP (#30)
5. Signup throttling (#3), server-side admin page guard (#13)
6. The rest as time allows