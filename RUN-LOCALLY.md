# Himalayan Auto Nexus — Public Website (Next.js)

The customer-facing showroom website: models, accessories, spare parts,
after sales, test-ride booking, inquiries. It is a pure presentation layer —
**all live data comes from the Spring Boot backend** (`HimalayanAuto-Backend`),
so start that first. The staff management app (`HimalayanAuto-Frontend`) is
what publishes content to this site.

## Prerequisites

- Node.js 20+ (or Bun 1.1+)
- The Spring backend running on `http://localhost:8080`
  (see `RUN-LOCALLY.md` in the backend zip)

## 1. Install

```bash
bun install        # or: npm install
```

## 2. Configure the backend URL (optional)

The browser and server-rendered page call the Spring API directly using
`NEXT_PUBLIC_API_BASE_URL`. It defaults to `http://localhost:8080` in
development and `https://api.himalayanauto.com` in production. Override it
through `.env.local` for development or set it in the production build
environment (Next.js embeds public variables at build time):

```bash
cp .env.example .env.local
```

Direct browser requests also require the Spring API CORS allowlist to include
the frontend origin (`http://localhost:3001` locally and
`https://www.himalayanauto.com` in production). Server-rendered requests use
the private `API_REQUEST_ORIGIN` setting; its production default matches the
currently allowlisted apex origin.

## 3. Run

```bash
bun run dev        # or: npm run dev
```

Open http://localhost:3001.

> The staff app (port 3100) controls what appears here: banners, featured
> motorcycles/products, promotional sections and the site-wide publication
> switch. If the site shows the "temporarily paused" screen, set the site to
> published in the staff app (Website Management > Pages & Settings).

## Theme

The visual identity is centralized in `src/app/globals.css` (Tailwind 4
CSS-first tokens): a very light soft-sky palette —

| Role | Token | Value |
| --- | --- | --- |
| Page background | `--color-page` | `#F8F9FA` |
| Pale-sky wash | `--color-mist` / `--color-accent-wash` | `#EAF6FC` |
| Secondary blue wash | `--color-cloud` | `#D9EFFB` |
| Interactive accent | `--color-accent-brand` | `#A9D5ED` |
| Hover accent | `--color-accent-deep` | `#7CB8D9` |
| Pale highlight | `--color-accent-soft` | `#C4E4F5` |
| Readable sky (links/active text) | `--color-accent-strong` | `#3E7CA5` |
| Graphite text / dark sections | `--color-ink` | `#252B30` |
| Secondary text | `--muted-foreground` | `#687780` |
| Borders | `--color-line` | `#E1E8EC` |

Change colors there — components consume the tokens (`bg-mist`,
`text-accent-strong`, …) rather than hardcoded values.

## Notes

- `public/downloads/` holds the downloadable project zips and is not part of
  the app.
