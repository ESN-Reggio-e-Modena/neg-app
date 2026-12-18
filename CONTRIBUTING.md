# Contributing

This project is a public template for a multi-sport tournament website and
admin console (National Erasmus Games / ESN). Organisers may not be developers:
`README.it.md` is the plain-Italian guide for them, while this file and the
other docs are in English.

## Before proposing a change

Run the three gates and make sure they finish **without errors**:

```bash
npm test
npm run lint
npm run typecheck
```

If you touched the scoring engine (`lib/scoring/`) or the Cloud Functions, also
run:

```bash
node functions/scripts/sync-shared.mjs
cd functions && npm run build && npm test
```

If you changed `firestore.rules`, run `npm run test:rules` (needs Java 21 and
the Firebase CLI). Before deploying, also run `npm run build`. GitHub runs the
same checks on every push and pull request (see `.github/workflows/ci.yml`).

## Project rules

They live in [CLAUDE.md](CLAUDE.md) and [AGENTS.md](AGENTS.md). The essentials:

- no secrets, service-account keys or personal data in code, tests or commits;
- do not loosen `firestore.rules` — writes require the `admin` custom claim;
- change the scoring engine only with tests, then sync it to Functions;
- colours come only from ESN tokens, never hand-written hex/rgb values.

## Commit messages

Clear and scoped: what changes and why. One topic per commit.

## The email address in commits

Every commit carries its author's email and it stays in history. Use your
GitHub **noreply** address (GitHub → Settings → Emails; it ends with
`users.noreply.github.com`) and set it in the repository:

```bash
git config user.email "<github-noreply-address>"
```

From GitHub's web UI you can also enable **Keep my email addresses private** so
commits made in the browser use the noreply address.

## Removing an email from history (repository maintainers only)

If a personal address is already in old commits, the only way to remove it is
to **rewrite history**. It is destructive: only a maintainer should do it, with
a backup copy, and everyone must clone again afterwards.

1. Make a safety copy: `git clone --mirror <repo-url> backup.git`.
2. In a separate folder write a `mailmap.txt` with one line per address to
   replace, in the format `Full Name <noreply-address> <old-address>`.
3. Inside a fresh clone, run [`git filter-repo`](https://github.com/newren/git-filter-repo)
   with `git filter-repo --mailmap mailmap.txt`.
4. Check the result: `git log --format='%ae' | sort -u` must show only the
   addresses you want.
5. Publish with `git push --force --all` and tell collaborators to re-clone.

Existing clones and forks made before the rewrite keep the old history.
