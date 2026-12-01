// Koy Sahasi konumu (Derin, 2026-11-28: "konumu nerde olduğuna dair bir harita gibi bişi... tıklar Google Maps'e atar").
// Panelde Google Haritalar linki (ya da "enlem,boylam") girilir. Koordinat cikarilabilirse sayfaya harita gomulur;
// cikarilamazsa yalniz "Google Haritalar'da ac" karti gorunur. Istemci ve sunucuda calisir (veritabani yok).

export type Konum = { enlem: number; boylam: number };

const HARITA_HOST = /^(maps\.app\.goo\.gl|goo\.gl|www\.google\.com|google\.com|maps\.google\.com|www\.google\.com\.tr|maps\.google\.com\.tr|g\.co)$/;
export const KISA_HARITA_HOST = /^(maps\.app\.goo\.gl|goo\.gl|g\.co)$/;

const gecerli = (e: number, b: number) => Number.isFinite(e) && Number.isFinite(b) && Math.abs(e) <= 90 && Math.abs(b) <= 180 && !(e === 0 && b === 0);
const konum = (e: string, b: string): Konum | null => (gecerli(Number(e), Number(b)) ? { enlem: Number(e), boylam: Number(b) } : null);

// "38.3231, 26.6402"
export function konumCoz(s: string): Konum | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(s);
  return m ? konum(m[1], m[2]) : null;
}

// Google Haritalar adresinden koordinat: once yerin kendi noktasi (!3d..!4d..), sonra q=/ll=/query=, en son harita merkezi (@..,..)
export function linktenKonum(link: string): Konum | null {
  let u: string;
  try { u = decodeURIComponent(link); } catch { u = link; }
  const d = /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(u);
  if (d) return konum(d[1], d[2]);
  const q = /[?&](?:q|ll|query|destination|center)=(?:loc:)?(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(u);
  if (q) return konum(q[1], q[2]);
  const a = /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(u);
  return a ? konum(a[1], a[2]) : null;
}

// Yalniz Google Haritalar adresleri (baska siteye yonlendirme olmasin)
export function haritaLinkiMi(s: string): boolean {
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !HARITA_HOST.test(u.hostname)) return false;
    if (u.hostname.includes("google.") && !u.hostname.startsWith("maps.") && !u.pathname.startsWith("/maps")) return false;
    return true;
  } catch {
    return false;
  }
}

const yaz = (k: Konum) => `${k.enlem.toFixed(6)},${k.boylam.toFixed(6)}`;
export const konumMetni = yaz;

export type HaritaBilgi = { link: string; gomme: string | null };

// Sayfada gosterilecek harita: link = tiklaninca acilan adres, gomme = iframe adresi (koordinat varsa)
export function haritaBilgi(harita: string, konumAyar: string): HaritaBilgi | null {
  const k = konumCoz(konumAyar) ?? konumCoz(harita) ?? (haritaLinkiMi(harita) ? linktenKonum(harita) : null);
  const link = haritaLinkiMi(harita) ? harita : k ? `https://www.google.com/maps/search/?api=1&query=${yaz(k)}` : null;
  if (!link) return null;
  // Anahtarsiz gomme adresi: maps?q=..&output=embed bu adrese 301 ile yonlenir; dogrudan hedefi kullaniyoruz (16 = yakinlik)
  return { link, gomme: k ? `https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s${yaz(k)}!6i16!3m1!1str!5m1!1str` : null };
}
