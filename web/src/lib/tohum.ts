import "server-only";
import type postgres from "postgres";
import { tohumTurnuva } from "./tohum/turnuva";
import { tohumForma } from "./tohum/forma";
import { tohumSaha } from "./tohum/saha";

// Ilk kurulumda ornek icerik. Yalnizca bir kez calisir: "tohum" ayarini ilk ekleyen ornek tohumlar,
// paralel acilan diger ornekler atlar. Ornek kayitlar `ornek = true` ile isaretli; panelden tek tusla silinir.
export const VARSAYILAN_AYAR: Record<string, string> = {
  iban: "",
  iban_alici: "",
  forma_fiyat: "500",
  forma_kapora: "100",
  forma_hedef: "5",
  forma_bedenler: "XS,S,M,L,XL,XXL,3XL,4XL",
  // Opsiyon ucretleri (Derin, 2026-11-27): arkaya isim + numara 25 TL, 3D logo 50 TL
  forma_yazi_ucret: "25",
  forma_logo3d_ucret: "50",
  // Ana sayfadaki WhatsApp grup dugmeleri: her satir "Ad | https://chat.whatsapp.com/..."
  whatsapp_gruplar: "",
  okul_randevu_url: "https://ubys.iyte.edu.tr",
  okul_saha_bilgi: "Okul sahası öğrenci e-postasıyla, okulun sisteminden alınır.",
  koy_url: "/koy-sahasi",
  koy_adres: "",
  // Koy Sahasi konumu (Derin, 2026-11-28): Google Haritalar linki; koordinat cozulurse koy_konum "enlem,boylam" (harita gomulur)
  koy_harita: "",
  koy_konum: "",
  // IYTE CUP basvurusu (Derin, 2026-12-09): katilim ucreti (TL) ve uc resmi belgenin https linki (bossa "yakinda")
  basvuru_ucret: "4000",
  basvuru_belge_kural: "",
  basvuru_belge_sozlesme: "",
  basvuru_belge_feragat: "",
};

export async function tohumla(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('tohum', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  // Yeni kurulumda tohum zaten guncel bicimde (kadro, asist, 3.luk); eski veriye yonelik gecisler atlanir
  await sql`insert into ayar (anahtar, deger) values ('gecis_v2', 'tohum') on conflict do nothing`;
  await sql`insert into ayar (anahtar, deger) values ('gecis_v3', 'tohum') on conflict do nothing`;
  for (const [k, v] of Object.entries(VARSAYILAN_AYAR)) {
    await sql`insert into ayar (anahtar, deger) values (${k}, ${v}) on conflict do nothing`;
  }
  await tohumEtkinlik(sql);
  await tohumTurnuva(sql);
  await tohumForma(sql);
  await tohumSaha(sql);
}

async function tohumEtkinlik(sql: postgres.Sql) {
  const bugun = new Date();
  const gun = (n: number) => new Date(bugun.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const liste = [
    { tarih: gun(6), saat: "14.00", ad: "Kampüs Turnuvası", tur: "Turnuva", yer: "Kampüs sahası" },
    { tarih: gun(13), saat: "19.00", ad: "Derbi İzleme", tur: "Buluşma", yer: "Kampüs kafe" },
    { tarih: gun(20), saat: "16.00", ad: "Yeni Üye Maçı", tur: "Maç", yer: "Kampüs sahası" },
  ];
  for (const e of liste) {
    await sql`insert into etkinlik (tarih, saat, ad, tur, yer, ornek) values (${e.tarih}, ${e.saat}, ${e.ad}, ${e.tur}, ${e.yer}, true)`;
  }
}
