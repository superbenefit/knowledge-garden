import { posix } from "node:path";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

interface Node {
  type: string;
  url?: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: Node[];
}

const parser = unified().use(remarkParse).use(remarkGfm);

/** Links that already have an address of their own: https:, mailto:, //host and #heading */
const OWN_ADDRESS = /^([a-z][a-z\d+.-]*:|\/\/|#)/i;

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The address of the file a link names, from the knowledge base's root or else from the page's folder */
function find(url: string, page: string, addresses: Map<string, string>): string | undefined {
  const [file = "", ...heading] = url.split("#");
  const name = decode(file);
  for (const folder of ["/", posix.join("/", posix.dirname(page))]) {
    const path = posix.join(folder, name).replace(/^\/|\/$/g, "");
    const address = [path, `${path}.md`, `${path}/index.md`].map((p) => addresses.get(p)).find(Boolean);
    if (address) return [address, ...heading].join("#");
  }
  return undefined;
}

/**
 * Points a page's links at the site. The knowledge base links to files by their path, such as
 * `data/concepts/daos.md`; `addresses` gives the address of each file the site has. A link to a file
 * it doesn't have, such as an unpublished page, becomes plain text.
 */
export function resolveLinks(body: string, page: string, addresses: Map<string, string>): string {
  const edits: Array<{ from: number; to: number; text: string }> = [];

  const visit = (node: Node) => {
    const from = node.position?.start.offset;
    const to = node.position?.end.offset;
    if ((node.type === "link" || node.type === "image") && node.url && !OWN_ADDRESS.test(node.url) && from != null && to != null) {
      // [label](target) or ![label](target): the label stays as it is written
      const target = body.lastIndexOf("](", to - 1);
      const address = find(node.url, page, addresses);
      const open = node.type === "image" ? 2 : 1;
      const picture = node.type === "image" && /^\/attachments\/.*\.(avif|gif|jpe?g|png|svg|webp)$/i.test(address ?? "");
      edits.push({ from, to: from + open, text: address ? (picture ? "![" : "[") : "" });
      edits.push({ from: target, to, text: address ? `](${address})` : "" });
    }
    node.children?.forEach(visit);
  };
  visit(parser.parse(body) as Node);

  return edits
    .sort((a, b) => b.from - a.from)
    .reduce((text, edit) => text.slice(0, edit.from) + edit.text + text.slice(edit.to), body);
}
