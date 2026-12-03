import { db } from "@/lib/db";
import { yetkiliMi } from "@/lib/yetki";
import { xlsxYap, type Hucre } from "@/lib/xlsx";

// IYTE Cup takim basvurulari Excel dokumu (Derin, 2026-12-01: siteden basvuru). Yalniz yonetim.
// Her takim bir satir; oyuncular tek hucrede alt alta ve ayrica sayisi.
type Satir = { takim_ad: string; kaptan: string; telefon: string; eposta: string; oyuncular: string; durum: string; olusturma: Date };
const zaman = (d: Date) => new Date(new Date(d).getTime() + 3 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");
const DURUM: Record<string, string> = { bekliyor: "Bekliyor", onaylandi: "Onaylandı", reddedildi: "Reddedildi" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await yetkiliMi())) return new Response("Yetki yok", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Bulunamadı", { status: 404 });
  const sql = await db();
  const [t] = await sql<{ ad: string; sezon: string }[]>`select ad, sezon from turnuva where id = ${id}`;
  if (!t) return new Response("Bulunamadı", { status: 404 });
  const l = await sql<Satir[]>`select takim_ad, kaptan, telefon, eposta, oyuncular, durum, olusturma from basvuru where turnuva_id = ${id} order by olusturma`;
  const satirlar: Hucre[][] = [["#", "Takım", "Kaptan", "Telefon", "E-posta", "Oyuncu sayısı", "Oyuncular", "Durum", "Başvuru zamanı"]];
  l.forEach((r, i) => {
    const oy = r.oyuncular.split("\n").map((s) => s.trim()).filter(Boolean);
    satirlar.push([i + 1, r.takim_ad, r.kaptan, `0${r.telefon}`, r.eposta, oy.length, oy.join(" | ") || null, DURUM[r.durum] ?? r.durum, zaman(r.olusturma)]);
  });
  const dosya = xlsxYap("Başvurular", satirlar, [5, 26, 22, 15, 30, 12, 70, 12, 17]);
  return new Response(dosya as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="turnuva-${id}-basvurular-${zaman(new Date()).slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
