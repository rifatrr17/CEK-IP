import { syncRows, safeEqual } from "../../../lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req) {
  const secret = process.env.SYNC_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || !safeEqual(auth, "Bearer " + secret)) {
    return new Response("Unauthorized", { status: 401, headers: CORS });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON tidak valid" }, { status: 400, headers: CORS });
  }

  try {
    const r = await syncRows(body.rows, {
      run: body.run,
      last: body.last,
      force: body.force,
    });
    return Response.json(r.body, { status: r.status, headers: CORS });
  } catch (e) {
    console.error("sync error", e);
    return Response.json({ error: "Gagal menyimpan ke database" }, { status: 500, headers: CORS });
  }
}
