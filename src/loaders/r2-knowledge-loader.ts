import type { Loader } from "astro/loaders";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { resolveLinks } from "../lib/links";
import { addressOf } from "../lib/types";

interface Manifest {
  metadata: {
    keys: string[];
    indexKeys?: string[];
    attachmentKeys?: string[];
  };
}

const MANIFEST_KEY = "indexes/all-content.json";

export function r2KnowledgeLoader({ bucketUrl }: { bucketUrl: string }): Loader {
  return {
    name: "r2-knowledge-loader",
    async load({ store, logger, parseData }) {
      if (!bucketUrl) {
        throw new Error("bucketUrl is not set");
      }

      // Fails the build rather than publish a site with pages missing. Only a
      // 404 is let through: the file was removed after the manifest was written.
      const read = async (key: string): Promise<Response | null> => {
        const res = await fetch(`${bucketUrl}/${key}`);
        if (res.ok) return res;
        if (res.status !== 404) throw new Error(`Could not read ${key}: ${res.status}`);
        logger.warn(`Skipping ${key}: ${res.status}`);
        return null;
      };

      const manifestRes = await fetch(`${bucketUrl}/${MANIFEST_KEY}`);
      if (!manifestRes.ok) throw new Error(`Could not read ${MANIFEST_KEY}: ${manifestRes.status}`);
      const { keys, indexKeys = [], attachmentKeys = [] } = ((await manifestRes.json()) as Manifest).metadata;
      logger.info(`Manifest: ${keys.length} content keys, ${indexKeys.length} index keys, ${attachmentKeys.length} attachment keys`);

      const entries = await Promise.all(
        [...keys, ...indexKeys].map(async (key) => {
          const res = await read(key);
          if (!res) return null;
          const doc = await res.json();
          const data = await parseData({
            id: key,
            data: {
              ...doc.metadata,
              contentType: doc.contentType,
              path: doc.path,
              body: doc.content,
            },
          });
          return { id: key, data };
        }),
      );

      const attachmentsDir = join(process.cwd(), "public", "attachments");
      mkdirSync(attachmentsDir, { recursive: true });

      for (const key of attachmentKeys) {
        const res = await read(key);
        if (!res) continue;
        const filePath = join(attachmentsDir, key.replace(/^attachments\//, ""));
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, Buffer.from(await res.arrayBuffer()));
      }

      const addresses = new Map(attachmentKeys.map((key) => [key, `/${key.split("/").map(encodeURIComponent).join("/")}`]));
      for (const entry of entries) if (entry) addresses.set(entry.data.path as string, addressOf(entry.id, entry.data));

      // Replace the stored content only once everything has been read
      store.clear();
      for (const entry of entries) {
        if (!entry) continue;
        const { body, path } = entry.data as { body: string; path: string };
        store.set({ id: entry.id, data: { ...entry.data, body: resolveLinks(body, path, addresses) } });
      }

      logger.info(`Loaded entries from R2`);
    },
  };
}
