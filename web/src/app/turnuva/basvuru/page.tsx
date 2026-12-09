import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import "../turnuva.css";
import "./basvuru.css";
import UstMenu from "@/components/UstMenu";
import AltKisim from "@/components/AltKisim";
import { OG_BASE, SITE_AD } from "@/lib/site";
import { ayarlar } from "@/lib/ayar";
import { basvuruOnEki, basvuruTurnuvasi, ucretYaz } from "@/lib/turnuva";
import BasvuruFormu from "../BasvuruFormu";

// IYTE Cup basvuru sayfasi (Derin, 2026-12-01: "basvuru formu olusturalim, iyte cup icin siteden basvursunlar,
// postu videoyu ayarladim"). Instagram'a konacak dogrudan baglanti: /turnuva/basvuru. Basvurusu acik turnuva
// panelden secilir (Turnuva > bilgiler > "Başvurular açık"); vitrindeki turnuvadan bagimsizdir.
// 2026-12-09: Derin'in "İYTE CUP 2027 – Resmî Takım Başvuru Formu" metniyle yeniden kuruldu (uc bolum, onay kutulari,
// resmi belgeler). Belge linkleri ve katilim ucreti panel Ayarlar > "İYTE Cup başvuru belgeleri"nden gelir.
const ACIKLAMA = "İYTE Cup resmî takım başvuru formu: takım ve kaptan bilgileri, Kulüpler Birliği temsilcisi, kadro ve onaylar.";
const BASLIK_SON = "Resmî Takım Başvuru Formu";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const images = (await parent).openGraph?.images ?? [];
  const t = await basvuruTurnuvasi();
  const baslik = t ? `${basvuruOnEki(t.ad, t.sezon)} – ${BASLIK_SON}` : "İYTE Cup başvurusu";
  return {
    title: baslik,
    description: ACIKLAMA,
    alternates: { canonical: "/turnuva/basvuru" },
    openGraph: { ...OG_BASE, title: `${baslik} · ${SITE_AD}`, description: ACIKLAMA, url: "/turnuva/basvuru", images },
  };
}

// Resmi belge: link girilmisse yeni sekmede acilir; girilmemisse ad yine gorunur, "yakinda" notuyla
function Belge({ ad, not, url }: { ad: string; not?: string; url: string }) {
  const gecerli = /^https:\/\/[^\s]+$/.test(url);
  return (
    <li>
      {gecerli ? <a href={url} target="_blank" rel="noopener noreferrer">{ad} <span aria-hidden>↗</span><span className="gizli"> (yeni sekmede açılır)</span></a> : <b>{ad}</b>}
      {not && <small>{not}</small>}
      {!gecerli && <small className="b-yakinda">Bağlantı yakında eklenecek</small>}
    </li>
  );
}

export default async function Page() {
  const t = await basvuruTurnuvasi();
  const a = await ayarlar();
  const ucret = ucretYaz(a.basvuru_ucret) || "4.000 TL";
  const on = t ? basvuruOnEki(t.ad, t.sezon) : "İYTE CUP";
  const kalan = t ? Math.max(0, t.kontenjan - t.basvuru) : 0;
  const kurallar = t?.kurallar.split("\n").filter((s) => s.trim()) ?? [];
  return (
    <div className="s-sayfa t-tur t-basvuru">
      <UstMenu />
      <main>
        <section className="b-ust">
          {/* Derin'in 2 boyutlu turnuva logosu (arkada, soluk) ve kartalli kupa */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="b-iz" src="/img/kupa/kupa-2d.webp" alt="" width={476} height={900} aria-hidden />
          <div className="kap b-ust-ic">
            <div>
              <Link className="b-geri" href="/turnuva">← Turnuva</Link>
              <p className="s-etiket">Takım başvurusu{t?.sezon ? ` · ${t.sezon}` : ""}</p>
              <h1 className="b-baslik"><span>{on}</span> <span className="b-baslik-alt">– {BASLIK_SON}</span></h1>
              <p className="b-soz">{t?.aciklama || "Kampüsün en büyük futbol turnuvası. Takımını kur, kupayı kaldır."}</p>
              {t && (
                <ul className="b-serit" aria-label="Başvuru durumu">
                  <li><span><b>{t.basvuru}</b> takım başvurdu</span></li>
                  <li><span><b>{t.kontenjan}</b> takım kontenjan</span></li>
                  {kalan > 0 && <li><span><b>{kalan}</b> yer kaldı</span></li>}
                </ul>
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="b-kupa" src="/img/kupa/kupa.webp" alt="İYTE Cup kupası" width={472} height={900} fetchPriority="high" />
          </div>
        </section>

        <section className="kap b-izgara" id="form">
          {t ? (
            <>
              <div className="b-sol">
                {/* Derin'in form aciklamasi (birebir) */}
                <section className="b-aciklama" aria-label="Başvurudan önce">
                  <p className="b-vurgu">Bu form, takım adına yalnızca tek bir yetkili (Takım Kaptanı / Sorumlusu) tarafından doldurulacaktır.</p>
                  <dl className="b-bilgi">
                    <div><dt>Katılım Ücreti</dt><dd>Takım başına {ucret}&apos;dir.</dd></div>
                    <div><dt>Katılım Şartı</dt><dd>Kadrolarda yalnızca aktif İYTE öğrencileri ve İYTE akademisyenleri yer alabilir.</dd></div>
                  </dl>
                  <h2>Resmî Belgeler</h2>
                  <p>Başvuruyu tamamlamadan önce aşağıdaki 3 belgeyi incelemeniz zorunludur:</p>
                  <ol className="b-belgeler">
                    <Belge ad={`${on} Halı Saha Oyun ve Turnuva Kuralları (Kural Kitapçığı)`} url={a.basvuru_belge_kural} />
                    <Belge ad={`${t.ad.toLocaleUpperCase("tr")} Katılım Şartları ve Takım Sözleşmesi`} not="(Takım Kaptanı ve Kulüpler Birliği Temsilcisi tarafından imzalanacaktır)" url={a.basvuru_belge_sozlesme} />
                    <Belge ad={`${on} Katılım Feragat ve Sorumluluk Kabul Formu`} not="(Kadrodaki her bir oyuncu tarafından ayrı ayrı imzalanacaktır)" url={a.basvuru_belge_feragat} />
                  </ol>
                </section>
                <BasvuruFormu turnuva={`${t.ad}${t.sezon ? ` ${t.sezon}` : ""}`} ucret={ucret} />
              </div>
              <aside className="b-yan">
                <h2>Nasıl işliyor?</h2>
                <ol className="b-adim">
                  <li><span><b>Formu kaptan doldurur.</b> Takım adına tek yetkili; kaptan ve Kulüpler Birliği temsilcisi bilgileri zorunlu.</span></li>
                  <li><span><b>Kadronu yaz.</b> En az 5 oyuncu; her satıra bir kişi: Ad Soyad – Okul No – Bölüm – Telefon.</span></li>
                  <li><span><b>Belgeleri ve ücreti teslim et.</b> Islak imzalı sözleşme ve feragat formları ile {ucret} katılım ücreti; onaylanan takım kuraya girer.</span></li>
                </ol>
                {kurallar.length > 0 && (
                  <details className="b-kural">
                    <summary>Turnuva kuralları ({kurallar.length})</summary>
                    <ol>{kurallar.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  </details>
                )}
              </aside>
            </>
          ) : (
            <div className="b-kapali">
              <h2>Başvurular şu an kapalı</h2>
              <p>Yeni turnuva duyurusu için Instagram&apos;ı takip et. Başvurular açılınca bu sayfadan takımını yazabileceksin.</p>
              <Link className="btn" href="/turnuva">Turnuva sayfası</Link>
            </div>
          )}
        </section>
      </main>
      <AltKisim />
    </div>
  );
}
