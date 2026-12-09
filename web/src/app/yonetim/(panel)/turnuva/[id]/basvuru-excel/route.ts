import { db } from "@/lib/db";
import { yetkiliMi } from "@/lib/yetki";
import { xlsxYap, type Hucre } from "@/lib/xlsx";
import { FORMA_DURUM_AD, type FormaDurumu } from "@/lib/turnuva-hesap";

// IYTE Cup takim basvurulari Excel dokumu (Derin, 2026-12-01: siteden basvuru). Yalniz yonetim.
// Her takim bir satir; oyuncular tek hucrede alt alta ve ayrica sayisi. 2026-12-09: resmi formun alanlari eklendi.
type Satir = {
  takim_ad: string; kaptan: string; telefon: string; eposta: string; oyuncular: string; durum: string; olusturma: Date;
  instagram: string; kaptan_bilgi: string; temsilci: string; forma_durumu: string; onaylar: string;
};
const zaman = (d: Date) => new Date(new Date(d).getTime() + 3 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");
const DURUM: Record<string, string> = { bekliyor: "Bekliyor", onaylandi: "Onaylandı", reddedildi: "Reddedildi" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await yetkiliMi())) return new Response("Yetki yok", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Bulunamadı", { status: 404 });
  const sql = await db();
  const [t] = await sql<{ ad: string; sezon: string }[]>`select ad, sezon from turnuva where id = ${id}`;
  if (!t) return new Response("Bulunamadı", { status: 404 });
  const l = await sql<Satir[]>`select takim_ad, kaptan, telefon, eposta, oyuncular, durum, olusturma, instagram, kaptan_bilgi, temsilci, forma_durumu, onaylar
    from basvuru where turnuva_id = ${id} order by olusturma`;
  const satirlar: Hucre[][] = [[
    "#", "Takım", "Instagram", "Kaptan", "Kaptan bilgisi", "Telefon", "Kulüpler Birliği temsilcisi", "Özel forma", "E-posta",
    "Oyuncu sayısı", "Oyuncular", "Onaylar", "Durum", "Başvuru zamanı",
  ]];
  l.forEach((r, i) => {
    const oy = r.oyuncular.split("\n").map((s) => s.trim()).filter(Boolean);
    // onaylar: "v1 2026-12-09T..." -> "v1 2026-12-09 14:30" (Turkiye saati)
    const [surum, iso] = r.onaylar.split(" ");
    const onay = iso && !Number.isNaN(Date.parse(iso)) ? `${surum} ${zaman(new Date(iso))}` : null;
    satirlar.push([
      i + 1, r.takim_ad, r.instagram || null, r.kaptan, r.kaptan_bilgi || null, `0${r.telefon}`, r.temsilci || null,
      FORMA_DURUM_AD[r.forma_durumu as FormaDurumu] ?? (r.forma_durumu || null), r.eposta || null,
      oy.length, oy.join(" | ") || null, onay, DURUM[r.durum] ?? r.durum, zaman(r.olusturma),
    ]);
  });
  const dosya = xlsxYap("Başvurular", satirlar, [5, 26, 20, 22, 40, 15, 40, 28, 26, 12, 90, 22, 12, 17]);
  return new Response(dosya as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="turnuva-${id}-basvurular-${zaman(new Date()).slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
