import { search } from "../../registry/search.mjs";
export default async function handler(request) {
  if (request.method !== "GET") return new Response("GET only", { status: 405 });
  const body = await search(new URL(request.url).searchParams);
  return Response.json(body, {
    status: body.error ? 400 : 200,
    headers: {
      "Cache-Control": "public, max-age=300",
      "Netlify-CDN-Cache-Control": "public, s-maxage=900",
    },
  });
}
