export const clean = (s) =>
  String(s ?? "")
    .replace(/<!--[\s\S]*?-->|<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d{1,6});/g, (_, x) => String.fromCodePoint(Number(x)))
    .replace(/\s+/g, " ")
    .trim();

// Only take the displayed project fields. Never evaluate scripts or follow document links.
export function parseMaha(html) {
  const rows = [];
  for (const block of html.split(/<div class="row shadow [^"]+">/).slice(1)) {
    const id = block.match(/<p class="p-0">#\s*([A-Z0-9/-]+)\s*<\/p>/i)?.[1];
    const name = clean(block.match(/<h4 class="title4">([\s\S]*?)<\/h4>/)?.[1]);
    const promoter = clean(block.match(/<p class="darkBlue bold[^"]*">([\s\S]*?)<\/p>/)?.[1]);
    const district = clean(block.match(/>District<\/div>\s*<p>(.*?)<\/p>/)?.[1]);
    if (id && /^[A-Z]+\d{6,}$/.test(id) && name && />MAHARASHTRA<\/p>/i.test(block))
      rows.push([id, name, promoter, district]);
  }
  return rows;
}
export function parseKA(html) {
  const rows = [];
  for (const part of html.split("applicationNameList2").slice(1)) {
    const matches = Array.from(part.matchAll(/\.push\('([^\n\r]*)'\);/g), (m) =>
      clean(m[1].replace(/\\'/g, "'")),
    );
    if (/^PRM\/KA\/RERA\/[\d/]+PR\/\d+\/\d+$/i.test(matches[0]) && matches[1])
      rows.push(matches.slice(0, 3));
  }
  return rows;
}
export function parseUP(html) {
  const rows = [];
  for (const block of html.split('_lblRegistrationNo">').slice(1)) {
    const field = (name) => clean(block.match(new RegExp("_lbl" + name + '">([\\s\\S]*?)</span>'))?.[1]);
    const id = clean(block.split("<")[0]);
    if (/^UPRERAPRJ\d+(?:\/\d+\/\d+)?$/i.test(id))
      rows.push([
        id,
        field("ProjectName"),
        field("Promoter").replace(/^Promoter\s*/i, ""),
        field("District"),
        field("ProjectType"),
      ]);
  }
  return rows;
}
export function parseRows(html, key) {
  const rows = [];
  for (const row of html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? []) {
    const col = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), (m) => clean(m[1]));
    if (col.length < 4) continue;
    const [a, b, c, d, e, f, g, h] = col;
    if (key === "aslist" && /^RERAA /i.test(b) && b === c) rows.push([b, e, f, h]);
    if (key === "cglist" && /PCGRERA\d+/i.test(c) && !/expired|revoked|suspend|cancel/i.test(col[12]))
      rows.push([c.match(/PCGRERA\d+/i)[0], b, e, g, f]);
    if (
      key.startsWith("hr") &&
      /^\d+$/.test(a) &&
      /\d/.test(b) &&
      !/lapsed|revoked|suspend|cancel|withdraw|expired/i.test(b) &&
      /RERA/i.test(c)
    )
      rows.push([b.split(/\s+dated\s+/i)[0], d, e, g]);
    if (key === "biharlist" && /^BRERAP\w+/i.test(b)) rows.push([b, a, c]);
    if (key.startsWith("layout") || key.startsWith("building")) {
      const id = b.match(/TN\/\d+\/(?:Layout|Building)\/\d+\/\d{4}/i)?.[0];
      const name = d.match(/project name\s*[:\-]?\s*[“"‘']([^”"’']{2,110})[”"’']/i)?.[1];
      if (id && name && !/lapsed|revoked|suspend|cancel|withdraw|expired/i.test(h))
        rows.push([id, name, "", "", key.startsWith("layout") ? "Layout" : "Building"]);
    }
  }
  return rows;
}
