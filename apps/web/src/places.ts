export type Place = {
  display_name: string;
  osm_type: string;
  osm_id: number;
  address: { city?: string; town?: string; village?: string; state?: string };
};
const cache = new Map<string, { time: number; rows: Place[] }>();
let last = 0;
export async function lookup(input: string) {
  const q = input.trim();
  if (q.length < 3) throw Error("Enter at least three characters.");
  const key = q.toLowerCase();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < 86400000) return cached.rows;
  if (Date.now() - last < 1100) throw Error("Wait a moment before searching again.");
  last = Date.now();
  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    countrycodes: "in",
    addressdetails: "1",
    limit: "5",
    "accept-language": "en",
  });
  try {
    const res = await fetch("https://nominatim.openstreetmap.org/search?" + params, {
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw Error();
    const rows: Place[] = await res.json();
    cache.set(key, { time: Date.now(), rows });
    return rows;
  } catch {
    throw Error("Place search is unavailable. Enter the city and locality manually.");
  }
}
