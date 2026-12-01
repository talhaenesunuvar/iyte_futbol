import { db } from "@/lib/db";
import { yetkiliMi } from "@/lib/yetki";
import { SLOTLAR } from "@/lib/koy-sahasi";
import { xlsxYap, type Hucre } from "@/lib/xlsx";

// Koy Sahasi randevulari Excel dokumu (Derin, 2026-11-28: "her randevu alanı kişi excel dosyasına kayıt edilsin").
// Yalniz yonetim. Tum zamanlar: gecmis, gelecek ve iptal edilenler; en yeni gun en ustte.
type Satir = { tarih: string; slot: number; ad: string; telefon: string; notu: string; kod: string; durum: string; olusturma: Date; ip: string };

const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const zaman = (d: Date) => new Date(new Date(d).getTime() + 3 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");
const tr = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;

export async function GET() {
  if (!(await yetkiliMi())) return new Response("Yetki yok", { status: 401 });
  const sql = await db();
  const l = await sql<Satir[]>`select tarih, slot, ad, telefon, notu, kod, durum, olusturma, ip from koy_randevu order by tarih desc, slot, id`;
  const satirlar: Hucre[][] = [["Tarih", "Gün", "Saat", "Ad Soyad", "Telefon", "Not", "Randevu kodu", "Durum", "Kayıt zamanı", "Kaynak"]];
  for (const r of l) {
    satirlar.push([
      tr(r.tarih), GUN[new Date(r.tarih + "T12:00:00Z").getUTCDay()], SLOTLAR[r.slot]?.etiket ?? String(r.slot), r.ad, `0${r.telefon}`, r.notu || null,
      r.kod, r.durum === "aktif" ? "Aktif" : "İptal", zaman(r.olusturma), r.ip ? "Site" : "Panel (elle)",
    ]);
  }
  const dosya = xlsxYap("Köy Sahası randevuları", satirlar, [12, 12, 14, 26, 15, 34, 14, 9, 17, 13]);
  const gun = zaman(new Date()).slice(0, 10);
  return new Response(dosya as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="koy-sahasi-randevular-${gun}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
