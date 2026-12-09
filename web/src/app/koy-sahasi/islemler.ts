"use server";

import { ETIKET } from "@/lib/ayar";
import { bitir, metin, tamsayi, telefonGecerliMi, telefonNormal } from "@/lib/islem";
import { randevuKaydet } from "@/lib/koy-veri";
import { COK_ISTEK, botMu, istemciIp, sinirAsildi } from "@/lib/sinir";
import type { RandevuSonuc } from "@/lib/koy-sahasi";
import { UYGUNSUZ_HATA, adSoyadHatasi, uygunsuz } from "@/lib/kufur";
import { ROBOT_HATA, robotGecti, robotYenile } from "@/lib/robot";

export async function randevuAction(_: RandevuSonuc, f: FormData): Promise<RandevuSonuc> {
  const tarih = metin(f, "gun", 10);
  const slot = tamsayi(f, "slot") ?? -1;
  const ad = metin(f, "ad", 80);
  const tel = metin(f, "telefon", 30);
  const notu = metin(f, "not", 300);
  const adHata = adSoyadHatasi(ad);
  if (adHata) return { hata: adHata };
  if (!telefonGecerliMi(tel)) return { hata: "Geçerli bir cep telefonu numarası yaz (05xx xxx xx xx)." };
  if (uygunsuz(notu)) return { hata: UYGUNSUZ_HATA };
  if (botMu(f)) return { hata: "Randevu gönderilemedi." };
  if (await sinirAsildi("randevu", 20, 60)) return { hata: COK_ISTEK };
  // Robot dogrulamasi en sonda: jeton tek kullanimlik, yazim hatasinda harcanmasin
  if (!(await robotGecti(f))) return { hata: ROBOT_HATA, rn: robotYenile() };
  const r = await randevuKaydet({ tarih, slot, ad: ad.replace(/\s+/g, " "), telefon: telefonNormal(tel), notu, ip: await istemciIp() });
  if ("hata" in r) return { ...r, rn: robotYenile() };
  bitir(ETIKET.koy);
  return { tamam: true, kod: r.kod, gun: tarih, slot, ad };
}
