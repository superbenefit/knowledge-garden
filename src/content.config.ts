import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { CONTENT_TYPES } from "./lib/types";
import { r2KnowledgeLoader } from "./loaders/r2-knowledge-loader";

// One entry per R2 document that knowledge-server writes. The loader
// flattens each document into its frontmatter (`metadata`) plus
// `contentType`, `path` and `body` (the document's `content`).
// This follows knowledge-server's R2DocumentSchema, which keeps
// frontmatter as an open record, so frontmatter keys pass through as-is.
const knowledge = defineCollection({
  loader: r2KnowledgeLoader({
    bucketUrl: "https://knowledge-bucket.superbenefit.org",
  }),
  schema: z.looseObject({
    contentType: z.enum(CONTENT_TYPES),
    path: z.string(),
    body: z.string(),
  }),
});

export const collections = { knowledge };
