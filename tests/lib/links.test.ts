import { expect, it } from "vitest";
import { resolveLinks } from "@/lib/links";

const addresses = new Map([
  ["data/concepts/daos.md", "/tag/daos"],
  ["docs/rpp/index.md", "/docs/rpp/index"],
  ["docs/rpp/Case (one).md", "/docs/rpp/Case%20%28one%29"],
  ["attachments/map.png", "/attachments/map.png"],
  ["attachments/map.pdf", "/attachments/map.pdf"],
]);
const resolve = (body: string) => resolveLinks(body, "docs/rpp/start.md", addresses);

it.each([
  ["a path from the root", "[DAOs](data/concepts/daos.md)", "[DAOs](/tag/daos)"],
  ["a leading slash", "[DAOs](/data/concepts/daos.md)", "[DAOs](/tag/daos)"],
  ["a heading", "[DAOs](data/concepts/daos.md#history)", "[DAOs](/tag/daos#history)"],
  ["a path from the page", "[Home](index.md), [DAOs](../../data/concepts/daos.md)", "[Home](/docs/rpp/index), [DAOs](/tag/daos)"],
  ["a folder", "[Home](docs/rpp/)", "[Home](/docs/rpp/index)"],
  ["an encoded name", "[One](Case%20%28one%29.md)", "[One](/docs/rpp/Case%20%28one%29)"],
  ["a picture", "![Map](attachments/map.png)", "![Map](/attachments/map.png)"],
  ["a file shown as a picture", "![Map](attachments/map.pdf)", "[Map](/attachments/map.pdf)"],
  ["a picture in a link", "[![Map](attachments/map.png)](data/concepts/daos.md)", "[![Map](/attachments/map.png)](/tag/daos)"],
  ["a link in a table", "| A |\n| - |\n| [*D*](data/concepts/daos.md) |", "| A |\n| - |\n| [*D*](/tag/daos) |"],
])("points %s at the site", (_, body, result) => {
  expect(resolve(body)).toBe(result);
});

it("keeps the text of a link to a page the site doesn't have", () => {
  expect(resolve("See [the **draft**](drafts/plan.md) and ![a map](attachments/no.png).")).toBe("See the **draft** and a map.");
});

it("leaves other addresses and code alone", () => {
  const body = "[Web](https://a.test/data/x.md) [Mail](mailto:a@a.test) [Up](#top) `[a](data/concepts/daos.md)`\n\n    [a](data/concepts/daos.md)";
  expect(resolve(body)).toBe(body);
});
