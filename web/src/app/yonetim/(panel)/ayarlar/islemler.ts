"use server";

import { db } from "@/lib/db";
import { yetkiGerekli } from "@/lib/yetki";
import { bitir, metin } from "@/lib/islem";
import { ETIKET } from "@/lib/ayar";
import { VARSAYILAN_AYAR } from "@/lib/tohum";
import { whatsappHata } from "@/lib/ortak";
import { KISA_HARITA_HOST, haritaLinkiMi, konumCoz, konumMetni, linktenKonum } from "@/lib/harita";

export type AyarSonuc = { hata?: string; tamam?: boolean };

const SAYISAL = new Set(["forma_fiyat", "forma_kapora", "forma_hedef", "forma_yazi_ucret", "forma_logo3d_ucret", "basvuru_ucret"]);
// IYTE Cup basvuru belgeleri (Derin, 2026-12-09): yalniz https linki
const BELGE = new Set(["basvuru_belge_kural", "basvuru_belge_sozlesme", "basvuru_belge_feragat"]);

// Kisa Google Haritalar linkini (maps.app.goo.gl) yonlendirmeleri izleyerek acar ve koordinati cikarir.
// Yalniz Google Haritalar adresleri izlenir; bulunamazsa "" doner (sayfada harita yerine yalniz dugme gorunur).
async function haritaKonumu(deger: string): Promise<string> {
  const dogrudan = konumCoz(deger);
  if (dogrudan) return konumMetni(dogrudan);
  let adres = deger;
  for (let i = 0; i < 5; i++) {
    const k = linktenKonum(adres);
    if (k) return konumMetni(k);
    let u: URL;
    try { u = new URL(adres); } catch { return ""; }
    if (!haritaLinkiMi(adres) || (i > 0 && !KISA_HARITA_HOST.test(u.hostname) && !u.hostname.includes("google."))) return "";
    try {
      const r = await fetch(adres, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Mozilla/5.0" } });
      const sonraki = r.headers.get("location");
      if (!sonraki) return "";
      adres = new URL(sonraki, adres).toString();
    } catch {
      return "";
    }
  }
  return "";
}

export async function ayarKaydet(_: AyarSonuc, f: FormData): Promise<AyarSonuc> {
  await yetkiGerekli();
  const yeni: [string, string][] = [];
  for (const k of Object.keys(VARSAYILAN_AYAR)) {
    if (!f.has(k)) continue;
    let v = metin(f, k, k === "whatsapp_gruplar" ? 2000 : 600);
    if (SAYISAL.has(k)) {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) return { hata: "Fiyat, kapora, ücret ve kişi sayısı tam sayı olmalı." };
    }
    if (k === "whatsapp_gruplar") {
      const kotu = whatsappHata(v);
      if (kotu) return { hata: kotu };
    }
    if (k === "iban") v = v.replace(/\s+/g, "").toUpperCase().replace(/(.{4})/g, "$1 ").trim();
    if (k === "iban" && v && !/^TR\d{2}( ?\d{4}){5} ?\d{2}$/.test(v)) return { hata: "IBAN TR ile başlayan 26 karakter olmalı." };
    if (k === "koy_konum") continue; // koy_harita'dan turetilir
    if (k === "koy_harita" && v && !konumCoz(v) && !haritaLinkiMi(v)) return { hata: "Konum için Google Haritalar linki (https://maps.app.goo.gl/... ya da https://www.google.com/maps/...) ya da \"enlem, boylam\" yaz." };
    if ((k === "okul_randevu_url" || k === "koy_url") && v && !/^(https:\/\/|\/(?![/\\]))/.test(v)) return { hata: "Linkler https:// ya da / ile başlamalı." };
    if (BELGE.has(k) && v && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(v)) return { hata: "Başvuru belgesi linkleri https:// ile başlamalı (örn. https://drive.google.com/...)." };
    yeni.push([k, v]);
  }
  if (Number(f.get("forma_kapora")) > Number(f.get("forma_fiyat"))) return { hata: "Kapora fiyattan büyük olamaz." };
  const harita = yeni.find(([k]) => k === "koy_harita");
  if (harita) yeni.push(["koy_konum", harita[1] ? await haritaKonumu(harita[1]) : ""]);
  const sql = await db();
  for (const [k, v] of yeni) {
    await sql`insert into ayar (anahtar, deger) values (${k}, ${v}) on conflict (anahtar) do update set deger = excluded.deger`;
  }
  bitir(ETIKET.ayar, ETIKET.forma, ETIKET.okul, ETIKET.koy);
  return { tamam: true };
}
