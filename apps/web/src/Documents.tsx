import { useState } from "react";
import { ArrowRight, ChevronDown, FileText, Trash2, UploadCloud } from "lucide-react";
import { analyzeDocumentText } from "../../../shared/glossary";
import { extract } from "./reader";
import { sampleText, type Doc, type Property } from "./workspace";

export function DocumentLine({ d, open }: { d: Doc; open: () => void }) {
  return (
    <button className="documentLine" onClick={open}>
      <span className="paper">
        <FileText />
      </span>
      <span className="grow">
        <strong>{d.originalName}</strong>
        <small>
          {analyzeDocumentText(d.extractedText).length} reading notes ·{" "}
          {d.extractedText.length.toLocaleString("en-IN")} characters
        </small>
      </span>
      <ArrowRight />
    </button>
  );
}
export function Documents({
  files,
  items,
  add,
  update,
  remove,
  initial,
}: {
  files: Doc[];
  items: Property[];
  add: (d: Doc) => boolean;
  update: (d: Doc) => void;
  remove: (d: Doc) => void;
  initial: string;
}) {
  const [busy, status] = useState("");
  const [error, warn] = useState("");
  const [expanded, expand] = useState(initial);
  function store(text: string, name: string) {
    const doc = {
      propertyId: "",
      id: crypto.randomUUID(),
      originalName: name,
      createdAt: new Date().toISOString(),
      extractedText: text,
    };
    if (add(doc)) {
      expand(doc.id);
      warn("");
    }
  }
  async function read(file: File) {
    status("Reading document…");
    warn("");
    try {
      store(await extract(file, status), file.name);
    } catch (err) {
      warn(
        err instanceof Error && /^(Choose|Split|Resize|No text|The file)/.test(err.message)
          ? err.message
          : "Could not read this file. Check its format or try an unlocked copy with selectable text.",
      );
    } finally {
      status("");
    }
  }
  return (
    <>
      <section
        className="upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!busy && e.dataTransfer.files[0]) void read(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        <h2 aria-live="polite">{busy || "Drop a document here"}</h2>
        <p>Text PDF, DOCX, TXT or a page image (PNG, JPG, WebP) · Up to 12 MB</p>
        <div className="flex">
          <label className="primary">
            Choose file
            <input
              type="file"
              disabled={!!busy}
              accept=".pdf,.txt,.docx,.jpg,.jpeg,.png,.webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void read(f);
                e.target.value = "";
              }}
            />
          </label>
          <button
            className="text"
            disabled={!!busy}
            onClick={() => store(sampleText, "Example excerpt.txt")}
          >
            Try sample text <ArrowRight />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </section>
      <p className="muted">
        Only extracted text and file details are saved in this browser. Use redacted copies. English OCR and
        glossary matches may miss important wording. Check the originals, including scanned pages.
      </p>
      <h2 className="listTitle">Saved documents ({files.length})</h2>
      {!files.length && <p>No documents in this selection yet.</p>}
      {files.map((d) => {
        const findings = analyzeDocumentText(d.extractedText).sort((a, b) => a.kind.localeCompare(b.kind));
        return (
          <section className="panel file" key={d.id}>
            <button
              className="documentLine"
              aria-expanded={expanded === d.id}
              onClick={() => expand(expanded === d.id ? "" : d.id)}
            >
              <span className="paper">
                <FileText />
              </span>
              <span className="grow">
                <strong>{d.originalName}</strong>
                <small>
                  {findings.length} reading notes · {d.extractedText.length.toLocaleString("en-IN")}{" "}
                  characters
                </small>
              </span>
              <ChevronDown />
            </button>
            {expanded === d.id && (
              <>
                <div className="line">
                  <label>
                    Linked property
                    <select
                      value={d.propertyId}
                      onChange={(e) => update({ ...d, propertyId: e.target.value })}
                    >
                      <option value="">Unassigned</option>
                      {items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName}
                          {p.isDemo ? " (sample)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="text danger" onClick={() => remove(d)}>
                    <Trash2 />
                    Delete file
                  </button>
                </div>
                <details className="extracted">
                  <summary>Read extracted text</summary>
                  <pre>{d.extractedText}</pre>
                </details>
                {!findings.length && <p>No glossary terms found. This does not rule out problems.</p>}
                {findings.map((f) => (
                  <article className={f.kind} key={f.label}>
                    <small>{f.kind === "attention" ? "Review prompt" : "Glossary"}</small>
                    <h3>{f.label}</h3>
                    <p>{f.explanation}</p>
                    <blockquote>{f.excerpt}</blockquote>
                  </article>
                ))}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
