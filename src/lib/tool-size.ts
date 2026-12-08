/**
 * The size code that names a tool in carts, orders, quotations and invoices (next to its SKU code):
 *
 *   3D*2Z*26H*66L*6D2          D diameter, Z flutes, H flute length, L overall length, D2 shank diameter
 *   1D*2Z*1H*35H1*50L*4D2      H1 effective length (long neck tools)
 *   8D*0.5R*2Z*16H*60L*8D2     R corner radius
 *
 * Z is read from the product title, which starts with it ("2 Flutes Solid Carbide Drill 5xD").
 * Missing values are left out; an item without a diameter (blades, parts) keeps its title.
 */
export interface ToolDimensions {
  diameter?: number | string | null;
  flute_length?: number | string | null;
  overall_length?: number | string | null;
  shank_diameter?: number | string | null;
  specifications?: Record<string, unknown> | null;
}

const EFFECTIVE_LENGTH = /^h1$|effective/i;
const CORNER_RADIUS = /radius/i;
const SIZE_CODE = /^[\d.]+D(\*|$)/;

/** "3.0R", "35mm", 6 -> number; blank, zero or not a size -> null. */
function size(value: unknown): number | null {
  const n = parseFloat(String(value ?? ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function spec(specs: Record<string, unknown> | null | undefined, name: RegExp): unknown {
  return Object.entries(specs ?? {}).find(([key]) => name.test(key.trim()))?.[1];
}

export function toolSize(tool: ToolDimensions | null | undefined, title: string): string {
  if (!tool || size(tool.diameter) === null) return title;
  const parts: [unknown, string][] = [
    [tool.diameter, "D"],
    [spec(tool.specifications, CORNER_RADIUS), "R"],
    [/(\d+)\s*-?\s*flutes?\b/i.exec(title)?.[1], "Z"],
    [tool.flute_length, "H"],
    [spec(tool.specifications, EFFECTIVE_LENGTH), "H1"],
    [tool.overall_length, "L"],
    [tool.shank_diameter, "D2"],
  ];
  return parts.flatMap(([value, unit]) => (size(value) === null ? [] : `${size(value)}${unit}`)).join("*");
}

/** Name of a saved cart or order line. Lines saved with the product title get their code from the sizes stored with them. */
export function itemSize(name: string, specs: Record<string, unknown> | null | undefined): string {
  if (SIZE_CODE.test(name)) return name;
  return toolSize(
    {
      diameter: spec(specs, /^dia \(d\)$/i) as string,
      flute_length: spec(specs, /^flute length/i) as string,
      overall_length: spec(specs, /^overall length/i) as string,
      shank_diameter: spec(specs, /^shank dia/i) as string,
      specifications: specs,
    },
    name
  );
}

/** Column heading for an extra SKU column: the effective length carries its drawing letter like the other sizes. */
export function specLabel(key: string): string {
  return /effective/i.test(key) && !/h1/i.test(key) ? `${key} (H1)` : key;
}

/** For PDFs, whose narrow item column would cut a long code anywhere (with a hyphen): breaks it after a "*" instead. */
export function wrapSizeCode(text: string, maxChars = 20): string {
  if (!SIZE_CODE.test(text) || text.length <= maxChars) return text;
  const lines = [""];
  for (const part of text.split(/(?<=\*)/)) {
    if ((lines[lines.length - 1] + part).length > maxChars) lines.push("");
    lines[lines.length - 1] += part;
  }
  return lines.join("\n");
}
