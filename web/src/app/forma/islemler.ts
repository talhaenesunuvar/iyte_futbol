"use server";

import { ETIKET, ayarlarTaze } from "@/lib/ayar";
import { fiyatlar, siparisEkle } from "@/lib/forma";
import { bitir, metin, tamsayi, telefonGecerliMi, telefonNormal } from "@/lib/islem";
import { COK_ISTEK, botMu, sinirAsildi } from "@/lib/sinir";
import { ARKA_UST, renkAdi, renkMi } from "@/lib/forma-ortak";
import { adSoyadHatasi, uygunsuz } from "@/lib/kufur";
import { ROBOT_HATA, robotGecti, robotYenile } from "@/lib/robot";

export type SiparisSonuc =
  | { tamam?: undefined; hata?: string; rn?: string }
  | { tamam: true; kod: string; kapora: number; tutar: number; iban: string; alici: string; ozet: string };

export async function siparisAction(_: SiparisSonuc, f: FormData): Promise<SiparisSonuc> {
  if (botMu(f)) return { hata: "Sipariş gönderilemedi." };
  if (await sinirAsildi("siparis", 30, 60)) return { hata: COK_ISTEK };
  const a = await ayarlarTaze();
  const { kapora, bedenler } = fiyatlar(a);
  const ad = metin(f, "ad", 80);
  const tel = metin(f, "telefon", 30);
  const beden = metin(f, "beden", 10);
  const renk = metin(f, "renk", 10);
  const arka = metin(f, "arka_isim", 40).toLocaleUpperCase("tr").replace(/[^A-ZÇĞİÖŞÜ .'-]/g, "").slice(0, 12).trim();
  const numara = tamsayi(f, "numara");
  // Opsiyonlar (Derin, 2026-11-27): arkaya isim + numara ucretli ve istege bagli; 3D logo istege bagli
  const yazi = f.get("yazi") === "on";
  const logo3d = f.get("logo3d") === "on";
  const adHata = adSoyadHatasi(ad);
  if (adHata) return { hata: adHata };
  if (!telefonGecerliMi(tel)) return { hata: "Geçerli bir cep telefonu numarası yaz (05xx xxx xx xx)." };
  if (!renkMi(renk)) return { hata: "Forma rengini seç." };
  if (!bedenler.includes(beden)) return { hata: "Beden seç." };
  if (yazi && String(f.get("numara") ?? "").trim() !== "" && (numara === null || numara < 1 || numara > 99)) return { hata: "Numara 1 ile 99 arasında olmalı." };
  if (yazi && !arka && numara === null) return { hata: "Arkaya yazılacak ismi ya da numarayı yaz (istemiyorsan seçeneği kapat)." };
  // Forma arkasina uygunsuz ifade basilmaz (Derin, 2026-12-03: "bunun gibi ifadeler de yer almasin")
  if (yazi && arka && uygunsuz(arka)) return { hata: "Forma arkasına bu ifade yazılamaz. Başka bir isim yaz." };
  // Robot dogrulamasi en sonda: jeton tek kullanimlik, yazim hatasinda harcanmasin
  if (!(await robotGecti(f))) return { hata: ROBOT_HATA, rn: robotYenile() };
  const { kod, tutar } = await siparisEkle({ ad: ad.replace(/\s+/g, " "), telefon: telefonNormal(tel), beden, renk, arka_isim: arka, numara, yazi, logo3d });
  bitir(ETIKET.forma);
  const baski = yazi ? `arkada ${[ARKA_UST, numara ?? "", arka].filter((x) => x !== "").join(" / ")}` : `arkada yalnız ${ARKA_UST}`;
  const ozet = `${renkAdi(renk)} forma, ${beden} beden, ${baski}${logo3d ? ", 3D logo" : ""}.`;
  return { tamam: true, kod, kapora, tutar, iban: a.iban, alici: a.iban_alici, ozet };
}
