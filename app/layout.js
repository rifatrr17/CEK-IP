import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export const metadata = {
  title: "Daftar Dokumen Pemeriksa",
  description:
    "Daftar entitas yang belum SPPB berdasarkan nama pemeriksa, khusus pemeriksa.",
  robots: { index: false, follow: false },
};

export const viewport = { themeColor: "#0B1F4B" };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className={font.className}>{children}</body>
    </html>
  );
}
