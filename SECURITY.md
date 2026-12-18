# Security

## What is public by design

The `NEXT_PUBLIC_FIREBASE_*` values (the Firebase web client config) ship inside
the site and are therefore public — they are not a secret. Data security lives
in the `firestore.rules` rules and in password sign-in. **Service-account keys**
(files like `…-firebase-adminsdk-….json`) are not needed by the website or the
Cloud Functions. The optional admin-claim script can use one through
`GOOGLE_APPLICATION_CREDENTIALS` or Application Default Credentials, but the
file must stay outside this repository. Common key filenames are git-ignored;
never rely on the ignore list alone.

## Access model

- Anyone can **read** the public collections (the site is public).
- **Writes** and audit-log reads require an `admin` custom claim on the
  Firebase Auth account: `firestore.rules` checks
  `request.auth.token.admin == true`. Signing in alone is not enough.
- Grant or revoke the claim with `npm run admin:grant` (see README). The claim
  lives in the ID token, so the account must sign out and back in. Revoking
  stops new tokens (and the real-project path also revokes refresh tokens), but
  an already-issued ID token remains valid until it expires (about an hour);
  disable the account in Firebase Auth for an immediate lockout.
- **Upgrading an existing project:** grant the claim to every existing organiser
  and have them sign out and back in *before* deploying the claim-required
  `firestore.rules`; otherwise their console writes stop until they are granted.
- The audit log is append-only: rules forbid updating or deleting entries.
- Recommended: disable public sign-up in Firebase console → Authentication →
  Settings if only invited organisers should have accounts (only claimed admins
  can write regardless).

## Reporting a problem

If you find a security problem (for example a way to write data without being
an admin, or a secret accidentally committed), **do not open a public issue**
and do not put details in a Pull Request.

Use GitHub's private vulnerability reporting: repository page → **Security** tab
→ **Report a vulnerability**. Only the maintainers see the report.

Describe what you saw, how to reproduce it and what impact it has. Do not
attach personal data of players, teams or organisers.

## What is not here

- The site sets no first-party cookies and runs no analytics.
- There are no maintained release branches: fixes go to `main`.

## Known limits

Known security limits and manual checks are listed in the README's *Known
limits* and *Security* sections and in `docs/QUALITY.md`.
