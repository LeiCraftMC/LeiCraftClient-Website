# LeiCraftClient Website

The website of the LeiCraftClient (https://client.leicraftmc.de): the shop for capes and
cosmetics, player profiles, the wardrobe, the Creator Studio for official, partner and community
pages, and the moderation and admin area. It talks to the
[LeiCraftClient API](https://git.leicraftmc.de/LeiCraftMC/LeiCraftClient/API-Server) (https://api.client.leicraftmc.de).

Built on the LeiCraftMC Nuxt app template.

## Stack

- Nuxt 4 (`app/` srcDir), NuxtUI v4 + Tailwind v4 (CSS-first), dark only
- [`@leicraftmc/skinviewerjs`](https://git.leicraftmc.de/LeiCraftMC/LeiCraftClient/SkinViewerJS) for the 3D previews (skin, cape, elytra, cosmetics)
- Bun runtime, Biome formatter/linter
- AGPL-3.0

## Setup

`@leicraftmc/skinviewerjs` comes from the LeiCraftMC GitLab npm registry; `.npmrc` points the
`@leicraftmc` scope there (public, no token needed).

```bash
bun install
cp example.env .env
bun run dev          # http://localhost:12332
```

The API must be running (default `http://localhost:12331`, see its README). Discord login
redirects to `<LCC_APP_URL>/auth/discord/callback`, so register that URL in the Discord
application of your API instance.

| Variable | Default | What it is |
| --- | --- | --- |
| `LCC_API_URL` | `http://localhost:12331` | Public URL of the API (used by the browser and the server) |
| `LCC_APP_URL` | `http://localhost:12332` | Public URL of this website (redeem and share links, sitemap) |

## API client

The typed client in `app/api-client/` is generated from the API's OpenAPI spec. Never edit it by
hand; regenerate it after API route changes (the API must run on port 12331 with docs enabled):

```bash
bun run api-client:generate
```

## Routes

| Route | Who | What it is |
| --- | --- | --- |
| `/` | everyone | Landing page: 3D showcase of one random player's look (`/v1/players/showcase`), compatibility, features, creators, FAQ |
| `/features`, `/creators`, `/about` | everyone | Marketing pages: features, creator programme, philosophy and open source |
| `/docs`, `/docs/**` | everyone | Docs: install guides (loaders, launchers, other clients), using the client, creating content |
| `/shop` | everyone | Shop front: rows (Recommended — personal when signed in, Trending, New, From pages you follow) above the full grid (`?sort=` preselects its order) |
| `/shop/following` | signed in | Feed of followed pages, followed pages, liked items |
| `/shop/official` | everyone | The official LeiCraftClient page (there is only one) with its collections and items |
| `/shop/partner`, `/shop/community`, `/shop/<category>/<slug>` | everyone | Partner and community pages |
| `/shop/products/<id>`, `/shop/collections/<id>` | everyone | Item and collection pages with 3D preview, "Equip" and "Save to wardrobe" |
| `/players`, `/players/<name>` | everyone | Player search and profiles (what a player wears) |
| `/download` | everyone | Mod download (latest release, direct jar), all releases with markdown changelogs (`#v<version>` anchors), install guide |
| `/auth/login`, `/auth/discord/callback` | signed out | Discord login (PKCE) |
| `/link/minecraft?code=…` | signed in | Target of the clickable link in the mod: links a Minecraft account |
| `/welcome` | signed in | One-time onboarding (install, link, find a cape) |
| `/dashboard` | signed in | Overview |
| `/dashboard/wardrobe` | signed in | The user's wardrobe (owned exclusives + saved items): equip per Minecraft account, pick variants, remove saved items |
| `/dashboard/inventory` | signed in | Redeem codes (`?code=` prefills) and owned exclusives |
| `/dashboard/accounts` | signed in | Linked Minecraft accounts |
| `/dashboard/settings`, `/dashboard/apikeys` | signed in | Account (Discord profile, delete account) and API keys |
| `/dashboard/studio`, `/dashboard/studio/<pageId>/…` | page members, admins | Creator Studio: items, variants, shop image capture for cosmetics, collections, redeem codes, grants, members, page profile. "My pages" lists only your own pages (admins: plus the official page); the **All pages** button next to it takes moderators and admins to Moderation → Pages, where admins open any other page with Manage |
| `/dashboard/moderation`, `…/pages`, `…/reports`, `…/users` | moderators, admins | Review queue, page profile reviews, reports, bans |
| `/dashboard/admin/users`, `/dashboard/admin/audit-log` | admins | Roles, account deletion, audit log |
| `/dashboard/admin/releases`, `…/new`, `…/<version>` | admins | Publish mod releases (new GitLab release or import an existing one), changelog, build and Modrinth status, retry |
| `/sitemap.xml` | everyone | Static and docs pages, shop pages and listed items (cached for an hour) |

The access rules are the constants at the top of `app/middleware/auth.global.ts`. The guard is
UX only: the API checks every role and page permission on its own.

## Docs

The docs are markdown in `content/docs/` with the same frontmatter and MDC components as the
style guide's `static-site-with-docs` template (`::note`, `::steps`, `::tabs`, `::icon-card-grid`,
…), and the same UI (`components/docs/`, sidebar data in `app/data/docs.ts`). They are rendered
with `@nuxtjs/mdc` by `useDocsPage` instead of `@nuxt/content`: this site is an SSR app, where
Content would need a writable SQLite file at runtime and a SQLite WASM download on client-side
navigation. To add a page: create the `.md` file and add it to `app/data/docs.ts` —
`tests/docs.test.ts` checks both directions, frontmatter, internal links, closed MDC blocks and
icons. New markdown files need a dev-server restart (Vite globs).

## Scripts

- `bun run dev` — dev server on port 12332
- `bun run build` — production build (`.output/`, Bun preset; see `docker/` for the image and compose file)
- `bun run start` — run the built server
- `bun run check` / `bun run format` — Biome check / format
- `bun run typecheck` — TypeScript check
- `bun test` — run tests

`bun run typecheck` does not check `.vue` files under Bun. For a full check of the templates, run
vue-tsc with Node after `bunx nuxt prepare`:

```bash
node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p .nuxt/tsconfig.app.json
```

## Structure

See the LeiCraftMC style guide:

- [docs/06-frontend-nuxt.md](https://github.com/LeiCraftMC/Style-Guides/blob/main/docs/06-frontend-nuxt.md)
- [docs/07-state-and-data.md](https://github.com/LeiCraftMC/Style-Guides/blob/main/docs/07-state-and-data.md)

## License

AGPL-3.0
