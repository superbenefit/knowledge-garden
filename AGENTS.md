# AGENTS.md

SuperBenefit Knowledge Garden: the site at knowledge.superbenefit.org. It is a static Astro build that Cloudflare Workers serves as static assets. Content comes from the knowledge-base repo, which knowledge-server syncs into an R2 bucket; this site reads that bucket at build time.

## Stack

- Node 26.15.0 (`.node-version`), npm 11.21.3 (`packageManager`)
- Astro 7.5.1, `output: "static"`
- React 19 islands through `@astrojs/react`
- Tailwind 4 through `@tailwindcss/vite`; theme tokens in `src/styles/global.css`
- `@astrojs/sitemap`
- TypeScript 6 with `astro/tsconfigs/strictest` (`exactOptionalPropertyTypes` is on)
- Vitest 5, Wrangler 4

## Commands

```bash
npm ci
npm run dev      # dev server on http://localhost:4321
npm run check    # astro check (syncs content first)
npm test         # vitest run
npm run build    # static build into dist/
npm run preview
```

`check`, `dev` and `build` all fetch content from the bucket, so they need network access to `https://knowledge-bucket.superbenefit.org`.

## How content gets in

- `src/content.config.ts` defines one collection, `knowledge`, with the loader in `src/loaders/r2-knowledge-loader.ts` and a zod schema (`z` from `astro/zod`). The bucket URL is set there.
- The schema follows knowledge-server's `R2DocumentSchema`: `contentType` (one of `CONTENT_TYPES` in `src/lib/types.ts`), `path` and `body` are required, and frontmatter keys pass through unchanged.
- The loader reads the manifest at `indexes/all-content.json`, fetches every key in `metadata.keys` and `metadata.indexKeys`, validates each document's metadata plus `contentType`, `path` and `body` with `parseData()`, and stores it. It writes every key in `metadata.attachmentKeys` to `public/attachments/`. If something in the manifest can't be read, the build fails, so a deploy never drops pages; only a file that is gone (404) is skipped.
- The knowledge base links to files by their path (`data/concepts/daos.md`). The loader turns these into page addresses with `resolveLinks()` in `src/lib/links.ts`; a link to a file the site doesn't have, such as an unpublished page, becomes plain text.
- Pages call `getCollection("knowledge")` and filter by `contentType` or by `path` (the docs section uses paths under `docs/`). `fromCollectionEntry()` in `src/lib/types.ts` turns an entry into a `Document`.
- Document bodies render through `renderMarkdown()` in `src/lib/markdown.ts` (unified with remark-gfm, remark-obsidian, rehype-raw, rehype-callouts, rehype-slug). The `markdown.processor` in `astro.config.mjs` only applies to `.md` files under `src/pages`.

## Layout

```
src/
  components/content/   content pieces (ToC, tags, banner, citation, backlinks)
  components/layout/    BaseLayout, ContentLayout, header, footer, sidebars
  components/islands/   React islands (dark mode, docs tree, filters, graph)
  lib/                  types, docs tree, markdown rendering
  loaders/              build-time R2 loader
  pages/                [type]/, docs/, tags/, index, search, graph, 404, 500
                        lexicon/, people/, groups/, projects/ redirect to [type] pages
  styles/global.css
tests/lib/              tests of src/lib
tests/loaders/          tests of the loader, with a stand-in for the bucket
```

## Deploy

- Workers Builds builds and deploys the production branch (today `astro-v6`, to be renamed `main`). `wrangler.jsonc` serves `dist/` as static assets with no Worker script.
- Nothing rebuilds the site when the knowledge base changes yet.
- Domains and routes are set by a person in the Cloudflare dashboard, not in config.
- Use vars only for non-secret values. Anything secret is set as a secret.
- `wrangler.staging.jsonc` is left over from the server build (it points at `dist/client` and binds R2 and AI) and does not match the static output.

## Known gaps

- Search (`src/pages/search.astro`) and the graph view (`src/pages/graph.astro`) are placeholders.
- `src/middleware.ts` sets security and cache headers, but in a static build middleware runs only at build time, so those headers are not sent in production.

## Rules

- AGENTS.md is the only agent instructions file. Don't add a CLAUDE.md.
- Never commit `.claude/settings.local.json`.
- Keep optional props compatible with `exactOptionalPropertyTypes`, for example `{...(value != null && { prop: value })}`.
- Run `npm run check`, `npm test` and `npm run build` before opening a pull request.
