import { ProjectRecord } from "./ProjectRecord";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  MapPin,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { emptyForm, states, checklistItems } from "./fields";
import { lookup, type Place } from "./places";
import { SellerMatch } from "./Registry";
import { officialSources } from "../../../shared/sources";
import {
  match,
  count,
  download,
  newCase,
  report,
  sections,
  statuses,
  type Property,
  type Doc,
  type Note,
} from "./workspace";

export function Editor({
  property,
  save,
  close,
}: {
  property?: Property;
  save: (p: Property) => void;
  close: () => void;
}) {
  const [fields, set] = useState<typeof emptyForm>(property ?? emptyForm);
  const [searching, busy] = useState(false);
  const [message, say] = useState("");
  const [places, results] = useState<Place[]>([]);
  const [q, query] = useState("");
  const [error, warn] = useState("");
  const field = (key: keyof typeof emptyForm) => ({
    value: fields[key],
    maxLength: 240,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      set({ ...fields, [key]: e.target.value }),
  });
  async function find(e: FormEvent) {
    e.preventDefault();
    busy(true);
    say("");
    results([]);
    try {
      const list = await lookup(q);
      results(list);
      if (!list.length) say("No results. Try another place or enter details below.");
    } catch (err) {
      say((err as Error).message);
    } finally {
      busy(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const values = { ...emptyForm };
    for (const k of Object.keys(emptyForm) as (keyof typeof emptyForm)[]) {
      values[k] = fields[k].trim();
      if (!values[k] && !["reraNumber", "surveyNumber"].includes(k))
        return warn("Fill in all required details, including a state or union territory.");
    }
    save(property ? { ...property, ...values } : newCase(values));
  }
  return (
    <>
      <div className="line">
        <h2 id="dialog-title">{property ? "Edit property" : "Add a property"}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      <form className="location" onSubmit={find}>
        <label htmlFor="place">Find a locality (optional)</label>
        <div className="flex">
          <input
            id="place"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              results([]);
              say("");
            }}
            placeholder="Area or city in India"
            minLength={3}
            maxLength={100}
            required
            disabled={searching}
          />
          <button className="secondary" disabled={searching}>
            <Search />
            {searching ? "Finding…" : "Search"}
          </button>
        </div>
        <small>
          Only this search goes to{" "}
          <a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </a>
          .
        </small>
        <div role="status">{message}</div>
        {places.map((p) => (
          <button
            type="button"
            className="place"
            key={p.osm_type + p.osm_id}
            onClick={() => {
              const a = p.address;
              set({
                ...fields,
                address: p.display_name.slice(0, 240),
                city: a.city || a.town || a.village || p.display_name.split(",")[0],
                state: states.find((s) => s === a.state) ?? "",
              });
              results([]);
              say("Check the city, state and locality below.");
            }}
          >
            <MapPin />
            {p.display_name}
          </button>
        ))}
      </form>
      <form onSubmit={submit}>
        <div className="fields">
          <label>
            Property name
            <input required placeholder="Project or plot name" {...field("projectName")} />
          </label>
          <label>
            Property type
            <select {...field("propertyType")}>
              {["Apartment", "Villa / house", "Plot", "Commercial", "Other"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Builder or seller
            <input required {...field("builderName")} />
          </label>
          <label>
            City or district
            <input required {...field("city")} />
          </label>
          <label>
            State or UT
            <select required {...field("state")}>
              <option value="">Select state or UT</option>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Address or locality
            <input required {...field("address")} />
          </label>
          <label>
            RERA number (optional)
            <input {...field("reraNumber")} />
          </label>
          <label>
            Survey or plot no. (optional)
            <input {...field("surveyNumber")} />
          </label>
        </div>
        <p className="muted">
          {property
            ? "Existing notes and checklist ticks remain. Recheck them if details change."
            : "Details stay in this browser. Avoid sensitive information."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="end">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary">{property ? "Save changes" : "Save property"}</button>
        </div>
      </form>
    </>
  );
}

function NoteRow({ index, note, save }: { index: number; note?: Note; save: (n: Note) => boolean }) {
  const [error, warn] = useState("");
  return (
    <details className="note">
      <summary>
        <span>{sections[index]}</span>
        <small className={note?.status}>{note ? statuses[note.status] : "Add note"}</small>
        <ChevronDown />
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const summary = String(data.get("summary")).trim();
          const sourceUrl = String(data.get("url")).trim();
          if (summary.length < 5) return warn("Write at least five characters.");
          if (sourceUrl && (!URL.canParse(sourceUrl) || !/^https?:\/\//i.test(sourceUrl)))
            return warn("Enter a web link beginning with https:// or http://.");
          warn("");
          if (
            save({
              summary,
              sourceUrl,
              status: data.get("status") as Note["status"],
              checkedAt: new Date().toISOString(),
            })
          )
            e.currentTarget.closest("details")!.open = false;
        }}
      >
        <label>
          Comparison result
          <select name="status" defaultValue={note?.status ?? "needs_review"}>
            {Object.entries(statuses).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          What did you find?
          <textarea
            name="summary"
            required
            minLength={5}
            maxLength={1000}
            defaultValue={note?.summary}
            placeholder="Record the field, source and any differences."
          />
        </label>
        <label>
          Source URL (optional)
          <input type="url" name="url" maxLength={2000} defaultValue={note?.sourceUrl ?? ""} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="line">
          <small>{note && "Saved " + new Date(note.checkedAt).toLocaleDateString("en-IN")}</small>
          <button className="primary">
            <Check />
            Save note
          </button>
        </div>
      </form>
    </details>
  );
}

export function CasePage({
  p,
  docs,
  update,
  edit,
  remove,
}: {
  p: Property;
  docs: Doc[];
  update: (next: Property) => boolean;
  edit: () => void;
  remove: () => void;
}) {
  const { state, directory } = officialSources(p.state);
  return (
    <>
      <a className="text" href="#properties">
        <ArrowLeft />
        All properties
      </a>
      <div className="pagehead">
        <div>
          <h1>{p.projectName}</h1>
          <p>
            {[p.propertyType, p.city, p.state].filter(Boolean).join(" · ")}{" "}
            {p.isDemo && "· Fictional sample"}
          </p>
        </div>
        <div className="flex">
          {!p.listing && (
            <button className="secondary" onClick={edit}>
              <Pencil />
              Edit
            </button>
          )}
          <button className="primary" onClick={() => download(report(p, docs), "GharCheck-review.txt")}>
            <Download />
            Download report
          </button>
        </div>
      </div>
      <div className="columns">
        <section className="panel">
          {p.listing && <ProjectRecord listing={p.listing} />}
          {p.listing && (
            <SellerMatch
              listing={p.listing}
              claims={p.claims}
              save={(claims) => update({ ...p, claims })}
            />
          )}
          <h2>Record comparisons</h2>
          <p>
            Compare the seller’s details with the original records. Each result is your own observation.
          </p>
          <div className="flex source">
            <a className="secondary" target="_blank" rel="noreferrer" href={state.url}>
              {state.name}
              <ArrowUpRight />
            </a>
            {directory.url !== state.url && (
              <a className="text" href={directory.url} target="_blank" rel="noreferrer">
                All authorities <ArrowUpRight />
              </a>
            )}
          </div>
          {sections.map((_, i) => (
            <NoteRow
              key={i}
              index={i}
              note={p.notes[i]}
              save={(n) => update({ ...p, notes: { ...p.notes, [i]: n } })}
            />
          ))}
        </section>
        <aside className="panel">
          <h2>Property details</h2>
          <dl>
            {[
              ["Builder or seller", p.builderName],
              ["Locality", p.address],
              ["RERA number", p.reraNumber],
              ["Survey or plot", p.surveyNumber],
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value || "Not provided"}</dd>
              </div>
            ))}
          </dl>
          <a className="jump" href="#checklist">
            Buyer checklist <span>{count(p.progress)} / 8 →</span>
          </a>
          <a className="jump" href="#documents">
            Documents <span>{docs.filter((d) => d.propertyId === p.id).length} →</span>
          </a>
          <button className="text danger" onClick={remove}>
            <Trash2 />
            Delete property
          </button>
        </aside>
      </div>
    </>
  );
}

export function Compare({ items }: { items: Property[] }) {
  const [left, setLeft] = useState(items[0].id);
  const [right, setRight] = useState(items[1].id);
  const pair = [left, right].map((id) => items.find((p) => p.id === id)!);
  const rows: [string, (p: Property) => string][] = [
    ["Record coverage", (p) => (p.listing?.profile ? p.listing.profile.score + "/100" : "Unknown")],
    ["Flags", (p) => p.listing?.profile?.flags.join(" · ") || "Check the authority"],
    ["Type", (p) => p.propertyType],
    ["Location", (p) => [p.address, p.city, p.state].filter(Boolean).join(", ")],
    ["Builder or seller", (p) => p.builderName],
    ["RERA number", (p) => p.reraNumber],
    ["Survey or plot", (p) => p.surveyNumber],
    [
      "Seller details matched",
      (p) => (p.listing && p.claims ? match(p.listing, p.claims).score + "%" : "No comparison"),
    ],
    ["Checklist", (p) => count(p.progress) + " / " + checklistItems.length],
    ...sections.map((s, i): [string, (p: Property) => string] => [
      s,
      (p) => (p.notes[i] ? statuses[p.notes[i].status] + " · " + p.notes[i].summary : "No note"),
    ]),
  ];
  return (
    <>
      <a className="text" href="#properties">
        <ArrowLeft />
        All properties
      </a>
      <div className="pagehead">
        <h1>Compare properties</h1>
      </div>
      <section className="panel comparison">
        <div className="compareRow">
          <strong>Property</strong>
          {pair.map((p, i) => (
            <select
              key={i}
              aria-label={i ? "Second property" : "First property"}
              value={p.id}
              onChange={(e) => (i ? setRight : setLeft)(e.target.value)}
            >
              {items.map((item) => (
                <option value={item.id} key={item.id} disabled={item.id === pair[1 - i].id}>
                  {item.projectName}
                  {item.isDemo ? " (sample)" : ""}
                </option>
              ))}
            </select>
          ))}
        </div>
        {rows.map(([name, get]) => (
          <div className="compareRow" key={name}>
            <strong>{name}</strong>
            {pair.map((p) => (
              <span key={p.id}>{get(p) || "Missing"}</span>
            ))}
          </div>
        ))}
      </section>
    </>
  );
}
