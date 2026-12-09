// Turnuva saf hesaplari: puan durumu, gol kralligi, eleme agaci, kazanan, tarih bicimi.
// Veritabanina dokunmaz; hem sayfalar hem panel hem tohum kullanir.

export type Durum = "basvuru" | "grup" | "eleme" | "bitti";
export type Asama = "grup" | "son16" | "ceyrek" | "yari" | "ucuncu" | "final";

export type Turnuva = {
  id: number; ad: string; sezon: string; durum: Durum; aciklama: string; kurallar: string;
  kontenjan: number; basvuru_acik: boolean; aktif: boolean; ornek: boolean;
};
// logo_v: logonun kisa ozeti (surum); gorsel /turnuva/logo/[id]?v=... adresinden gelir. renk: #RRGGBB
export type Takim = { id: number; ad: string; grup: string | null; torba: number | null; logo_v: string | null; renk: string | null };
// Herkese acik oyuncu alanlari. ogrenci_no BURADA YOK: yalniz panel `oyuncuGizli` ile okur.
// Bolum ve sinif 2026-11-24'ten beri herkese acik (Derin istedi). foto_v: fotografin kisa ozeti; gorsel /turnuva/oyuncu/[id]/foto?v=...
export type Oyuncu = {
  id: number; takim_id: number; ad: string; numara: number | null; yas: number | null;
  bolum: string; sinif: string; mevki: string; foto_v: string | null;
};
export type OyuncuGizli = { id: number; ogrenci_no: string };
export const MEVKILER = ["Kaleci", "Defans", "Orta saha", "Forvet"] as const;
export const MEVKI_KISA: Record<string, string> = { Kaleci: "KL", Defans: "DF", "Orta saha": "OS", Forvet: "FV" };
export const SINIFLAR = ["Hazırlık", "1. sınıf", "2. sınıf", "3. sınıf", "4. sınıf", "Yüksek lisans", "Doktora", "Mezun", "Personel"] as const;
export type KartRenk = "sari" | "kirmizi";
export type Kart = { id: number; mac_id: number; takim_id: number; oyuncu: string; oyuncu_id: number | null; renk: KartRenk; dakika: number | null };
export type Mac = {
  id: number; asama: Asama; grup: string | null; sira: number;
  ev_id: number | null; dep_id: number | null; zaman: string | null; saha: string;
  ev_gol: number | null; dep_gol: number | null; ev_pen: number | null; dep_pen: number | null; canli: boolean; hakem: string;
  // Macin oyuncusu (Derin, 2026-12-01): kadrodaki oyuncu (mvp_id) ya da listede yoksa serbest ad
  mvp_id: number | null; mvp_ad: string;
};
export type Gol = { id: number; mac_id: number; takim_id: number; oyuncu: string; oyuncu_id: number | null; asist: string; asist_id: number | null; dakika: number | null };

export const DURUM_AD: Record<Durum, string> = { basvuru: "Başvurular", grup: "Grup aşaması", eleme: "Eleme turları", bitti: "Tamamlandı" };
export const ASAMA_AD: Record<Asama, string> = { grup: "Grup maçları", son16: "Son 16", ceyrek: "Çeyrek final", yari: "Yarı final", ucuncu: "3.lük maçı", final: "Final" };
// Fikstur/panel gosterim sirasi (3.luk maci finalden once oynanir)
export const SIRALI_ASAMA: Asama[] = ["grup", "son16", "ceyrek", "yari", "ucuncu", "final"];
export const ELEME: Asama[] = ["son16", "ceyrek", "yari", "final"];
export const ELEME_BOY: Record<string, number> = { son16: 8, ceyrek: 4, yari: 2, final: 1 };
// Yari finalde kaybeden 3.luk macina: yari sira 1 -> ev, sira 2 -> deplasman
export const DURUMLAR: Durum[] = ["basvuru", "grup", "eleme", "bitti"];
export const GRUP_HARF = "ABCDEFGHIJKLMNOP".split("");

export const oynandi = (m: Pick<Mac, "ev_gol" | "dep_gol">) => m.ev_gol !== null && m.dep_gol !== null;

// Kazanan takim id'si; berabere ise penaltiya bakar, karar yoksa null
export function kazanan(m: Mac): number | null {
  if (!oynandi(m) || m.ev_id === null || m.dep_id === null) return null;
  if (m.ev_gol! > m.dep_gol!) return m.ev_id;
  if (m.dep_gol! > m.ev_gol!) return m.dep_id;
  if (m.ev_pen !== null && m.dep_pen !== null && m.ev_pen !== m.dep_pen) return m.ev_pen > m.dep_pen ? m.ev_id : m.dep_id;
  return null;
}

// Eleme macinin kaybedeni (karar yoksa null)
export function kaybeden(m: Mac): number | null {
  const k = kazanan(m);
  return k === null ? null : k === m.ev_id ? m.dep_id : m.ev_id;
}

export const sonrakiAsama = (a: Asama): Asama | null => {
  const i = ELEME.indexOf(a);
  return i >= 0 && i < ELEME.length - 1 ? ELEME[i + 1] : null;
};
// sira n -> sonraki turda ceil(n/2); tek ise ev, cift ise deplasman
export const sonrakiYer = (sira: number) => ({ sira: Math.ceil(sira / 2), taraf: sira % 2 === 1 ? ("ev" as const) : ("dep" as const) });

// PUAN CEZASI (Derin, 2026-12-09: "takimlara ceza olarak puan siliyoruz"). Bir takimin birden cok cezasi olabilir;
// puan durumunda toplami puandan dusulur. olusturma ISO metin.
export type PuanCeza = { id: number; takim_id: number; puan: number; sebep: string; olusturma: string };
export const takimCezalari = (cezalar: PuanCeza[], takimId: number) => cezalar.filter((c) => c.takim_id === takimId);

// CZ: cezalarla silinen toplam puan; P cezalar dusulmus puandir (siralama, eleme ve gorseller bunu kullanir)
export type PuanSatiri = { takim: Takim; O: number; G: number; B: number; M: number; AG: number; YG: number; AV: number; P: number; CZ: number };

export function puanDurumu(takimlar: Takim[], maclar: Mac[], cezalar: PuanCeza[] = []): Map<string, PuanSatiri[]> {
  const satir = new Map<number, PuanSatiri>();
  for (const t of takimlar) if (t.grup) satir.set(t.id, { takim: t, O: 0, G: 0, B: 0, M: 0, AG: 0, YG: 0, AV: 0, P: 0, CZ: 0 });
  for (const c of cezalar) {
    const s = satir.get(c.takim_id);
    if (s) { s.CZ += c.puan; s.P -= c.puan; }
  }
  for (const m of maclar) {
    if (m.asama !== "grup" || !oynandi(m) || m.ev_id === null || m.dep_id === null) continue;
    const e = satir.get(m.ev_id), d = satir.get(m.dep_id);
    if (!e || !d) continue;
    const eg = m.ev_gol!, dg = m.dep_gol!;
    e.O++; d.O++; e.AG += eg; e.YG += dg; d.AG += dg; d.YG += eg;
    if (eg > dg) { e.G++; d.M++; e.P += 3; } else if (dg > eg) { d.G++; e.M++; d.P += 3; } else { e.B++; d.B++; e.P++; d.P++; }
  }
  const gruplar = new Map<string, PuanSatiri[]>();
  for (const s of satir.values()) {
    s.AV = s.AG - s.YG;
    const g = s.takim.grup!;
    if (!gruplar.has(g)) gruplar.set(g, []);
    gruplar.get(g)!.push(s);
  }
  for (const l of gruplar.values()) l.sort((a, b) => b.P - a.P || b.AV - a.AV || b.AG - a.AG || a.takim.ad.localeCompare(b.takim.ad, "tr"));
  return new Map([...gruplar.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

export type GolKrali = { oyuncu: string; takim: string; gol: number };
export function golKralligi(goller: Gol[], takimlar: Takim[]): GolKrali[] {
  const ad = new Map(takimlar.map((t) => [t.id, t.ad]));
  const say = new Map<string, GolKrali>();
  for (const g of goller) {
    const k = `${g.takim_id}|${g.oyuncu.toLocaleLowerCase("tr")}`;
    const v = say.get(k) ?? { oyuncu: g.oyuncu, takim: ad.get(g.takim_id) ?? "", gol: 0 };
    v.gol++;
    say.set(k, v);
  }
  return [...say.values()].sort((a, b) => b.gol - a.gol || a.oyuncu.localeCompare(b.oyuncu, "tr"));
}

export type AsistKrali = { oyuncu: string; takim: string; asist: number };
export function asistKralligi(goller: Gol[], takimlar: Takim[]): AsistKrali[] {
  const ad = new Map(takimlar.map((t) => [t.id, t.ad]));
  const say = new Map<string, AsistKrali>();
  for (const g of goller) {
    if (!g.asist) continue;
    const k = `${g.takim_id}|${g.asist.toLocaleLowerCase("tr")}`;
    const v = say.get(k) ?? { oyuncu: g.asist, takim: ad.get(g.takim_id) ?? "", asist: 0 };
    v.asist++;
    say.set(k, v);
  }
  return [...say.values()].sort((a, b) => b.asist - a.asist || a.oyuncu.localeCompare(b.oyuncu, "tr"));
}

// Oyuncu istatistigi: kayit oyuncu_id ile bagliysa id'den, eski/serbest kayitlarda ayni takimda ayni addan eslesir
const ayniOyuncu = (o: Oyuncu, takimId: number, id: number | null, isim: string) =>
  id !== null ? id === o.id : takimId === o.takim_id && isim.toLocaleLowerCase("tr") === o.ad.toLocaleLowerCase("tr");
export type OyuncuIstatistik = { gol: number; asist: number; sari: number; kirmizi: number; golKayit: Gol[]; asistKayit: Gol[]; kartKayit: Kart[] };
export function oyuncuIstatistik(o: Oyuncu, goller: Gol[], kartlar: Kart[]): OyuncuIstatistik {
  const golKayit = goller.filter((g) => ayniOyuncu(o, g.takim_id, g.oyuncu_id, g.oyuncu));
  const asistKayit = goller.filter((g) => !!g.asist && ayniOyuncu(o, g.takim_id, g.asist_id, g.asist));
  const kartKayit = kartlar.filter((k) => ayniOyuncu(o, k.takim_id, k.oyuncu_id, k.oyuncu));
  return {
    gol: golKayit.length, asist: asistKayit.length,
    sari: kartKayit.filter((k) => k.renk === "sari").length, kirmizi: kartKayit.filter((k) => k.renk === "kirmizi").length,
    golKayit, asistKayit, kartKayit,
  };
}
// Kralliklarda oyuncu sayfasina baglanti icin: takim + ad -> oyuncu id
export function oyuncuBul(oyuncular: Oyuncu[], takimId: number | undefined, isim: string) {
  const a = isim.toLocaleLowerCase("tr");
  return oyuncular.find((o) => o.takim_id === takimId && o.ad.toLocaleLowerCase("tr") === a);
}

// Takim rozeti: bas harfler ve okunur yazi rengi
export function basHarf(ad: string) {
  const k = ad.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  return ((k[0]?.[0] ?? "") + (k[1]?.[0] ?? "")).toLocaleUpperCase("tr") || "?";
}
export const renkGecerli = (r: string | null | undefined): r is string => !!r && /^#[0-9a-fA-F]{6}$/.test(r);
export function yaziRengi(bg: string) {
  const n = parseInt(bg.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#1A1A1A" : "#FFFFFF";
}

// Grup siralamasindan eleme eslesmesi: ilk yari g[2k]1 - g[2k+1]2, ikinci yari g[2k+1]1 - g[2k]2
// (8 grupta: A1-B2, C1-D2, E1-F2, G1-H2, B1-A2, D1-C2, F1-E2, H1-G2)
export function elemeEslesme(puan: Map<string, PuanSatiri[]>): { asama: Asama; ciftler: [number, number][] } | { hata: string } {
  const g = [...puan.keys()];
  const asama = ({ 8: "son16", 4: "ceyrek", 2: "yari", 1: "final" } as Record<number, Asama>)[g.length];
  if (!asama) return { hata: "Eleme ağacı için 1, 2, 4 ya da 8 grup gerekli." };
  for (const h of g) if ((puan.get(h)?.length ?? 0) < 2) return { hata: `${h} grubunda en az 2 takım olmalı.` };
  const bir = (h: string) => puan.get(h)![0].takim.id, iki = (h: string) => puan.get(h)![1].takim.id;
  if (g.length === 1) return { asama, ciftler: [[bir(g[0]), iki(g[0])]] };
  const ilk: [number, number][] = [], son: [number, number][] = [];
  for (let k = 0; k < g.length / 2; k++) {
    ilk.push([bir(g[2 * k]), iki(g[2 * k + 1])]);
    son.push([bir(g[2 * k + 1]), iki(g[2 * k])]);
  }
  return { asama, ciftler: [...ilk, ...son] };
}

// Grup ici tek devre: 4 takimda 6 mac
export function grupFiksturu(ids: number[]): [number, number][] {
  const c: [number, number][] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) c.push((i + j) % 2 ? [ids[i], ids[j]] : [ids[j], ids[i]]);
  return c;
}

// Turkiye sabit UTC+3
const FARK = 3 * 3_600_000;
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AY_K = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const iki = (n: number) => String(n).padStart(2, "0");

export function tarihYaz(iso: string | null, kisa = false) {
  if (!iso) return "Tarih yok";
  const d = new Date(new Date(iso).getTime() + FARK);
  const saat = `${iki(d.getUTCHours())}.${iki(d.getUTCMinutes())}`;
  return kisa ? `${d.getUTCDate()} ${AY_K[d.getUTCMonth()]} · ${saat}` : `${d.getUTCDate()} ${AY[d.getUTCMonth()]} ${GUN[d.getUTCDay()]} · ${saat}`;
}
// datetime-local <-> ISO (Istanbul)
export function yerelDeger(iso: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + FARK);
  return `${d.getUTCFullYear()}-${iki(d.getUTCMonth() + 1)}-${iki(d.getUTCDate())}T${iki(d.getUTCHours())}:${iki(d.getUTCMinutes())}`;
}
export function yereldenIso(s: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - FARK;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

// Okul e-postasi: son @'tan sonrasi tam eslesme
export const OKUL_ALANLARI = new Set(["std.iyte.edu.tr", "iyte.edu.tr"]);
export function okulEpostasiMi(e: string) {
  const i = e.lastIndexOf("@");
  if (i < 1) return false;
  const yerel = e.slice(0, i), alan = e.slice(i + 1).toLowerCase();
  return OKUL_ALANLARI.has(alan) && /^[A-Za-z0-9._%+-]+$/.test(yerel);
}

// MACIN OYUNCUSU (Derin, 2026-12-01). Kadrodan secildiyse oyuncu kaydi ve takimi; serbest adda takim bilinmez.
export type MacOyuncusu = { ad: string; oyuncu: Oyuncu | null; takim_id: number | null };
export function macinOyuncusu(m: Pick<Mac, "mvp_id" | "mvp_ad">, oyuncular: Oyuncu[]): MacOyuncusu | null {
  if (m.mvp_id !== null) {
    const o = oyuncular.find((x) => x.id === m.mvp_id);
    if (o) return { ad: o.ad, oyuncu: o, takim_id: o.takim_id };
  }
  return m.mvp_ad ? { ad: m.mvp_ad, oyuncu: null, takim_id: null } : null;
}
// En cok "macin oyuncusu" secilenler: kadro oyuncusu id'ye, serbest ad ada gore sayilir
export function macinOyuncusuSayilari(maclar: Mac[], oyuncular: Oyuncu[]) {
  const say = new Map<string, MacOyuncusu & { n: number }>();
  for (const m of maclar) {
    const x = macinOyuncusu(m, oyuncular);
    if (!x) continue;
    const k = x.oyuncu ? `o${x.oyuncu.id}` : `a${x.ad.toLocaleLowerCase("tr")}`;
    const e = say.get(k);
    if (e) e.n++; else say.set(k, { ...x, n: 1 });
  }
  return [...say.values()].sort((a, b) => b.n - a.n || a.ad.localeCompare(b.ad, "tr"));
}

// IYTE CUP BASVURUSU (Derin, 2026-12-09: Google Forms icin yazdigi tam metin siteye uyarlandi)
// Ozel forma kullanim durumu: kisa ad panel/Excel icin
export const FORMA_DURUMLARI = ["ozel", "tek_renk", "kararsiz"] as const;
export type FormaDurumu = (typeof FORMA_DURUMLARI)[number];
export const FORMA_DURUM_AD: Record<FormaDurumu, string> = {
  ozel: "Özel forma (topluluk logolu)",
  tek_renk: "Tek renk forma/tişört veya yelek",
  kararsiz: "Henüz karar vermedi",
};
// Kadro siniri: maca cikis en az 5 oyuncu (Derin); ust sinir ve metin boyu bizim
export const KADRO_EN_AZ = 5;
export const KADRO_EN_COK = 25;
export const KADRO_AZAMI_KARAKTER = 4000;

// "İYTE Cup" + "2027" -> "İYTE CUP 2027" (Derin'in baslik bicimi)
export const basvuruOnEki = (ad: string, sezon: string) => `${ad.toLocaleUpperCase("tr")}${sezon ? ` ${sezon}` : ""}`;
// Ayardaki ucret ("4000") -> "4.000 TL"; sayi degilse yazildigi gibi
export function ucretYaz(s: string) {
  const n = Number(s.trim());
  return s.trim() !== "" && Number.isFinite(n) ? `${n.toLocaleString("tr-TR")} TL` : s.trim();
}
// Instagram kullanici adi: "@ad", "ad" ya da instagram.com/ad girilebilir -> "@ad"; gecersizse null
export function instagramNormal(s: string): string | null {
  const a = s.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(a) ? `@${a}` : null;
}

// Basvuru kadro satiri -> oyuncu alanlari. Yeni bicim "Ad Soyad – Okul No – Bölüm – Telefon"; eski bicimler
// ("Ad Soyad, 10", "10 Ad Soyad") de calisir. Telefon oyuncu tablosuna yazilmaz. Akademik unvan bolum sayilmaz.
const UNVAN = /^(prof|doç|doc|dr|öğr|ogr|arş|ars|araş|aras|öğretim|ogretim|akademisyen|personel)/i;
export function kadroSatiriCoz(satir: string): { ad: string; numara: number | null; bolum: string; ogrenci_no: string } {
  let parca = satir.split(/\s*[–—|;,\t]\s*|\s+-\s+/).map((x) => x.trim()).filter(Boolean);
  // Yalniz tireyle yazilmis satir: "Ali Yılmaz-290201001-Bilgisayar"
  if (parca.length === 1 && /\d/.test(satir) && satir.includes("-")) parca = satir.split("-").map((x) => x.trim()).filter(Boolean);
  // Egik cizgiyle yazilmis satir: "Ali Yılmaz / 290201001 / Bilgisayar / 0555..."
  if (parca.length === 1 && /\d{5}/.test(satir) && satir.includes("/")) parca = satir.split("/").map((x) => x.trim()).filter(Boolean);
  let ad = parca[0] ?? "";
  let numara: number | null = null;
  const bas = /^(\d{1,2})\s*[.)\-:]?\s+(.+)$/.exec(ad);
  if (bas) { numara = Number(bas[1]); ad = bas[2]; }
  let bolum = "", ogrenci_no = "";
  for (const p of parca.slice(1)) {
    const rakam = p.replace(/[\s()+]/g, "");
    if (/^\d{1,2}$/.test(rakam)) { if (numara === null) numara = Number(rakam); continue; }
    if (/^\d+$/.test(rakam) && /^(0?5\d{9}|905\d{9})$/.test(rakam)) continue; // telefon
    if (/^[0-9A-Za-z]{5,20}$/.test(rakam) && /\d{5}/.test(rakam)) { if (!ogrenci_no) ogrenci_no = rakam; continue; }
    if (UNVAN.test(p)) continue;
    // "Tel: 0555 123 45 67" gibi harfli ama numara tasiyan parca bolum sayilmaz (bolum sitede herkese acik)
    if ((p.match(/\d/g) ?? []).length >= 5) continue;
    if (!bolum && /\p{L}/u.test(p)) bolum = p;
  }
  // Ad sitede herkese acik gorunur. Satir ayrilamadiysa ("Ali Yılmaz 290201001 Bilgisayar 05551234567") okul no ve
  // telefon adin icinde kalirdi: telefon bicimleri ve 3+ haneli sayilar addan atilir (guvenlik denetimi 2026-12-09).
  if (!ogrenci_no) ogrenci_no = /(?<!\d)\d{7,12}(?!\d)/.exec(ad.replace(/(?:\+?90|0)?\s*5\d{2}[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/g, " "))?.[0] ?? "";
  ad = ad
    .replace(/(?:\+?90|0)?\s*5\d{2}[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/g, " ")
    .replace(/\S*\d{3,}\S*/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s\-–—/:,.]+$/, "")
    .trim();
  return { ad: ad.slice(0, 60), numara, bolum: bolum.slice(0, 80), ogrenci_no: ogrenci_no.slice(0, 20) };
}
