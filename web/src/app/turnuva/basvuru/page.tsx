import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import "../turnuva.css";
import "./basvuru.css";
import UstMenu from "@/components/UstMenu";
import AltKisim from "@/components/AltKisim";
import { OG_BASE, SITE_AD } from "@/lib/site";
import { basvuruTurnuvasi } from "@/lib/turnuva";
import BasvuruFormu from "../BasvuruFormu";

// IYTE Cup basvuru sayfasi (Derin, 2026-12-01: "basvuru formu olusturalim, iyte cup icin siteden basvursunlar,
// postu videoyu ayarladim"). Instagram'a konacak dogrudan baglanti: /turnuva/basvuru. Basvurusu acik turnuva
// panelden secilir (Turnuva > bilgiler > "Başvurular açık"); vitrindeki turnuvadan bagimsizdir.
const ACIKLAMA = "İYTE Cup takım başvurusu: takımını yaz, kaptan bilgilerini ve kadronu gönder.";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const images = (await parent).openGraph?.images ?? [];
  return {
    title: "İYTE Cup başvurusu",
    description: ACIKLAMA,
    alternates: { canonical: "/turnuva/basvuru" },
    openGraph: { ...OG_BASE, title: `İYTE Cup başvurusu · ${SITE_AD}`, description: ACIKLAMA, url: "/turnuva/basvuru", images },
  };
}

export default async function Page() {
  const t = await basvuruTurnuvasi();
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
              <h1>{t?.ad ?? "İYTE Cup"}</h1>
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
              <BasvuruFormu turnuva={`${t.ad}${t.sezon ? ` ${t.sezon}` : ""}`} />
              <aside className="b-yan">
                <h2>Nasıl işliyor?</h2>
                <ol className="b-adim">
                  <li><span><b>Formu doldur.</b> Kaptanın okul e-postası (@std.iyte.edu.tr ya da @iyte.edu.tr) zorunlu.</span></li>
                  <li><span><b>Kadronu yaz.</b> En az 7 oyuncu; her satıra bir oyuncu, varsa forma numarasıyla.</span></li>
                  <li><span><b>Onay bekle.</b> Başvurunu inceleyip kaptana dönüş yapıyoruz; onaylanan takım kuraya girer.</span></li>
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
