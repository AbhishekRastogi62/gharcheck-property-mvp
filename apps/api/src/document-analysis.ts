import { createWorker } from "tesseract.js";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";

const glossary: Array<{ term: string; explanation: string; patterns: RegExp[] }> = [
  { term: "Encumbrance", explanation: "A legal or financial claim attached to the property, such as a mortgage, lien, or court restriction. Check the relevant records and dates.", patterns: [/\bencumbrance(?:s|d)?\b/i] },
  { term: "Mutation", explanation: "An update to a revenue or municipal record after a transfer. It is not, by itself, proof of ownership or a replacement for the registered deed.", patterns: [/\bmutation\b/i] },
  { term: "Indemnity", explanation: "A promise to cover specified loss or claims. Read who gives it, what it covers, and any limits or exclusions.", patterns: [/\bindemn(?:ity|ify)\b/i] },
  { term: "Easement", explanation: "A legal right to use part of another property, commonly for access, drainage, or utilities. Confirm its scope and location.", patterns: [/\beasement\b/i] },
  { term: "Power of attorney", explanation: "Authority granted to someone to act for another person. Verify who granted it, its scope, validity, and whether the required registration is present.", patterns: [/\bpower of attorney\b|\bPOA\b/i] },
  { term: "Undivided share", explanation: "A percentage or fraction of land shared among owners. Check that the stated share matches the sale deed and project documents.", patterns: [/\bundivided share\b|\bUDS\b/i] },
  { term: "Carpet area", explanation: "The usable floor area inside the home, as defined by RERA. Compare it with the agreement and the area being advertised.", patterns: [/\bcarpet area\b/i] },
  { term: "Completion certificate", explanation: "A certificate from the competent authority that construction was completed according to the approved plan and applicable requirements.", patterns: [/\bcompletion certificate\b|\boccupancy certificate\b/i] },
  { term: "Schedule of property", explanation: "The legal description identifying the property, often including boundaries, survey numbers, area, and location. Match it across every document.", patterns: [/\bschedule of (?:the )?property\b/i] },
  { term: "Charge or mortgage", explanation: "A lender may have a secured interest in the property. Ask for official release or no-dues evidence and verify it with the lender and registry.", patterns: [/\b(?:mortgage|charge|lien)\b/i] },
];

const riskRules: Array<{ label: string; explanation: string; pattern: RegExp }> = [
  { label: "Dispute or court restriction mentioned", explanation: "The text mentions a dispute, litigation, or stay. Confirm the case and its current status with the competent court or authority.", pattern: /\b(?:disputed|litigation|stay order|court injunction)\b/i },
  { label: "Registration wording needs checking", explanation: "The text mentions an unregistered or cancelled instrument. Ask a property lawyer to confirm what document is affected and its legal effect.", pattern: /\b(?:unregistered agreement|deed not registered|registration cancelled|cancelled deed|revoked registration)\b/i },
  { label: "Loan or security interest mentioned", explanation: "A mortgage, charge, or lien is mentioned. Confirm that any lender consent and release are genuine and current.", pattern: /\b(?:mortgage|charge|lien)\b/i },
  { label: "Third-party authority mentioned", explanation: "A power of attorney is mentioned. Verify the original instrument, its scope, the grantor, and whether it remains valid.", pattern: /\bpower of attorney\b|\bPOA\b/i },
];

export type Finding = { kind: "term" | "attention"; label: string; explanation: string; excerpt: string };

export function analyzeDocumentText(text: string): Finding[] {
  const findings: Finding[] = [];
  const excerptFor = (pattern: RegExp) => {
    const index = text.search(pattern);
    return text.slice(Math.max(0, index - 90), Math.min(text.length, index + 210)).replace(/\s+/g, " ").trim();
  };
  for (const entry of glossary) {
    const pattern = entry.patterns.find((candidate) => candidate.test(text));
    if (pattern) findings.push({ kind: "term", label: entry.term, explanation: entry.explanation, excerpt: excerptFor(pattern) });
  }
  for (const rule of riskRules) {
    if (rule.pattern.test(text)) findings.push({ kind: "attention", label: rule.label, explanation: rule.explanation, excerpt: excerptFor(rule.pattern) });
  }
  return findings;
}

export async function extractDocumentText(buffer: Buffer, ext: string): Promise<string> {
  if (ext === ".txt") return buffer.toString("utf8").replace(/\0/g, "").trim();
  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }
  if (ext === ".pdf") {
    const loadingTask = getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
    const document = await loadingTask.promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => "str" in item ? item.str : "").join(" "));
    }
    await loadingTask.destroy();
    return pages.join("\n").trim();
  }
  if ([".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
    const worker = await createWorker("eng");
    try {
      const result = await worker.recognize(buffer);
      return result.data.text.trim();
    } finally {
      await worker.terminate();
    }
  }
  throw new Error("Unsupported document format");
}
