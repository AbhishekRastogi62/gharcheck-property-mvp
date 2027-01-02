import { ProjectSummary } from "./ProjectRecord";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Building2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Search,
} from "lucide-react";
import { states } from "./fields";
import { match, type Property, type Listing, type Claims } from "./workspace";
import { officialSources } from "../../../shared/sources";

type ResponseData = {
  counts: Record<string, number>;
  dates: string[];
  total: number;
  results: Listing[];
  matches: number;
  more: boolean;
  live?: boolean;
  unavailable?: boolean;
};
const format = (n: number) => n.toLocaleString("en-IN");
const endpoint = "/.netlify/functions/registry?";
async function request(params: URLSearchParams, signal: AbortSignal) {
  const res = await fetch(endpoint + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
  });
  if (!res.ok) throw Error();
  const data = (await res.json()) as ResponseData;
  if (!Array.isArray(data.results)) throw Error();
  return data;
}

export function Registry({ saved, save }: { saved: Property[]; save: (r: Listing) => void }) {
  const [data, set] = useState<ResponseData>();
  const [q, query] = useState("");
  const [state, select] = useState("");
  const [suggestions, showSuggestions] = useState(false);
  const [busy, loading] = useState(true);
  const [failed, fail] = useState(false);
  const [last, setSearch] = useState({ state: "", q: "", page: 1, live: false, overview: true });
  function submit(params: typeof last) {
    loading(true);
    setSearch(params);
  }
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    loading(true);
    fail(false);
    const params = new URLSearchParams({
      state: last.state,
      q: last.q,
      page: String(last.page),
      live: last.live ? "1" : "0",
    });
    if (last.overview) params.set("overview", "1");
    request(params, controller.signal)
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) loading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [last]);
  // Keep the submit button for immediate searches and one-character IDs.
  useEffect(() => {
    const value = q.trim();
    if (value === last.q && state === last.state) return;
    if (value.length === 1) return;
    const timer = window.setTimeout(
      () => submit({ q: value, state, page: 1, live: state === "Maharashtra", overview: !value && !state }),
      state === "Maharashtra" ? 900 : 360,
    );
    return () => window.clearTimeout(timer);
  }, [q, state, last]);
  const authority = officialSources(state).state;
  const indexed = state ? (data?.counts[state] ?? 0) : (data?.total ?? 0);
  const run = () => submit({ q: q.trim(), state, page: 1, live: state === "Maharashtra", overview: false });
  const displayed = last.overview ? data?.results.slice(0, 4) : data?.results;
  return (
    <>
      <section className="hero">
        <div className="date">
          <Landmark />
          India · RERA directory
        </div>
        <h1>Find a RERA project</h1>
        <p>
          Type a project, promoter or registration number to see developer history, complaints and status
          flags.
        </p>
        <form
          className="finder"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) showSuggestions(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") showSuggestions(false);
          }}
          onSubmit={(e) => {
            e.preventDefault();
            showSuggestions(false);
            run();
          }}
        >
          <select
            aria-label="State or union territory"
            value={state}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All states & UTs</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            type="search"
            aria-label="Project, promoter or RERA number"
            placeholder="Search as you type…"
            autoComplete="off"
            maxLength={100}
            value={q}
            onFocus={() => showSuggestions(true)}
            onChange={(e) => {
              query(e.target.value);
              showSuggestions(true);
            }}
          />
          <button className="primary">
            <Search />
            Search
          </button>
          {suggestions && q.trim().length >= 2 && (
            <div className="suggestions" role="region" aria-label="Live project matches">
              {busy || last.q !== q.trim() || last.state !== state ? (
                <p role="status">Searching…</p>
              ) : failed ? (
                <p>Search temporarily unavailable</p>
              ) : !displayed?.length ? (
                <p>No indexed match. Check the authority portal below.</p>
              ) : (
                displayed.slice(0, 3).map((item, index) => {
                  const p = item.profile;
                  const complaints = p?.events.find((e) =>
                    ["orders", "possible", "complaints"].includes(e.code),
                  );
                  return (
                    <button
                      type="button"
                      key={item.reraNumber}
                      onClick={() => {
                        showSuggestions(false);
                        const el = document.getElementById("project-" + index);
                        const details = el?.querySelector("details");
                        if (details) {
                          details.open = true;
                          details.querySelector("summary")?.focus({ preventScroll: true });
                        }
                        el?.scrollIntoView({ block: "start" });
                      }}
                    >
                      <div>
                        <strong>{item.projectName}</strong>
                        <small>
                          {item.state} · {item.reraNumber}
                        </small>
                        <small>
                          {p?.siblings
                            ? p.siblings.total +
                              (p.siblings.total === 1
                                ? " other promoter record"
                                : " other promoter records")
                            : "Developer history unknown"}{" "}
                          ·{" "}
                          {complaints
                            ? complaints.count +
                              " " +
                              (complaints.code === "orders"
                                ? "cases with orders"
                                : complaints.code === "possible"
                                  ? "possible complaint matches"
                                  : "complaints")
                            : "Complaints unknown"}
                        </small>
                        {p?.flags.length ? (
                          <small className="concern">{p.flags[0]}</small>
                        ) : (
                          <small>
                            {p?.events.some((e) => e.code === "complete")
                              ? "Listed complete"
                              : "Completion unknown"}
                          </small>
                        )}
                      </div>
                      <span>
                        {p?.score}/100<small>Coverage</small>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </form>
        <div className="scope">
          {state === "Maharashtra"
            ? "Live search sends typed queries to MahaRERA."
            : state && !indexed
              ? "Portal only. No local index yet."
              : data
                ? format(indexed) +
                  " indexed records" +
                  (!state ? " across " + Object.keys(data.counts).length + " states" : "") +
                  ". Partial coverage."
                : "Checking coverage…"}
          {state && (
            <a href={authority.url} target="_blank" rel="noreferrer">
              {authority.name}
              <ArrowUpRight />
            </a>
          )}
        </div>
      </section>
      <section className="panel results" aria-live="polite" aria-busy={busy}>
        <div className="line">
          <h2>{last.overview ? "Explore RERA records" : last.state || "Search results"}</h2>
          {!last.overview && (
            <button
              className="text"
              onClick={() => {
                select("");
                query("");
                submit({ state: "", q: "", page: 1, live: false, overview: true });
              }}
            >
              Clear search
            </button>
          )}
        </div>
        {busy ? (
          <p role="status">Searching the registry…</p>
        ) : failed ? (
          <p role="alert">
            Search could not load.{" "}
            <button className="text" onClick={() => submit({ ...last })}>
              Retry
            </button>{" "}
            or{" "}
            <a href={authority.url} rel="noreferrer" target="_blank">
              open the authority
            </a>
            .
          </p>
        ) : (
          data && (
            <>
              {!last.overview && (
                <p role="status">
                  {format(data.matches ?? 0)} {data.live ? "MahaRERA results" : "indexed results"}
                  {last.q && " for “" + last.q + "”"}
                </p>
              )}
              {data.unavailable && (
                <p className="warning">
                  MahaRERA didn’t return a usable response. Only the limited saved index is shown.{" "}
                  <a href={officialSources("Maharashtra").state.url} target="_blank" rel="noreferrer">
                    Check the portal
                  </a>
                </p>
              )}
              {!last.state && last.q && (
                <button
                  className="text lookup"
                  onClick={() => {
                    select("Maharashtra");
                    query(last.q);
                    submit({ ...last, page: 1, state: "Maharashtra", live: true });
                  }}
                >
                  Also search MahaRERA live <ArrowRight />
                </button>
              )}
              {!displayed?.length && (
                <div className="empty">
                  <h3>
                    {last.state && !data.counts[last.state]
                      ? "Search the authority portal"
                      : "No record in these results"}
                  </h3>
                  <p>
                    Missing results do not establish registration status. Check the latest record directly.
                  </p>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    className="secondary"
                    href={officialSources(last.state).state.url}
                  >
                    Open {officialSources(last.state).state.name}
                    <ArrowUpRight />
                  </a>
                </div>
              )}
              {displayed?.map((item, index) => {
                const exists = saved.some(
                  (p) => p.listing && p.state === item.state && p.reraNumber === item.reraNumber,
                );
                return (
                  <article id={"project-" + index} key={item.state + item.reraNumber} className="hit">
                    <span className="tile">
                      <Building2 />
                    </span>
                    <div className="grow">
                      <h3>{item.projectName}</h3>
                      <small>{[item.city, item.state, item.builderName].filter(Boolean).join(" · ")}</small>
                      <a
                        href={item.source}
                        rel="noreferrer"
                        target="_blank"
                        title={"Source read " + item.asOf}
                      >
                        {item.reraNumber} <ArrowUpRight />
                      </a>
                      <ProjectSummary listing={item} />
                    </div>
                    <button className="secondary" onClick={() => save(item)}>
                      {exists ? <ArrowRight /> : <Bookmark />}
                      {exists ? "Open review" : "Save & review"}
                    </button>
                  </article>
                );
              })}
              {last.overview ? (
                <button className="text bottom" onClick={() => run()}>
                  Browse records <ArrowRight />
                </button>
              ) : (
                (last.page > 1 || data.more) && (
                  <div className="line paging">
                    <button
                      className="text"
                      disabled={last.page === 1}
                      onClick={() => {
                        submit({ ...last, page: last.page - 1 });
                        window.scrollTo(0, 0);
                      }}
                    >
                      <ChevronLeft />
                      Previous
                    </button>
                    <span>Page {last.page}</span>
                    <button
                      className="text"
                      disabled={!data.more}
                      onClick={() => {
                        submit({ ...last, page: last.page + 1 });
                        window.scrollTo(0, 0);
                      }}
                    >
                      Next
                      <ChevronRight />
                    </button>
                  </div>
                )
              )}
              <p className="footnote">
                Records retrieved{" "}
                {data.live
                  ? (displayed?.[0]?.asOf ?? new Date().toISOString().slice(0, 10))
                  : data.dates.join(" to ")}
                . Historical records may have expired or changed. Confirm the phase and current status on
                the authority website.
              </p>
            </>
          )
        )}
      </section>
      {data && (
        <details className="panel coverage">
          <summary>Index coverage by state and UT</summary>
          <p>
            Select Maharashtra above for live name or ID search. Other searches use saved authority lists.
            Portal-only entries link to the authority or national directory.
          </p>
          {states.map((s) => (
            <a
              className="jump"
              key={s}
              href={officialSources(s).state.url}
              target="_blank"
              rel="noreferrer"
            >
              {s}
              <span>{data.counts[s] ? format(data.counts[s]) + " indexed" : "Portal only"} ↗</span>
            </a>
          ))}
        </details>
      )}
    </>
  );
}

export function SellerMatch({
  listing,
  claims,
  save,
}: {
  listing: Listing;
  claims?: Claims;
  save: (v: Claims) => boolean;
}) {
  const [draft, set] = useState(claims ?? { projectName: "", builderName: "", reraNumber: "" });
  const result = match(listing, draft);
  const labels = { reraNumber: "RERA number", projectName: "Project name", builderName: "Promoter" };
  return (
    <section className="score">
      <div className="line">
        <h2>Seller details match</h2>
        <strong aria-live="polite">{result.score === null ? "—" : result.score + "%"}</strong>
      </div>
      <p>
        Enter the seller’s wording. Each available field counts equally. Differences in spelling count as a
        mismatch. This score cannot establish legitimacy or current registration.
      </p>
      <a className="text" href={listing.source} target="_blank" rel="noreferrer">
        RERA record list · {listing.asOf}
        <ArrowUpRight />
      </a>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (result.score !== null) save(draft);
        }}
      >
        {result.fields.map((k) => (
          <label key={k}>
            Seller’s {labels[k]}
            <input
              required
              maxLength={450}
              value={draft[k]}
              onChange={(e) => set({ ...draft, [k]: e.target.value })}
            />
            <small className={draft[k] && !result.matches.includes(k) ? "mismatch" : ""}>
              {draft[k] ? (result.matches.includes(k) ? "Matches" : "Differs") : "On record"} · {listing[k]}
            </small>
          </label>
        ))}
        <div className="line">
          <small>
            {result.matches.length} of {result.fields.length} fields match
          </small>
          <button disabled={result.score === null} className="primary">
            Save comparison
          </button>
        </div>
      </form>
    </section>
  );
}
