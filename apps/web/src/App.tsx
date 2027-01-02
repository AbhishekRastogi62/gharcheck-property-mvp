import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Files,
  House,
  LandPlot,
  LayoutGrid,
  LockKeyhole,
  Search,
  X,
} from "lucide-react";
import { Registry } from "./Registry";
import { checklistItems } from "./fields";
import {
  load,
  persist,
  key,
  newCase,
  type Listing,
  removeCases,
  blank,
  count,
  type Workspace,
  type Property,
  type Doc,
} from "./workspace";
import { CasePage, Compare, Editor } from "./Cases";
import { Documents, DocumentLine } from "./Documents";
import { reraDirectoryUrl } from "../../../shared/sources";

const navigation = [
  ["home", "RERA search", LayoutGrid],
  ["properties", "Shortlist", Building2],
  ["documents", "Documents", Files],
  ["checklist", "Checklist", ClipboardCheck],
] as const;
const short = [
  "Check RERA registration",
  "Match the promoter’s name",
  "Confirm phase and validity",
  "Compare land records",
  "Review title and loans",
  "Check plans and permissions",
  "Read agreement terms",
  "Look up complaints",
];
type Modal = "edit" | "privacy" | null;
const route = () => location.hash.slice(1) || "home";
function Dialog({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}>
      {children}
    </dialog>
  );
}

function init() {
  try {
    return load(localStorage);
  } catch {
    return null;
  }
}
export default function App() {
  const [data, setData] = useState(init);
  if (!data)
    return (
      <main>
        <h1>Workspace unavailable</h1>
        <p>
          Browser storage is blocked or saved entries could not be read. Enable site storage or check your
          browser data. No records were overwritten.
        </p>
      </main>
    );
  return <Desk data={data} setData={setData} />;
}
function Desk({ data, setData }: { data: Workspace; setData: (w: Workspace) => void }) {
  const { properties, docs, active } = data;
  const current = properties.find((p) => p.id === active);
  const progress = current?.progress ?? data.general;
  const total = count(progress);
  const [path, navigate] = useState(route);
  const [page, id] = path.split("/");
  const selected = page === "review" ? properties.find((p) => p.id === id) : undefined;
  const [modal, show] = useState<Modal>(null);
  const [error, warn] = useState("");
  const [filter, search] = useState("");
  const [notice, say] = useState("");
  const [viewDoc, view] = useState("");
  const latest = useRef(data);
  const revision = useRef<string | null>(null);
  const changed = useRef(false);
  function commit(next: Workspace, msg = "") {
    try {
      if (changed.current || localStorage.getItem(key) !== revision.current) {
        changed.current = true;
        throw Error("refresh");
      }
      persist(localStorage, next);
      revision.current = localStorage.getItem(key);
      latest.current = next;
      setData(next);
      warn("");
      say(msg);
      return true;
    } catch {
      warn(
        changed.current
          ? "This workspace changed in another tab. Reload before editing."
          : "Could not save. Check browser storage or free space by removing a document.",
      );
      return false;
    }
  }
  useEffect(() => {
    function move() {
      navigate(route());
      show(null);
      search("");
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", move);
    try {
      revision.current = localStorage.getItem(key);
      if (!revision.current) commit(data);
    } catch {
      warn("Enable browser storage to save changes.");
    }
    return () => window.removeEventListener("hashchange", move);
  }, []);
  useEffect(() => {
    if (selected && selected.id !== active) commit({ ...data, active: selected.id });
  }, [selected, active]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(""), 2900);
    return () => clearTimeout(timer);
  }, [notice]);
  const saveProperty = (p: Property, msg = "") =>
    commit({ ...data, properties: properties.map((item) => (item.id === p.id ? p : item)) }, msg);
  function choose(value: string) {
    view("");
    commit({ ...data, active: value });
  }
  function openDoc(d: Doc) {
    choose(d.propertyId);
    view(d.id);
    location.hash = "documents";
  }
  function addDoc(doc: Doc) {
    const state = latest.current;
    if (!state.properties.some((p) => p.id === active) && active) {
      warn("Property removed. Choose another property and retry.");
      return false;
    }
    return commit(
      { ...state, active, docs: [{ ...doc, propertyId: active }, ...state.docs] },
      "Document saved",
    );
  }
  function remove(ids: string[]) {
    if (
      !window.confirm(
        "Delete the selected properties, their notes, checklist progress and linked documents from this browser? This cannot be undone.",
      )
    )
      return;
    if (commit(removeCases(data, ids), "Properties removed")) {
      show(null);
      location.hash = "properties";
    }
  }
  const matches = properties.filter((p) =>
    [p.projectName, p.city, p.address, p.builderName, p.reraNumber, p.surveyNumber, p.state, p.propertyType]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const home = page === "home";
  const samples = properties.filter((p) => p.isDemo);
  const activeTab = selected || page === "compare" ? "properties" : page;
  function shortlist(listing: Listing) {
    const existing = properties.find(
      (p) => p.listing && p.state === listing.state && p.reraNumber === listing.reraNumber,
    );
    if (existing) {
      if (
        !saveProperty({
          ...existing,
          listing,
          projectName: listing.projectName,
          builderName: listing.builderName,
          city: listing.city,
          propertyType: listing.propertyType,
        })
      )
        return;
      location.hash = "review/" + existing.id;
      return;
    }
    const { projectName, city, state, reraNumber, propertyType, builderName } = listing;
    const p = {
      ...newCase({
        projectName,
        city,
        state,
        reraNumber,
        propertyType,
        builderName,
        address: "",
        surveyNumber: "",
      }),
      listing,
    };
    if (commit({ ...data, active: p.id, properties: [p, ...properties] }, "Saved to shortlist"))
      location.hash = "review/" + p.id;
  }
  const add = (
    <a className="primary" href="#home">
      <Search />
      Find a project
    </a>
  );
  const selector = (
    <select
      className="selector"
      value={active}
      aria-label="Selected property"
      onChange={(e) => choose(e.target.value)}
    >
      <option value="">{page === "documents" ? "Unassigned documents" : "General checklist"}</option>
      {properties.map((p) => (
        <option value={p.id} key={p.id}>
          {p.projectName}
          {p.isDemo ? " (sample)" : ""}
        </option>
      ))}
    </select>
  );
  const checklist = (
    <>
      <div className="line progressLabel">
        <strong>{total} of 8 complete</strong>
        <span>{Math.round((total / 8) * 100)}%</span>
      </div>
      <progress max={8} value={total} aria-label="Checklist progress" />
      {checklistItems.slice(0, home ? 4 : 8).map((item, i) => (
        <label key={item} className="task">
          <input
            type="checkbox"
            checked={progress[i]}
            onChange={() => {
              const next = progress.map((b, j) => (i === j ? !b : b));
              if (current) saveProperty({ ...current, progress: next });
              else commit({ ...data, general: next });
            }}
          />
          <span>
            {short[i]}
            {!home && <small>{item}</small>}
          </span>
        </label>
      ))}
      {home ? (
        <a className="text bottom" href="#checklist">
          View full checklist <ArrowRight />
        </a>
      ) : null}
    </>
  );
  const list = (
    <section className="panel shortlist">
      <div className="line">
        <h2>
          {home ? "My properties" : "Saved properties"} <span className="number">{properties.length}</span>
        </h2>
        {properties.length > 1 && (
          <a className="text" href="#compare">
            <ArrowLeftRight />
            Compare
          </a>
        )}
      </div>
      {!home && (
        <label className="search">
          <Search />
          <input
            aria-label="Search saved properties"
            type="search"
            placeholder="Search name, builder, city or RERA number"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      {(home ? properties.slice(0, 3) : matches).map((p) => {
        const Icon =
          p.propertyType === "Apartment" ? Building2 : p.propertyType === "Plot" ? LandPlot : House;
        return (
          <a key={p.id} className="property" href={"#review/" + p.id}>
            <span className={"tile " + (Icon === House ? "clay" : "")}>
              <Icon />
            </span>
            <span className="grow">
              <strong>
                {p.projectName} {!p.listing && <em>Personal entry</em>}
              </strong>
              <small>{[p.city, p.state, p.reraNumber].filter(Boolean).join(" · ")}</small>
            </span>
            <span className="meter">
              <small>{count(p.progress)}/8 checks</small>
              <progress max={8} value={count(p.progress)} aria-label={p.projectName + " checks"} />
            </span>
            <ChevronRight />
          </a>
        );
      })}
      {!matches.length && (
        <div className="empty">
          <h3>{properties.length ? "No matches" : "Start your shortlist"}</h3>
          <p>
            {properties.length
              ? "Try another location or property name."
              : "Search for a RERA project and choose Save & review to track it here."}
          </p>
          {!properties.length && add}
        </div>
      )}
      {home && properties.length > 0 && (
        <a href="#properties" className="text bottom">
          View all properties <ArrowRight />
        </a>
      )}
      {!home && samples.length > 0 && (
        <button className="text bottom" onClick={() => remove(samples.map((p) => p.id))}>
          Remove sample properties
        </button>
      )}
    </section>
  );
  const alert = error && (
    <div role="alert" className="alert">
      {error}
      <button className="icon" aria-label="Dismiss" onClick={() => warn("")}>
        <X />
      </button>
    </div>
  );
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#home">
            <img src="/mark.svg" alt="" />
            GharCheck
          </a>
          <nav>
            {navigation.map(([link, name, Icon]) => (
              <a key={link} href={"#" + link} aria-current={activeTab === link ? "page" : undefined}>
                <Icon />
                {name}
              </a>
            ))}
          </nav>
          <button className="privacy" onClick={() => show("privacy")}>
            <LockKeyhole />
            Local data
          </button>
        </div>
      </header>
      <main className="wrap">
        {!modal && alert}
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
        {home ? (
          <>
            <div className="columns dashboard">
              <div className="stack">
                <Registry save={shortlist} saved={properties} />
                {properties.length > 0 && list}
                {docs.length > 0 && (
                  <section className="panel recent">
                    <div className="line">
                      <h2>Recent documents</h2>
                      <a href="#documents" className="text">
                        View all <ArrowRight />
                      </a>
                    </div>
                    {docs.length ? (
                      docs.slice(0, 3).map((d) => <DocumentLine key={d.id} d={d} open={() => openDoc(d)} />)
                    ) : (
                      <p>
                        No documents yet. <a href="#documents">Read your first document</a>
                      </p>
                    )}
                  </section>
                )}
              </div>
              <aside className="panel check">
                <div className="line">
                  <h2>Buyer checklist</h2>
                  <ClipboardCheck />
                </div>
                {selector}
                {checklist}
              </aside>
            </div>
          </>
        ) : page === "properties" ? (
          <>
            <div className="pagehead">
              <div>
                <h1>My shortlist</h1>
                <p>Open a saved project to compare seller details or download your review.</p>
              </div>
              {add}
            </div>
            {list}
          </>
        ) : selected ? (
          <CasePage
            key={selected.id}
            p={selected}
            docs={docs}
            edit={() => show("edit")}
            update={(p) => saveProperty(p, "Review saved")}
            remove={() => remove([selected.id])}
          />
        ) : page === "compare" && properties.length >= 2 ? (
          <Compare items={properties} />
        ) : page === "documents" ? (
          <>
            <div className="pagehead">
              <div>
                <h1>Documents</h1>
                <p>Choose where to save your document before you add it.</p>
              </div>
              {selector}
            </div>
            <Documents
              initial={viewDoc}
              items={properties}
              files={docs.filter((d) => d.propertyId === active)}
              add={addDoc}
              update={(d) => {
                if (
                  commit(
                    { ...data, docs: docs.map((row) => (row.id === d.id ? d : row)), active: d.propertyId },
                    "Document moved",
                  )
                )
                  view(d.id);
              }}
              remove={(d) => {
                if (window.confirm("Delete this document and its extracted text?"))
                  commit({ ...data, docs: docs.filter((row) => row.id !== d.id) }, "File deleted");
              }}
            />
          </>
        ) : page === "checklist" ? (
          <>
            <div className="pagehead">
              <div>
                <h1>Buyer checklist</h1>
                <p>Each property has a separate checklist. Use General for independent research.</p>
              </div>
              {selector}
            </div>
            <section className="panel fullcheck">
              {checklist}
              {current && (
                <a className="text bottom" href={"#review/" + current.id}>
                  Open property review <ArrowRight />
                </a>
              )}
            </section>
          </>
        ) : (
          <>
            <h1>Review unavailable</h1>
            <a className="text" href="#home">
              Back to overview
            </a>
          </>
        )}
      </main>
      <footer className="wrap">
        <span>GharCheck organises your research. It does not verify ownership or give legal advice.</span>
        <a className="text" target="_blank" rel="noreferrer" href={reraDirectoryUrl}>
          RERA directory <ArrowUpRight />
        </a>
      </footer>
      {modal && (
        <Dialog close={() => show(null)}>
          {alert}
          {modal === "privacy" ? (
            <>
              <div className="line">
                <h2 id="dialog-title">Local data</h2>
                <button className="icon" onClick={() => show(null)} aria-label="Close">
                  <X />
                </button>
              </div>
              <p>
                Property details, notes, checklist progress and extracted text stay in this browser profile.
                Other people using this profile can read them. There is no login, encryption by GharCheck or
                cloud backup.
              </p>
              <p>
                Use fictional or redacted records. Clearing site data erases your workspace. Download a
                report from a property to keep your findings.
              </p>
              <p>
                Project queries go to the GharCheck backend as you type. Live Maharashtra searches send your
                query to MahaRERA. Optional locality searches in legacy records go to OpenStreetMap.
                Authority links open external sites.
              </p>
              {samples.length > 0 && (
                <button className="secondary" onClick={() => remove(samples.map((p) => p.id))}>
                  Remove sample properties
                </button>
              )}
              <button
                className="text danger"
                onClick={() => {
                  if (
                    window.confirm(
                      "Erase all properties, documents, notes and checklists permanently from this browser?",
                    ) &&
                    commit(
                      { properties: [], docs: [], active: "", general: blank() },
                      "Local records erased",
                    )
                  ) {
                    show(null);
                    location.hash = "home";
                  }
                }}
              >
                Erase all local records
              </button>
            </>
          ) : (
            <Editor
              property={modal === "edit" ? selected : undefined}
              close={() => show(null)}
              save={(p) => {
                if (saveProperty(p, "Changes saved")) {
                  show(null);
                  location.hash = "review/" + p.id;
                }
              }}
            />
          )}
        </Dialog>
      )}
    </>
  );
}
