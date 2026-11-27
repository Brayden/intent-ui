import type { HostData, HostElement } from "../../../shared/api";

const clean = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** Reads an element's content as data: a table's rows, a list's items, or its text. Live, cheap. */
export function extractHostData(element: Element): HostData {
  const table = element.matches("table") ? element : element.querySelector("table");
  if (table) {
    const headerCells = [...table.querySelectorAll("thead th")];
    const bodyRows = [...table.querySelectorAll("tbody tr")];
    const firstRow = table.querySelector("tr");
    const columns = (headerCells.length > 0 ? headerCells : [...(firstRow?.children ?? [])]).map((cell, i) => clean(cell.textContent) || `Column ${i + 1}`);
    const rows = (bodyRows.length > 0 ? bodyRows : [...table.querySelectorAll("tr")].slice(1)).map((row) =>
      Object.fromEntries([...row.children].map((cell, i) => [columns[i] ?? `Column ${i + 1}`, clean(cell.textContent)])),
    );
    return { kind: "table", columns, rows };
  }
  const list = element.matches("ul, ol") ? element : element.querySelector("ul, ol");
  if (list) return { kind: "list", items: [...list.querySelectorAll(":scope > li")].map((li) => clean(li.textContent)) };
  return { kind: "text", text: clean((element as HTMLElement).innerText ?? element.textContent).slice(0, 4000) };
}

/** How much of an element's text is sent to the model with a right-click change. */
const TEXT_LIMIT = 4000;

/** Applies `redact` to every string in the element's data. */
function redactData(data: HostData, redact: (text: string) => string): HostData {
  if (data.kind === "text") return { ...data, text: redact(data.text) };
  if (data.kind === "list") return { ...data, items: data.items.map(redact) };
  return { ...data, columns: data.columns.map(redact), rows: data.rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [redact(key), redact(value)]))) };
}

/** What the model sees of the selected element, after the host's `redact`. */
export function describeHostElement(element: Element, id: string, redact: (text: string, element: Element) => string = (text) => text): HostElement {
  const scrub = (text: string) => redact(text, element);
  return {
    id,
    tag: element.tagName.toLowerCase(),
    text: scrub(clean((element as HTMLElement).innerText ?? element.textContent).slice(0, TEXT_LIMIT)),
    data: redactData(extractHostData(element), scrub),
  };
}

/** A short label for the prompt, e.g. "table (4 rows)" or "div “Getting started…”". */
export function hostElementLabel(element: Element): string {
  const data = extractHostData(element);
  const tag = element.tagName.toLowerCase();
  if (data.kind === "table") return `Table (${data.rows.length} rows)`;
  if (data.kind === "list") return `List (${data.items.length} items)`;
  const text = data.text.slice(0, 40);
  return text ? `${tag} “${text}${data.text.length > 40 ? "…" : ""}”` : tag;
}
