/// <reference types="vite/client" />
export async function extract(file: File, progress: (s: string) => void) {
  if (file.size > 12 * 1024 * 1024) throw Error("Choose a file smaller than 12 MB.");
  if (!file.size) throw Error("The file is empty.");
  const ext = file.name.toLowerCase().split(".").pop();
  let text = "";
  if (ext === "txt") text = await file.text();
  else if (ext === "docx") {
    const { extractRawText } = await import("mammoth");
    text = (await extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    try {
      const doc = await task.promise;
      if (doc.numPages > 150) throw Error("Split this PDF into files of up to 150 pages.");
      for (let n = 1; n <= doc.numPages; n++) {
        progress("Reading page " + n + " of " + doc.numPages);
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        text += content.items.map((item) => ("str" in item ? item.str : "")).join(" ") + "\n";
        page.cleanup();
      }
    } finally {
      await task.destroy();
    }
  } else if (["jpg", "jpeg", "webp", "png"].includes(ext ?? "")) {
    progress("Loading the English text reader…");
    const image = await createImageBitmap(file);
    const size = image.width * image.height;
    image.close();
    if (size > 20000000) throw Error("Resize the image to under 20 megapixels.");
    const { createWorker, OEM } = await import("tesseract.js");
    const worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: "/ocr/worker.min.js",
      workerBlobURL: false,
      corePath: "/ocr/tesseract-core-lstm.wasm.js",
      langPath: "/ocr",
      gzip: false,
      logger: (m) => {
        if (m.status === "recognizing text")
          progress("Reading image · " + Math.round(100 * m.progress) + "%");
      },
    });
    try {
      text = (await worker.recognize(file)).data.text;
    } finally {
      await worker.terminate();
    }
  } else throw Error("Choose a PDF, DOCX, TXT, JPG, PNG or WebP file.");
  text = text.replace(/\0/g, "").trim();
  if (!text) throw Error("No text found. For a scanned PDF, choose a clear image of a page instead.");
  if (text.length > 500000)
    throw Error("Split your document into smaller sections of up to 500,000 characters.");
  return text;
}
