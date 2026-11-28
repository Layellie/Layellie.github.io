![Samet Kaşmer personal portfolio preview](docs/banner.png)

# Samet Kaşmer (Layellie)

Source code for my personal developer site at [layellie.dev](https://layellie.dev/) and the private admin backend at `admin.layellie.dev`.

The public site is a bilingual (Turkish and English) React and Vite app hosted on GitHub Pages. I dropped Framer Motion from the public bundle and switched animations to plain CSS and `IntersectionObserver` to keep the initial JavaScript small. Fonts (`General Sans`, `Clash Display`, and a Turkish + ASCII `Anton` subset) are served locally as WOFF2 files from `public/fonts/`.

## What is on the public site

Hero, About, Timeline, Skills, Projects, Certificates, an interactive terminal, FAQ, and Contact all read from five versioned JSON files under `src/content/`. During `vite build`, custom plugins under `build/` validate those files with Zod, strip Zod out of the browser bundle (`precomputed-content.js`), inline the compiled CSS, prerender the initial Hero shell, and emit `llms.txt`, `sitemap.xml`, and `JSON-LD` (`ProfilePage`, `Person`, `FAQPage`, and `SoftwareSourceCode`).

A few parts pull live data after initial paint:

- Discord profile card via the Lanyard API, with local WebP avatar and banner fallbacks
- GitHub repository counts, star totals, and latest release version pills cached in `localStorage`
- Interactive terminal with profile commands plus lazy loaded `snake` and typing mini games
- Cookieless visit counter that sends a daily rotating anonymous hash, device category, coarse referrer bucket, and active language to the Cloudflare Worker

## Admin panel and publishing flow

![Admin dashboard showing content counts, deployment status, and publish controls](docs/assets/portfolio-admin-dashboard.png)

I built a custom admin SPA (`admin/` and `src/admin/`) instead of plugging in an external CMS so all content stays in Git without editing JSON by hand. It lives on Cloudflare Workers Static Assets alongside its API on one origin (`admin.layellie.dev`).

The Worker handles GitHub App OAuth (PKCE, `HttpOnly` cookies, CSRF checks, and a numeric GitHub user ID allowlist), proxies GitHub Release download counts so the admin CSP can keep `connect-src 'self'`, and stores sessions, OAuth state, rate limits, publish locks, and daily visit totals in a SQLite Durable Object (`AdminSessionStore`). GitHub tokens stay encrypted on the server and never reach the browser.

In the browser, the admin panel edits Hero and availability status (including a custom color picker), the Discord card, About, Timeline, Skills, Projects, the modular project mockup builder, Certificates, and FAQ. Drafts persist in IndexedDB with undo and redo, uploaded images convert to WebP in the browser, and publishing creates one atomic commit on `main` with SHA conflict checks and three way merge fallback. GitHub Actions then runs checks and deploys the updated public site to GitHub Pages.

```mermaid
flowchart LR
    owner[Owner] --> admin[Admin SPA]
    admin --> worker[Cloudflare Worker]
    worker --> app[GitHub App]
    app --> repo[GitHub Repo]
    repo --> actions[GitHub Actions]
    actions --> pages[GitHub Pages]
    pages --> site[layellie.dev]
```

Full setup and security notes are in separate docs:

- [Admin setup](docs/admin-setup.md)
- [Admin architecture and security](docs/admin-architecture.md)
- [Implementation plan](docs/admin-implementation-plan.md)

## Local development

Requires Node.js. Install dependencies and run whichever target you are working on:

```bash
npm install
npm run dev:site      # public site on http://localhost:5173
npm run dev:admin     # admin SPA on http://localhost:5174
npm run dev:worker    # local Cloudflare Worker via Wrangler
```

## Checks and builds

Run the full verification pipeline (site tests, admin tests, Worker tests, TypeScript check, both frontend builds, and a Wrangler dry run):

```bash
npm run check
```

Individual commands when working on one area:

```bash
npm test                  # Vitest suite for public site and admin
npm run test:worker       # Cloudflare Workers Vitest pool tests
npm run typecheck:worker  # TypeScript check for worker/
npm run validate:content  # Zod schema validation for src/content/*.json
npm run build             # production public site build into dist/
npm run build:admin       # production admin build into dist-admin/
npm run build:worker      # Wrangler dry run (does not deploy)
npm run preview           # preview dist/ locally
```

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which validates content, builds the public site, and deploys it to GitHub Pages at `https://layellie.dev/`. A manual fallback pushes `dist/` to `gh-pages` via `npm run deploy`.

The admin panel and API deploy separately to Cloudflare Workers:

```bash
npm run build:admin
npx wrangler deploy --config worker/wrangler.jsonc
```

## Stack

| Layer | Tools |
| --- | --- |
| Public site | React 18, Vite, Tailwind CSS v4, Lucide React |
| Public animations | CSS keyframes and `IntersectionObserver` |
| Admin SPA | React 18, Tailwind CSS v4, Framer Motion, `@dnd-kit` |
| Content schema | Zod 4 |
| Backend and storage | Cloudflare Workers, SQLite Durable Objects |
| Fonts | Local WOFF2 (`General Sans`, `Clash Display`, `Anton` subset) |
| Testing | Vitest, Testing Library, `@cloudflare/vitest-pool-workers`, Playwright |
| Hosting | GitHub Pages and Cloudflare Workers Free |
