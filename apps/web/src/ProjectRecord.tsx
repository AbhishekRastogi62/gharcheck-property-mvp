import { ArrowUpRight, ChevronDown, TriangleAlert } from "lucide-react";
import type { Listing } from "./workspace";
import { officialSources } from "../../../shared/sources";

const complaintPages: Record<string, string> = {
  "Uttar Pradesh": "https://www.up-rera.in/Frm_All_Complaint_Status_Page.aspx",
  Maharashtra: "https://www.maharera.maharashtra.gov.in/project-complaint-report",
  Karnataka: "https://rera.karnataka.gov.in/projectComplaintReport",
  Haryana: "https://haryanarera.gov.in/assistancecontrol/searchcaseopen",
  Chhattisgarh: "https://rera.cgstate.gov.in/ComplaintDocs_final_order_section_all.aspx",
  Bihar: "https://rera.bihar.gov.in/publicorder.aspx",
  "Tamil Nadu": "https://rera.tn.gov.in/complaints/form-mbench1/judgements",
};
const isCase = (code: string) => ["possible", "orders", "complaints"].includes(code);
const day = (date: string) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export function ProjectSummary({ listing }: { listing: Listing }) {
  const p = listing.profile;
  if (!p) return null;
  const cases = p.events.find((e) => isCase(e.code));
  const complete = p.events.some((e) => e.code === "complete");
  const status =
    p.flags[0] ??
    (complete
      ? "Listed as completed"
      : (p.events.find((e) => e.code === "applied")?.label ?? "Completion unknown"));
  return (
    <div className="preview">
      <div className="previewLine">
        <b>{p.score}/100 coverage</b>
        <span>
          {p.siblings
            ? p.siblings.total +
              (p.siblings.total === 1 ? " other promoter record" : " other promoter records")
            : "Promoter history unknown"}
        </span>
      </div>
      <div className="previewLine">
        <span className={p.flags.length ? "caution" : ""}>
          {p.flags.length > 0 && <TriangleAlert />}
          {status}
        </span>
        <span>
          {cases
            ? cases.count +
              " " +
              (cases.code === "possible"
                ? "possible complaint matches"
                : cases.code === "orders"
                  ? "cases with orders"
                  : "complaints")
            : "Complaints unknown"}
        </span>
      </div>
      <details>
        <summary>
          Project details <ChevronDown />
        </summary>
        <ProjectRecord listing={listing} />
      </details>
    </div>
  );
}

export function ProjectRecord({ listing }: { listing: Listing }) {
  const p = listing.profile;
  if (!p) return <p>Search this registration number again to update the saved project profile.</p>;
  const h = p.siblings;
  const complaints = p.events.filter((e) => isCase(e.code));
  const dates = p.events.filter((e) => !isCase(e.code));
  const row = (event: (typeof p.events)[number]) => (
    <li key={event.code + event.day}>
      <div>
        {event.count != null && <b>{event.count} </b>}
        {event.label}
        {event.day && (
          <strong>
            {event.code === "orders"
              ? "Latest order · "
              : event.code === "possible"
                ? "Latest possible filing · "
                : ""}
            {day(event.day)}
          </strong>
        )}
      </div>
      <a target="_blank" rel="noreferrer" href={event.url}>
        Source · {day(event.date)}
        <ArrowUpRight />
      </a>
    </li>
  );
  return (
    <section className="profile">
      <div className="line">
        <h2>Project record</h2>
        <strong>{p.score}/100</strong>
      </div>
      <div className="segments" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i className={i * 20 < p.score ? "filled" : ""} key={i} />
        ))}
      </div>
      <p>
        Evidence coverage only. Each available category adds 20 points, even when it raises a concern. This
        does not measure safety or legitimacy.
      </p>
      <div className="dimensions">
        {["Registration", "Promoter history", "Date", "Status", "Complaint record"].map((t) => (
          <span key={t} className={p.covered.includes(t) ? "known" : ""}>
            {p.covered.includes(t) ? "✓ " : "? "}
            {t}
          </span>
        ))}
      </div>
      {p.flags.length > 0 && (
        <div className="flagBox">
          <strong>
            <TriangleAlert />
            Check before relying on this record
          </strong>
          {p.flags.map((f) => (
            <p key={f}>{f}</p>
          ))}
        </div>
      )}
      <h3>Developer history</h3>
      <p>{listing.builderName || "Promoter name unavailable"}</p>
      {h ? (
        <>
          <div className="history">
            <div>
              <strong>{h.total}</strong>Other records
            </div>
            <div>
              <strong>{h.complete}</strong>Listed complete
            </div>
            <div>
              <strong>{h.flagged}</strong>With status flags
            </div>
          </div>
          <p>
            Same promoter name and state in this partial index. Names can coincide. Zero means no matching
            entries in the sources checked.
          </p>
          <ul>
            {h.examples.map((r) => (
              <li key={r.id}>
                <div>
                  {r.name}
                  <small>{r.id}</small>
                </div>
                <span>{r.flag ? "Review status" : r.complete ? "Listed complete" : "Status unknown"}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>No other exact promoter match in this state’s index. Track record unknown.</p>
      )}
      <h3>Completion and delays</h3>
      {!!dates.length && <ul>{dates.map(row)}</ul>}
      {!p.hasDate && <p>Completion or validity date unknown.</p>}
      {!p.hasStatus && <p>Completion status unknown.</p>}
      <p>Applications, certificate links and past dates alone cannot establish completion or delay.</p>
      <h3>Complaints and orders</h3>
      {complaints.length ? (
        <>
          <ul>{complaints.map(row)}</ul>
          {complaints.some((c) => c.code === "possible") && (
            <p>
              Only the project and promoter names matched. No registration number confirmed these filings,
              so they do not count towards coverage.
            </p>
          )}
          <p>
            Counts reflect the available report. A complaint or order does not establish misconduct. Read
            the outcome.
          </p>
        </>
      ) : (
        <p>Unknown. No complaint count was confirmed for this ID. Check the latest filings directly.</p>
      )}
      <a
        className="text"
        target="_blank"
        rel="noreferrer"
        href={complaintPages[listing.state] ?? officialSources(listing.state).state.url}
      >
        Check authority records <ArrowUpRight />
      </a>
    </section>
  );
}
