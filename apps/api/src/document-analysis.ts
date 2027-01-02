import { createWorker } from "tesseract.js";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";

export { analyzeDocumentText, type Finding } from "../../../shared/glossary.js";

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
