import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LoaderContext } from "astro/loaders";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { r2KnowledgeLoader } from "@/loaders/r2-knowledge-loader";

/** What the bucket answers: a document or a file by key, or a status. */
let bucket: Record<string, unknown>;
/** The entries in Astro's content store. */
let store: Map<string, Record<string, unknown>>;
const warn = vi.fn();
let project: string;

const doc = (title: string, contentType = "tag") => ({
  id: title,
  contentType,
  path: `data/${title}.md`,
  metadata: { title, path: "from the front matter" },
  content: `About ${title}.`,
});

const load = () =>
  r2KnowledgeLoader({ bucketUrl: "https://bucket.test" }).load({
    store: {
      clear: () => store.clear(),
      set: ({ id, data }: { id: string; data: Record<string, unknown> }) => store.set(id, data),
    },
    logger: { info() {}, warn },
    parseData: async ({ data }: { data: Record<string, unknown> }) => data,
  } as unknown as LoaderContext);

beforeEach(() => {
  store = new Map();
  project = mkdtempSync(join(tmpdir(), "garden-"));
  vi.spyOn(process, "cwd").mockReturnValue(project);
  vi.stubGlobal("fetch", async (url: string) => {
    const answer = bucket[url.replace("https://bucket.test/", "")] ?? 404;
    if (typeof answer === "number") return new Response("no", { status: answer });
    return answer instanceof Uint8Array ? new Response(answer as BodyInit) : Response.json(answer);
  });
  bucket = {
    "indexes/all-content.json": {
      metadata: {
        keys: ["content/tag/dao.json"],
        indexKeys: ["indexes/index.json"],
        attachmentKeys: ["attachments/deep/a.png"],
      },
    },
    "content/tag/dao.json": doc("DAO"),
    "indexes/index.json": doc("Index", "index"),
    "attachments/deep/a.png": new Uint8Array([0, 255, 1]),
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  warn.mockReset();
  rmSync(project, { recursive: true, force: true });
});

it("loads every document in the manifest, and writes the attachments unchanged", async () => {
  await load();
  expect([...store.keys()].sort()).toEqual(["content/tag/dao.json", "indexes/index.json"]);
  expect(store.get("content/tag/dao.json")).toEqual({
    title: "DAO",
    contentType: "tag",
    path: "data/DAO.md",
    body: "About DAO.",
  });
  expect([...readFileSync(join(project, "public/attachments/deep/a.png"))]).toEqual([0, 255, 1]);
});

it("leaves out what was removed after the manifest was written", async () => {
  bucket["content/tag/dao.json"] = 404;
  bucket["attachments/deep/a.png"] = 404;
  await load();
  expect([...store.keys()]).toEqual(["indexes/index.json"]);
  expect(existsSync(join(project, "public/attachments/deep/a.png"))).toBe(false);
  expect(warn).toHaveBeenCalledTimes(2);
});

it.each(["indexes/all-content.json", "content/tag/dao.json", "attachments/deep/a.png"])(
  "fails, and keeps the content it has, when %s can not be read",
  async (key) => {
    store.set("content/tag/old.json", {});
    bucket[key] = 503;
    await expect(load()).rejects.toThrow(`${key}: 503`);
    expect([...store.keys()]).toEqual(["content/tag/old.json"]);
  },
);

it("points links between documents at their pages", async () => {
  bucket["content/tag/dao.json"] = { ...doc("DAO"), content: "[Home](docs/home.md), [picture](attachments/deep/a.png), [draft](data/draft.md)" };
  bucket["indexes/index.json"] = { ...doc("Index", "index"), path: "docs/home.md", content: "[DAO](data/DAO.md)" };
  await load();
  expect(store.get("content/tag/dao.json")?.body).toBe("[Home](/docs/home), [picture](/attachments/deep/a.png), draft");
  expect(store.get("indexes/index.json")?.body).toBe("[DAO](/tag/dao)");
});
