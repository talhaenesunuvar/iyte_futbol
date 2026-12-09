import { db } from "@/lib/db";
import { yetkiliMi } from "@/lib/yetki";
import { SLOTLAR } from "@/lib/koy-sahasi";
import { xlsxCok, type Hucre } from "@/lib/xlsx";

// Koy Sahasi randevulari Excel dokumu (Derin, 2026-11-28: "her randevu alanı kişi excel dosyasına kayıt edilsin").
// 2026-12-03 (Derin): "ornek sali ya aktif olan butun saatler gozuksun, kim hangi sahayi aldiysa onu doldursun,
// bos olanlarda gun gun bos yazsin" -> ilk iki sayfa takvim: her gun icin butun saatler, dolu olanda kim aldigi, bos olanda "Boş".
// Ucuncu sayfa eski duz liste (gecmis, gelecek ve iptal edilenlerin tamami). Yalniz yonetim.
type Satir = { tarih: string; slot: number; ad: string; telefon: string; notu: string; kod: string; durum: string; olusturma: Date; ip: string };
type Kapali = { tarih: string; slot: number; sebep: string };

const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const zaman = (d: Date) => new Date(new Date(d).getTime() + 3 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");
const tr = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;
const gunAd = (t: string) => GUN[new Date(t + "T12:00:00Z").getUTCDay()];
const ekle = (t: string, n: number) => new Date(Date.parse(t + "T12:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

const GECMIS_AZAMI = 120; // gecmis takvimde en cok bu kadar gun
const GELECEK_AZAMI = 60;
const TAKVIM_BASLIK: Hucre[] = ["Tarih", "Gün", "Saat", "Durum", "Ad Soyad", "Telefon", "Not", "Randevu kodu", "Kayıt zamanı", "Kaynak"];
const TAKVIM_GENISLIK = [12, 12, 14, 16, 26, 15, 34, 14, 17, 13];

export async function GET() {
  if (!(await yetkiliMi())) return new Response("Yetki yok", { status: 401 });
  const sql = await db();
  const l = await sql<Satir[]>`select tarih, slot, ad, telefon, notu, kod, durum, olusturma, ip from koy_randevu order by tarih desc, slot, id`;
  const kapali = await sql<Kapali[]>`select tarih, slot, sebep from koy_kapali`;
  const [{ bugun }] = await sql<{ bugun: string }[]>`select (now() at time zone 'Europe/Istanbul')::date as bugun`;

  const aktif = new Map(l.filter((r) => r.durum === "aktif").map((r) => [`${r.tarih}:${r.slot}`, r]));
  const kapaliMap = new Map(kapali.map((k) => [`${k.tarih}:${k.slot}`, k.sebep]));
  // Bir gunun butun saatleri: dolu olanda randevu bilgisi, bos olanda "Boş", kapatilanda "Kapalı"
  const gunSatirlari = (t: string): Hucre[][] => SLOTLAR.map((s) => {
    const r = aktif.get(`${t}:${s.sira}`);
    if (r) return [tr(t), gunAd(t), s.etiket, "Dolu", r.ad, `0${r.telefon}`, r.notu || null, r.kod, zaman(r.olusturma), r.ip ? "Site" : "Panel (elle)"];
    const k = kapaliMap.get(`${t}:${s.sira}`);
    if (k !== undefined) return [tr(t), gunAd(t), s.etiket, k ? `Kapalı (${k})` : "Kapalı", null, null, null, null, null, null];
    return [tr(t), gunAd(t), s.etiket, "Boş", null, null, null, null, null, null];
  });

  // 1) Bugunden itibaren en az 14 gun (ileri tarihli randevu varsa oraya kadar), gun gun
  const sinir = ekle(bugun, GELECEK_AZAMI);
  const enIleri = l.filter((r) => r.durum === "aktif" && r.tarih <= sinir).map((r) => r.tarih).sort().pop() ?? bugun;
  const gelecekSon = enIleri > ekle(bugun, 13) ? enIleri : ekle(bugun, 13);
  const gelecek: Hucre[][] = [TAKVIM_BASLIK];
  for (let t = bugun; t <= gelecekSon; t = ekle(t, 1)) gelecek.push(...gunSatirlari(t));

  // 2) Gecmis: ilk randevunun gununden dune kadar (en yeni gun ustte)
  const gecmis: Hucre[][] = [TAKVIM_BASLIK];
  const enEski = l.length ? l[l.length - 1].tarih : bugun;
  const ilk = enEski < ekle(bugun, -GECMIS_AZAMI) ? ekle(bugun, -GECMIS_AZAMI) : enEski;
  for (let t = ekle(bugun, -1); t >= ilk; t = ekle(t, -1)) gecmis.push(...gunSatirlari(t));

  // 3) Tum kayitlar (iptaller dahil), en yeni gun ustte
  const hepsi: Hucre[][] = [["Tarih", "Gün", "Saat", "Ad Soyad", "Telefon", "Not", "Randevu kodu", "Durum", "Kayıt zamanı", "Kaynak"]];
  for (const r of l) {
    hepsi.push([
      tr(r.tarih), gunAd(r.tarih), SLOTLAR[r.slot]?.etiket ?? String(r.slot), r.ad, `0${r.telefon}`, r.notu || null,
      r.kod, r.durum === "aktif" ? "Aktif" : "İptal", zaman(r.olusturma), r.ip ? "Site" : "Panel (elle)",
    ]);
  }

  const dosya = xlsxCok([
    { ad: "Takvim", satirlar: gelecek, genislik: TAKVIM_GENISLIK },
    { ad: "Geçmiş günler", satirlar: gecmis, genislik: TAKVIM_GENISLIK },
    { ad: "Tüm kayıtlar", satirlar: hepsi, genislik: [12, 12, 14, 26, 15, 34, 14, 9, 17, 13] },
  ]);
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
