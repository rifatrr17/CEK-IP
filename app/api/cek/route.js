import { getSql, normNama } from "../../../lib/data";

export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };

const URL_REDIS = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_REDIS = process.env.UPSTASH_REDIS_REST_TOKEN;
const memo = new Map();

const jendela = (detik) => Math.floor(Date.now() / (detik * 1000));

async function hitung(kunci, ttl, tambah) {
  if (URL_REDIS && TOKEN_REDIS) {
    try {
      const perintah = tambah
        ? [["INCR", kunci], ["EXPIRE", kunci, ttl]]
        : [["GET", kunci]];
      const r = await fetch(URL_REDIS + "/pipeline", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + TOKEN_REDIS,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(perintah),
      });
      const j = await r.json();
      const n = Number(j && j[0] && j[0].result);
      return Number.isFinite(n) ? n : 0;
    } catch (e) {
      return 0;
    }
  }
  if (memo.size > 5000) memo.clear();
  const n = (memo.get(kunci) || 0) + (tambah ? 1 : 0);
  if (tambah) memo.set(kunci, n);
  return n;
}

// "Delvis, [Nabila], Dio" -> [{n:"Delvis",cocok:false}, ...]
function namaTampil(mentah, kata) {
  const bagian = String(mentah || "").split(/[\n\r,;\/&]+/);
  const hasil = [];
  for (const b of bagian) {
    const n = b.replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim();
    if (!n || n.charAt(0) === "#") continue;
    const tok = normNama(n).split(" ");
    hasil.push({ n, cocok: kata.every((k) => tok.indexOf(k) >= 0) });
  }
  return hasil;
}

export async function POST(req) {
  const ip = (req.headers.get("x-forwarded-for") || "x").split(",")[0].trim();
  const kunciUmum = "pm:u:" + ip + ":" + jendela(60);
  const kunciGagal = "pm:g:" + ip + ":" + jendela(3600);

  if ((await hitung(kunciUmum, 70, true)) > 20) {
    return Response.json(
      { error: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." },
      { status: 429, headers: H }
    );
  }
  if ((await hitung(kunciGagal, 3700, false)) >= 20) {
    return Response.json(
      { error: "Terlalu banyak pencarian yang tidak ditemukan. Coba lagi nanti." },
      { status: 429, headers: H }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400, headers: H });
  }

  const namaMasuk = String((body && body.nama) || "");
  if (namaMasuk.length > 60) {
    return Response.json({ error: "Nama terlalu panjang." }, { status: 400, headers: H });
  }
  const kata = normNama(namaMasuk).split(" ").filter(Boolean);
  if (kata.join("").length < 3) {
    return Response.json(
      { error: "Tulis nama pemeriksa (minimal 3 huruf)." },
      { status: 400, headers: H }
    );
  }

  try {
    const sql = getSql();
    const r = await sql`
      select pemeriksa, pemeriksa_flat, entitas, ppjk, jenis_container, jumlah,
             negara, lokasi, synced_at
      from pibk_pemeriksa
      where pemeriksa_flat like ${"%" + kata[0] + "%"}
      order by entitas
      limit 500`;

    const cocok = r.filter((x) => {
      const daftar = String(x.pemeriksa_flat || "").split("|");
      return daftar.some((nm) => {
        const tok = nm.split(" ");
        return kata.every((k) => tok.indexOf(k) >= 0);
      });
    });

    if (cocok.length === 0) {
      await hitung(kunciGagal, 3700, true);
      return Response.json({ found: false }, { headers: H });
    }

    let terbaru = "";
    const dokumen = cocok.map((x) => {
      const w = new Date(x.synced_at).toISOString();
      if (w > terbaru) terbaru = w;
      return {
        pemeriksa: namaTampil(x.pemeriksa, kata),
        entitas: x.entitas,
        ppjk: x.ppjk,
        container: x.jenis_container,
        jumlah: x.jumlah,
        negara: x.negara,
        lokasi: x.lokasi,
      };
    });
    return Response.json(
      { found: true, total: dokumen.length, dokumen, diperbarui: terbaru },
      { headers: H }
    );
  } catch (e) {
    console.error("cek error", e);
    return Response.json(
      { error: "Terjadi gangguan pada server. Coba lagi beberapa saat lagi." },
      { status: 500, headers: H }
    );
  }
}
