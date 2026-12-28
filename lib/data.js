import { neon } from "@neondatabase/serverless";
import { randomUUID, createHash, timingSafeEqual } from "crypto";

export const getSql = () => neon(process.env.DATABASE_URL);

export function safeEqual(a, b) {
  const x = createHash("sha256").update(String(a)).digest();
  const y = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(x, y);
}

export const kunciId = (s) =>
  String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export function normNama(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

// "Fajar, Heldi" -> ["FAJAR", "HELDI"]
export function pecahPemeriksa(s) {
  const bagian = String(s ?? "").split(/[\n\r,;\/&]+/);
  const hasil = [];
  for (const b of bagian) {
    const n = normNama(b);
    if (n && hasil.indexOf(n) < 0) hasil.push(n);
  }
  return hasil;
}

const t = (v) => (v === null || v === undefined ? "" : String(v).trim());

export async function syncRows(input, opts = {}) {
  if (!Array.isArray(input)) {
    return { status: 400, body: { error: "rows harus berupa array" } };
  }

  const run =
    opts.run && String(opts.run).length <= 100 ? String(opts.run) : randomUUID();
  const last = opts.last === undefined ? true : !!opts.last;

  const map = new Map();
  for (const r of input) {
    const id = kunciId(r && r.pibk);
    if (!id) continue;
    const daftar = pecahPemeriksa(r.pemeriksa);
    map.set(id, {
      id,
      pemeriksa: t(r.pemeriksa),
      daftar,
      flat: daftar.join("|"),
      entitas: t(r.entitas),
      ppjk: t(r.ppjk),
      container: t(r.container),
      jumlah: t(r.jumlah),
      negara: t(r.negara),
      lokasi: t(r.lokasi),
    });
  }
  const rows = Array.from(map.values());
  if (rows.length === 0) {
    return { status: 400, body: { error: "Tidak ada baris valid." } };
  }

  const sql = getSql();
  await sql`
    insert into pibk_pemeriksa
      (id, pemeriksa, pemeriksa_list, pemeriksa_flat, entitas, ppjk,
       jenis_container, jumlah, negara, lokasi, run, synced_at)
    select x.id, x.pemeriksa, x.daftar, x.flat, x.entitas, x.ppjk,
           x.container, x.jumlah, x.negara, x.lokasi, ${run}::text, now()
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
      as x(id text, pemeriksa text, daftar jsonb, flat text, entitas text,
           ppjk text, container text, jumlah text, negara text, lokasi text)
    on conflict (id) do update set
      pemeriksa = excluded.pemeriksa,
      pemeriksa_list = excluded.pemeriksa_list,
      pemeriksa_flat = excluded.pemeriksa_flat,
      entitas = excluded.entitas,
      ppjk = excluded.ppjk,
      jenis_container = excluded.jenis_container,
      jumlah = excluded.jumlah,
      negara = excluded.negara,
      lokasi = excluded.lokasi,
      run = excluded.run,
      synced_at = excluded.synced_at`;

  let deleted = 0;
  if (last) {
    const c = (
      await sql`
      select count(*)::int as total,
             (count(*) filter (where run = ${run}::text))::int as fresh
      from pibk_pemeriksa`
    )[0];
    if (!opts.force && c.total > 200 && c.fresh < c.total * 0.5) {
      return {
        status: 409,
        body: {
          error: "Penghapusan massal ditahan: data baru kurang dari 50% data lama.",
          total: c.total,
          fresh: c.fresh,
        },
      };
    }
    const d = await sql`
      delete from pibk_pemeriksa where run is distinct from ${run}::text returning id`;
    deleted = d.length;
  }
  return { status: 200, body: { ok: true, upserted: rows.length, deleted, run } };
}
