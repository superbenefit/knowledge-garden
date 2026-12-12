# SuperBenefit Knowledge Garden

> "[One] who works with the door open gets all kinds of interruptions, but [they] also occasionally gets clues as to what the world is and what might be important." — Richard Hamming

Knowledge from the SuperBenefit community and its projects. This space is used to learn, record, and share what matters in the journey with SuperBenefit.

## How it works

A static [Astro](https://astro.build/) site served by Cloudflare Workers. Content is written in [Obsidian](https://obsidian.md/) in the knowledge-base repository and synced to an R2 bucket. The site reads that bucket at build time.

## Development

Requires Node 26 (see `.node-version`).

```bash
npm ci          # install dependencies
npm run dev     # dev server
npm run check   # type check
npm test        # tests
npm run build   # static build into dist/
```

See [AGENTS.md](AGENTS.md) for the layout, how content is loaded and how the site deploys.
