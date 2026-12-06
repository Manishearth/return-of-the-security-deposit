# Deployment

The game is hosted on Cloudflare Pages (free plan) at
https://return-of-the-security-deposit.pages.dev/

The site is public to anyone with the address. The repository is private
and Cloudflare has no access to it: the Pages project is a direct-upload
project, not a Git-connected one. Pushing to `main` does not deploy
anything. The site changes only when someone runs the deploy command
below.

## Deploying

From a clean checkout of the commit you want live:

```
npm run build
npx wrangler pages deploy dist --project-name return-of-the-security-deposit --branch main
```

`npm run build` type-checks and writes the site to `dist/` (about 8 MB,
some 320 files). The second command uploads `dist/` and makes it the
production deployment. Only changed files are uploaded, so it takes a
few seconds. It prints a per-deployment address
(`https://<hash>.return-of-the-security-deposit.pages.dev`) as well; the
main address above switches to the new build straight away.

`--branch main` is what makes it a production deployment. Any other
branch name gives a preview deployment at its own address and leaves the
live site alone.

Wrangler warns when the working tree has uncommitted changes. Add
`--commit-dirty=true` to silence it, but then the live site is not any
commit, so prefer deploying from a clean tree.

Afterwards, open the main address and check that the title letter loads
and the browser console is clean.

## Logging in

Wrangler is not a dependency of this project; `npx` fetches it. It needs
a login on each machine once:

```
npx wrangler login
```

This opens a browser page to approve. `npx wrangler whoami` shows
whether the machine is already logged in and to which account. The
project lives in the account of whoever first ran the setup below.

## What is and is not deployed

Only `index.html` is a build entry, so the live site is the game alone.
`shapes.html` and `sound.html` are dev-server pages and are not in
`dist/`. Everything in `public/` is copied to the root of the site.
`docs/`, `handoff/`, `mockups/` and the solver are never uploaded.

No Vite `base` is set, and none is needed, because the site is served
from the root of its domain.

## Rolling back

Every deployment is kept. To put an earlier one back, either check out
its commit and deploy again, or use the Cloudflare dashboard: Workers &
Pages, the project, Deployments, then "Rollback to this deployment" on
the one you want. To list them from the command line:

```
npx wrangler pages deployment list --project-name return-of-the-security-deposit
```

## How the project was created

This was done once and does not need repeating:

```
npx wrangler pages project create return-of-the-security-deposit --production-branch main --force
```

`--force` was needed because Wrangler (4.171) by default hands new Pages
projects over to Cloudflare Workers, and that hand-over failed for a
plain folder of files. With `--force` the project is created on Pages
itself. Do not pass `--force` to any later command.

A Pages project is created as either direct-upload or Git-connected and
cannot be switched afterwards. Moving to deploy-on-push would mean a new
project (and, to keep the address, deleting this one first).

## Limits worth knowing

On the free plan: unmetered bandwidth, 500 deployments a month, at most
20,000 files per deployment and 25 MB per file. The largest file in the
build is the main script at about 1.2 MB. These figures are Cloudflare's
and may change; check their pricing page if a deploy is refused.
