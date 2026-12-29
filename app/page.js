"use client";
import { useState } from "react";

function Ikon({ children, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IkonOrang = () => (
  <Ikon>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="m16 11 2 2 4-4" />
  </Ikon>
);
const IkonPanah = () => (
  <Ikon>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </Ikon>
);
const IkonPeringatan = () => (
  <Ikon size={15}>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </Ikon>
);

function waktu(iso) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function Halaman() {
  const [nama, setNama] = useState("");
  const [dicari, setDicari] = useState("");
  const [status, setStatus] = useState({ tipe: "diam" });

  async function cari(e) {
    e.preventDefault();
    if (nama.trim().length < 3) {
      setStatus({ tipe: "galat", pesan: "Tulis nama pemeriksa (minimal 3 huruf)." });
      return;
    }
    setStatus({ tipe: "memuat" });
    try {
      const r = await fetch("/api/cek", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      const j = await r.json();
      if (!r.ok) {
        setStatus({ tipe: "galat", pesan: j.error || "Terjadi kesalahan." });
        return;
      }
      setDicari(nama.trim().toUpperCase());
      if (j.found) setStatus({ tipe: "ketemu", data: j });
      else setStatus({ tipe: "tidak" });
    } catch {
      setStatus({
        tipe: "galat",
        pesan: "Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.",
      });
    }
  }

  const memuat = status.tipe === "memuat";

  return (
    <>
      <header className="hero">
        <div className="hero-isi">
          <div className="merek">
            <span className="logo">
              <IkonOrang />
            </span>
            PIBK KPUBC Tipe A Tanjung Priok
          </div>
          <h1>DAFTAR ENTITAS PER PEMERIKSA</h1>
          <p>
            Isi nama pemeriksa untuk melihat daftar entitas yang belum SPPB, beserta PPJK, jenis
            container, jumlah kemasan, negara, dan lokasi.
          </p>
        </div>
      </header>

      <main className="utama">
        <div className="peringatan" role="note">
          <span className="peringatan-ikon">
            <IkonPeringatan />
          </span>
          <div>
            <span className="peringatan-judul">Khusus pemeriksa</span>
            <span className="peringatan-sub">Hanya menampilkan dokumen yang belum SPPB.</span>
          </div>
        </div>

        <form className="kartu" onSubmit={cari}>
          <div className="bidang">
            <label htmlFor="nama">Nama pemeriksa</label>
            <input
              id="nama"
              name="nama"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Contoh: FAJAR"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
            />
          </div>

          <button type="submit" className="tombol" disabled={memuat}>
            {memuat ? (
              <>
                <span className="putar" /> Mencari…
              </>
            ) : (
              <>
                Lihat daftar entitas <IkonPanah />
              </>
            )}
          </button>
        </form>

        <section aria-live="polite" className="hasil">
          {status.tipe === "ketemu" && (
            <>
              <div className="ringkas">
                <div>
                  <div className="ringkas-nama">{dicari}</div>
                  <div className="ringkas-sub">
                    Data diperbarui {waktu(status.data.diperbarui)} WIB
                  </div>
                </div>
                <div className="ringkas-jumlah">
                  {status.data.total}
                  <small>dokumen</small>
                </div>
              </div>

              {status.data.dokumen.map((d, i) => (
                <article className="dok" key={i}>
                  <div className="dok-atas">
                    <span className="dok-no">{i + 1}</span>
                    <div>
                      <div className="dok-label">Entitas</div>
                      <div className="dok-nama">{d.entitas || "-"}</div>
                    </div>
                  </div>
                  <div className="dok-isi">
                    <div className="item">
                      <div className="label">Pemeriksa</div>
                      <div className="chips">
                        {d.pemeriksa && d.pemeriksa.length > 0 ? (
                          d.pemeriksa.map((p, j) => (
                            <span key={j} className={"chip" + (p.cocok ? " aku" : "")}>
                              {p.n}
                            </span>
                          ))
                        ) : (
                          <span className="nilai">-</span>
                        )}
                      </div>
                    </div>
                    <div className="item">
                      <div className="label">PPJK</div>
                      <div className="nilai">{d.ppjk || "-"}</div>
                    </div>
                    <div className="item">
                      <div className="label">Lokasi</div>
                      <div className="nilai">{d.lokasi || "-"}</div>
                    </div>
                    <div className="kecil">
                      <div>
                        <span className="label">Jenis container</span>
                        <span className="nilai">{d.container || "-"}</span>
                      </div>
                      <div>
                        <span className="label">Jumlah kemasan</span>
                        <span className="nilai">{d.jumlah || "-"}</span>
                      </div>
                      <div>
                        <span className="label">Negara</span>
                        <span className="nilai">{d.negara || "-"}</span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </>
          )}

          {status.tipe === "tidak" && (
            <div className="pesan">
              <strong>Tidak ada dokumen untuk nama ini.</strong>
              <p>
                Periksa ejaan nama pemeriksa seperti tertulis di sheet. Bisa juga semua dokumennya
                sudah SPPB, atau data terbaru belum dikirim ke web.
              </p>
            </div>
          )}

          {status.tipe === "galat" && (
            <div className="pesan galat" role="alert">
              {status.pesan}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
