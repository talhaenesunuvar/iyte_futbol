"use server";

import { db } from "@/lib/db";
import { yetkiGerekli } from "@/lib/yetki";
import { ETIKET, ayarlarTaze } from "@/lib/ayar";
import { bitir, metin, tamsayi, telefonGecerliMi, telefonNormal } from "@/lib/islem";
import { PARTI_DURUM, SIPARIS_DURUM, fiyatlar, partiDurumGuncelle, siparisEkle } from "@/lib/forma";
import { renkMi } from "@/lib/forma-ortak";
import { GORSEL_AZAMI, GORSEL_AZAMI_BOY, GORSEL_VERI, type GorselTur } from "@/lib/gorsel";

export async function siparisDurumAction(f: FormData) {
  await yetkiGerekli();
  const id = tamsayi(f, "id");
  const durum = metin(f, "durum", 30);
  if (id === null || !(durum in SIPARIS_DURUM)) return;
  const sql = await db();
  const [s] = await sql<{ parti_id: number }[]>`update forma_siparis set durum = ${durum} where id = ${id} returning parti_id`;
  if (s) await partiDurumGuncelle(s.parti_id);
  bitir(ETIKET.forma);
}

export async function partiDurumAction(f: FormData) {
  await yetkiGerekli();
  const id = tamsayi(f, "id");
  const durum = metin(f, "durum", 30);
  if (id === null || !(durum in PARTI_DURUM)) return;
  const sql = await db();
  await sql`update forma_parti set durum = ${durum} where id = ${id}`;
  if (durum === "acik" || durum === "doldu") await partiDurumGuncelle(id);
  bitir(ETIKET.forma);
}

export type ElleSonuc = { hata?: string; tamam?: string };

export async function elleSiparisAction(_: ElleSonuc, f: FormData): Promise<ElleSonuc> {
  await yetkiGerekli();
  const { bedenler } = fiyatlar(await ayarlarTaze());
  const ad = metin(f, "ad", 80);
  const tel = metin(f, "telefon", 30);
  const beden = metin(f, "beden", 10);
  const renkHam = metin(f, "renk", 10);
  const renk = renkMi(renkHam) ? renkHam : "kirmizi";
  const arka = metin(f, "arka_isim", 40).toLocaleUpperCase("tr").slice(0, 12);
  const numara = tamsayi(f, "numara");
  const kaporaAlindi = f.get("kapora") === "on";
  const logo3d = f.get("logo3d") === "on";
  const yazi = !!arka || (numara !== null && numara >= 1 && numara <= 99);
  if (!ad) return { hata: "Ad gerekli." };
  if (!telefonGecerliMi(tel)) return { hata: "Telefon geçersiz." };
  if (!bedenler.includes(beden)) return { hata: "Beden seç." };
  const r = await siparisEkle({ ad, telefon: telefonNormal(tel), beden, renk, arka_isim: arka, numara: numara && numara >= 1 && numara <= 99 ? numara : null, yazi, logo3d, durum: kaporaAlindi ? "kapora_alindi" : "kapora_bekliyor" });
  await partiDurumGuncelle(r.partiId);
  bitir(ETIKET.forma);
  return { tamam: `Eklendi: ${r.kod} · ${r.tutar.toLocaleString("tr-TR")} TL` };
}

// VITRIN GORSELLERI (Derin, 2026-11-28): lansman/urun fotograflari ve JOGO is birligi logosu.
// Gorsel tarayicida kucultulup data URL olarak gelir (bkz. GorselYukle.tsx).
export type GorselSonuc = { hata?: string; tamam?: string };
const turMu = (s: string): s is GorselTur => s === "forma_galeri" || s === "jogo";

export async function gorselEkleAction(_: GorselSonuc, f: FormData): Promise<GorselSonuc> {
  await yetkiGerekli();
  const tur = metin(f, "tur", 20);
  const veri = String(f.get("veri") ?? "");
  const aciklama = metin(f, "aciklama", 120);
  if (!turMu(tur)) return { hata: "Görsel türü geçersiz." };
  if (!veri) return { hata: "Önce bir görsel seç." };
  if (veri.length > GORSEL_AZAMI_BOY || !GORSEL_VERI.test(veri)) return { hata: "Görsel okunamadı ya da çok büyük; başka bir görsel dene." };
  const sql = await db();
  if (tur === "jogo") {
    // Tek logo: yenisi eskisinin yerine gecer
    await sql`delete from gorsel where tur = 'jogo'`;
  } else {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from gorsel where tur = ${tur}`;
    if (n >= GORSEL_AZAMI[tur]) return { hata: `En çok ${GORSEL_AZAMI[tur]} fotoğraf eklenebilir; önce birini sil.` };
  }
  const [{ sira }] = await sql<{ sira: number }[]>`select coalesce(max(sira), 0)::int + 1 as sira from gorsel where tur = ${tur}`;
  await sql`insert into gorsel (tur, veri, aciklama, sira) values (${tur}, ${veri}, ${aciklama}, ${sira})`;
  bitir(ETIKET.forma);
  return { tamam: tur === "jogo" ? "Logo kaydedildi." : "Fotoğraf eklendi." };
}

export async function gorselSilAction(f: FormData) {
  await yetkiGerekli();
  const id = tamsayi(f, "id");
  if (id === null) return;
  const sql = await db();
  await sql`delete from gorsel where id = ${id}`;
  bitir(ETIKET.forma);
}

// Fotografi galerinin basina alir (sitede ilk gorunen = kapak)
export async function gorselOneAlAction(f: FormData) {
  await yetkiGerekli();
  const id = tamsayi(f, "id");
  if (id === null) return;
  const sql = await db();
  await sql`update gorsel g set sira = (select coalesce(min(sira), 0) - 1 from gorsel x where x.tur = g.tur) where g.id = ${id}`;
  bitir(ETIKET.forma);
}
