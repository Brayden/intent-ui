/*
 * The product's design rules (DESIGN.md, ADR 0022): house style for everything the model builds,
 * written by the product's team. Sent as its own system block before the prompt, so it's cached
 * with the tool definitions and shared by every user of the product (ADR 0016).
 */

/** Longest design document, in characters (about 3,000 tokens). */
export const DESIGN_LIMIT = 12_000;

/**
 * The document as the model reads it: HTML comments (notes for people) removed, trailing spaces
 * and runs of blank lines collapsed. Fewer tokens, same meaning.
 */
export function normalizeDesign(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Why a document can't be saved, or null. */
export function designIssue(text: string): string | null {
  const length = normalizeDesign(text).length;
  return length > DESIGN_LIMIT ? `The design rules are ${length.toLocaleString("en")} characters; keep them under ${DESIGN_LIMIT.toLocaleString("en")}` : null;
}

/** The system block for a design document, or null when there's none. */
export function designBlock(design: string | null | undefined): string | null {
  const text = design ? normalizeDesign(design).slice(0, DESIGN_LIMIT) : "";
  if (!text) return null;
  return `# This product's design rules
The team behind this product wrote these. They take precedence over the general design guidance that follows. Lines under a heading or item marked "(rules)" always apply, even if the user asks otherwise (say so if you can't do what they asked); everything else is the product's preference, which a user's explicit request can override.

${text}`;
}
