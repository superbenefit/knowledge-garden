import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkObsidian from "remark-obsidian";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeCallouts from "rehype-callouts";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";

export interface Heading {
  depth: number;
  slug: string;
  text: string;
}

interface HtmlNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  value?: string;
  children?: HtmlNode[];
}

/** The text a reader sees in a node, with entities such as &amp; decoded */
function textOf(node: HtmlNode): string {
  return node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("");
}

/** Extract h2/h3 headings with IDs from rendered HTML (for table of contents) */
export function extractHeadings(html: string): Heading[] {
  const headings: Heading[] = [];
  const visit = (node: HtmlNode) => {
    const id = node.properties?.id;
    if (node.tagName === "h2" || node.tagName === "h3") {
      const text = textOf(node).trim();
      if (typeof id === "string" && id && text) headings.push({ depth: Number(node.tagName[1]), slug: id, text });
    }
    node.children?.forEach(visit);
  };
  visit(unified().use(rehypeRaw).runSync({ type: "root", children: [{ type: "raw", value: html }] }) as HtmlNode);
  return headings;
}

export async function renderMarkdown(content: string): Promise<string> {
  const result = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkObsidian)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeCallouts)
    .use(rehypeSlug)
    .use(rehypeStringify)
    .process(content);
  return String(result);
}
