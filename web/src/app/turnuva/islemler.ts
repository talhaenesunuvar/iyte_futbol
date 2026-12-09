"use server";

import { db } from "@/lib/db";
import { ETIKET } from "@/lib/ayar";
import { bitir, metin, telefonGecerliMi, telefonNormal } from "@/lib/islem";
import { FORMA_DURUMLARI, KADRO_AZAMI_KARAKTER, KADRO_EN_AZ, KADRO_EN_COK, instagramNormal, type FormaDurumu } from "@/lib/turnuva-hesap";
import { COK_ISTEK, botMu, sinirAsildi } from "@/lib/sinir";
import { UYGUNSUZ_HATA, uygunsuz } from "@/lib/kufur";
import { ROBOT_HATA, robotGecti, robotYenile } from "@/lib/robot";

// rn: robot jetonu harcandiysa/gecersizse istemci kutuyu bu anahtarla sifirlar
export type BasvuruDurum = { hata?: string; tamam?: boolean; takim?: string; rn?: string };

// Onay kutulari (Derin, 2026-12-09 metni). Metin degisirse ONAY_SURUM artirilir; basvuru.onaylar'a "surum zaman" yazilir.
// Istemci (BasvuruFormu) ayni alan adlarini kullanir.
const ONAY_SURUM = "v1";
const ONAY_GRUPLARI: { alanlar: string[]; hata: string }[] = [
  { alanlar: ["onay_ucret"], hata: "Katılım ücreti ve iade politikası onayını işaretlemen gerekli." },
  { alanlar: ["onay_sozlesme", "onay_feragat"], hata: "Islak imzalı belge teslim taahhüdündeki iki kutunun ikisini de işaretlemen gerekli." },
  {
    alanlar: ["onay_uygunluk", "onay_mac", "onay_disiplin", "onay_medya", "onay_saglik"],
    hata: "Kural kitapçığı, disiplin ve organizasyon yükümlülüklerindeki beş kutunun hepsini işaretlemen gerekli.",
  },
];

// Herkese acik IYTE CUP resmi takim basvurusu. Yalnizca basvurusu acik turnuvaya yazar.
export async function basvuruAction(_: BasvuruDurum, f: FormData): Promise<BasvuruDurum> {
  const takim = metin(f, "takim", 60).replace(/\s+/g, " ");
  const instagramHam = metin(f, "instagram", 80);
  const kaptanBilgi = metin(f, "kaptan_bilgi", 200);
  const telefon = metin(f, "telefon", 30);
  const temsilci = metin(f, "temsilci", 200);
  const forma = metin(f, "forma_durumu", 20) as FormaDurumu;
  const oyuncular = String(f.get("oyuncular") ?? "").trim();

  // Bolum 1: takim ve yetkili bilgileri
  if (takim.length < 2 || takim.length > 40) return { hata: "Takım adı 2–40 karakter olmalı." };
  if (uygunsuz(takim)) return { hata: UYGUNSUZ_HATA };
  if (!instagramHam) return { hata: "Takımın resmî Instagram hesabını yaz." };
  const instagram = instagramNormal(instagramHam);
  if (!instagram) return { hata: "Instagram kullanıcı adı geçerli değil (harf, rakam, nokta ve alt çizgi; en fazla 30 karakter)." };
  if (uygunsuz(instagram)) return { hata: UYGUNSUZ_HATA };
  if (kaptanBilgi.length < 5) return { hata: "Takım kaptanı bilgilerini yaz: Ad Soyad – Okul No (veya Akademik Unvan) – Bölüm / Sınıf." };
  if (uygunsuz(kaptanBilgi)) return { hata: UYGUNSUZ_HATA };
  if (!telefonGecerliMi(telefon)) return { hata: "Kaptan telefon numarası 05xx xxx xx xx biçiminde olmalı." };
  if (temsilci.length < 3) return { hata: "Kulüpler Birliği temsilcisi bilgilerini yaz (kaptan aynı zamanda temsilciyse \"Kaptan ile aynı\")." };
  if (uygunsuz(temsilci)) return { hata: UYGUNSUZ_HATA };
  if (!FORMA_DURUMLARI.includes(forma)) return { hata: "Özel forma kullanım durumunu seç." };

  // Bolum 2: kadro (her satir bir oyuncu) ve ucret onayi
  if (oyuncular.length > KADRO_AZAMI_KARAKTER) return { hata: `Kadro listesi en fazla ${KADRO_AZAMI_KARAKTER.toLocaleString("tr-TR")} karakter olabilir.` };
  const satirlar = oyuncular.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (satirlar.length < KADRO_EN_AZ) return { hata: `Kadro listesinde en az ${KADRO_EN_AZ} oyuncu olmalı (şu an ${satirlar.length}). Her satıra bir kişi yaz.` };
  if (satirlar.length > KADRO_EN_COK) return { hata: `Kadro listesinde en fazla ${KADRO_EN_COK} oyuncu olabilir (şu an ${satirlar.length}).` };
  if (uygunsuz(oyuncular)) return { hata: UYGUNSUZ_HATA };

  // Bolum 3: tum onay kutulari (eksik grup ayri ayri soylenir)
  for (const g of ONAY_GRUPLARI) if (g.alanlar.some((a) => f.get(a) !== "on")) return { hata: g.hata };

  if (botMu(f)) return { hata: "Başvuru gönderilemedi." };
  if (await sinirAsildi("basvuru", 20, 60)) return { hata: COK_ISTEK };

  const sql = await db();
  const [t] = await sql<{ id: number }[]>`select id from turnuva where basvuru_acik order by aktif desc, olusturma desc, id desc limit 1`;
  if (!t) return { hata: "Başvurular şu an kapalı." };
  const tel = telefonNormal(telefon);
  // Robot dogrulamasi yazim kontrollerinden sonra (jeton tek kullanimlik, yazim hatasinda harcanmasin) ama mukerrer
  // sorgusundan once: yoksa robot kutusunu gecmeden "bu telefon basvurmus mu" diye sorgulanabilirdi (denetim 2026-12-09).
  if (!(await robotGecti(f))) return { hata: ROBOT_HATA, rn: robotYenile() };
  const [ayni] = await sql<{ n: number }[]>`
    select count(*)::int as n from basvuru
    where turnuva_id = ${t.id} and durum <> 'reddedildi' and (telefon = ${tel} or lower(takim_ad) = lower(${takim}))`;
  if (ayni.n > 0) return { hata: "Bu takım adı ya da kaptan telefonuyla zaten bir başvuru var.", rn: robotYenile() };

  // kaptan sutunu (panel, Excel, eski kayitlarla uyum): kaptan bilgisinin ilk parcasi = ad soyad
  const kaptan = (kaptanBilgi.split(/\s*[–—|,]\s*|\s+-\s+/)[0] || kaptanBilgi).slice(0, 80);
  const onaylar = `${ONAY_SURUM} ${new Date().toISOString()}`;
  await sql`insert into basvuru (turnuva_id, takim_ad, kaptan, telefon, eposta, oyuncular, instagram, kaptan_bilgi, temsilci, forma_durumu, onaylar)
    values (${t.id}, ${takim}, ${kaptan}, ${tel}, '', ${satirlar.join("\n")}, ${instagram}, ${kaptanBilgi}, ${temsilci}, ${forma}, ${onaylar})`;
  bitir(ETIKET.turnuva);
  return { tamam: true, takim };
}
