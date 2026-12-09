import type { Metadata, ResolvingMetadata } from "next";
import "./forma.css";
import UstMenu from "@/components/UstMenu";
import AltKisim from "@/components/AltKisim";
import { formaVitrin } from "@/lib/forma";
import { OG_BASE, SITE_AD } from "@/lib/site";
import { gorselYolu } from "@/lib/forma-ortak";
import FormaIstemci from "./FormaIstemci";

const ACIKLAMA = "İYTE Futbol forması ön siparişi, JOGO iş birliğiyle. Rengini ve bedenini seç, adını ve numaranı yazdır; parti dolunca toplu üretime giriyor.";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const images = (await parent).openGraph?.images ?? [];
  return {
    title: "Forma",
    description: ACIKLAMA,
    alternates: { canonical: "/forma" },
    openGraph: { ...OG_BASE, title: `Forma · ${SITE_AD}`, description: ACIKLAMA, url: "/forma", images },
  };
}

const TL = (n: number) => `${n.toLocaleString("tr-TR")} TL`;

export default async function Page() {
  const v = await formaVitrin();
  const kalan = Math.max(0, v.hedef - v.onayli);
  const oran = Math.min(100, Math.round((v.onayli / v.hedef) * 100));
  const adimlar: [string, string][] = [
    ["Formanı hazırla", `Rengini (kırmızı ya da beyaz) ve bedenini seç (${v.bedenler[0] ?? "XS"}–${v.bedenler[v.bedenler.length - 1] ?? "4XL"}). Arkaya isim ve numara +${TL(v.yaziUcret)}, 3D logo +${TL(v.logo3dUcret)}; ikisi de isteğe bağlı.`],
    ["Kaporanı bırak", `${TL(v.kapora)} kaporayı IBAN'a gönder, açıklamaya sipariş kodunu yaz.`],
    ["Parti dolsun", `Toplu üretim için ${v.hedef} kişi gerekiyor. Kaporası onaylanan herkes sayılır.`],
    ["Kalanı öde", "Parti dolunca sana yazıyoruz; seçeneklerine göre kalan tutar ödenince üretime giriyor."],
  ];
  // Giristeki kayan serit (Derin, 2026-12-06: "lansman fotolari logonun arkasinda kayarak"): panelden yuklenen
  // lansman fotograflari; az ise gercek forma fotograflariyla tamamlanir. Kesintisiz dongu icin liste iki kez basilir.
  const HAZIR = ["kirmizi-takim", "beyaz-on", "kirmizi-arka", "beyaz-takim", "kirmizi-on", "beyaz-arka"].map((ad) => ({ src: `/img/forma/${ad}.webp`, kesik: true }));
  const yuklu = v.gorseller.map((g) => ({ src: gorselYolu(g), kesik: false }));
  const kayan = yuklu.length >= 6 ? yuklu : [...yuklu, ...HAZIR].slice(0, Math.max(6, yuklu.length));
  return (
    <div className="s-sayfa t-forma">
      <UstMenu />
      <main>
        <section className="fm-giris" aria-labelledby="forma-b">
          <div className="fm-serit" aria-hidden>
            <ul style={{ animationDuration: `${kayan.length * 7}s` }}>
              {[...kayan, ...kayan].map((k, i) => (
                <li key={i} className={k.kesik ? "kesik" : ""}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={k.src} alt="" loading={i < 4 ? "eager" : "lazy"} />
                </li>
              ))}
            </ul>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="fm-kartal" src="/img/logo-bas.webp" alt="" width={654} height={712} />
          <div className="fm-giris-ic kap">
            <p className="fm-ust">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {v.jogo && <img src={gorselYolu(v.jogo)} alt="" />}
              İYTE Futbol × JOGO iş birliği
            </p>
            <h1 id="forma-b" aria-label="İYTE Futbol × JOGO">
              <span>İYTE FUTBOL</span>
              <span className="cizgi">× JOGO</span>
            </h1>
            <p className="fm-giris-soz">İYTE Futbol × JOGO iş birliğiyle hazırlanan topluluk forması. Kırmızı ya da beyaz; bedenini seç, istersen adını ve numaranı yazdır.</p>
            <div className="fm-giris-dugme">
              <a className="btn" href="#siparis">Formanı seç ↓</a>
              {v.gorseller.length > 0 && <a className="btn fm-cizgili" href="#lansman">Lansman fotoğrafları</a>}
            </div>
          </div>
        </section>

        <FormaIstemci hedef={v.hedef} bedenler={v.bedenler} fiyat={v.fiyat} kapora={v.kapora} yaziUcret={v.yaziUcret} logo3dUcret={v.logo3dUcret} gorseller={v.gorseller} jogo={v.jogo} />

        {v.gorseller.length > 0 && (
          <section className="s-bolum kap" id="lansman" aria-labelledby="lansman-b">
            <h2 id="lansman-b" className="s-h2">Lansmandan</h2>
            <ul className="lansman">
              {v.gorseller.map((g, i) => (
                <li key={g.id}>
                  <a href={gorselYolu(g)} target="_blank" rel="noopener noreferrer" aria-label={`${g.aciklama || `Lansman fotoğrafı ${i + 1}`}, büyük aç`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={gorselYolu(g)} alt={g.aciklama || `Lansman fotoğrafı ${i + 1}`} loading="lazy" />
                  </a>
                  {g.aciklama && <span>{g.aciklama}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="s-bolum kap" id="parti" aria-labelledby="parti-b">
          <div className="parti s-kart">
            <div className="parti-ust">
              <h2 id="parti-b">{v.partiNo ? `Parti #${v.partiNo}` : "İlk parti"}</h2>
              <p><strong>{v.onayli}</strong> / {v.hedef} kişi</p>
            </div>
            <div className="cubuk" role="progressbar" aria-valuemin={0} aria-valuemax={v.hedef} aria-valuenow={v.onayli} aria-label="Kaporası onaylanan kişi">
              <span style={{ width: `${oran}%` }} />
            </div>
            <p className="parti-alt">
              {kalan > 0 ? `${kalan} kişi daha gerekiyor.` : "Parti doldu, yeni siparişler sonraki partiye yazılır."}
              {v.bekleyen > 0 && ` ${v.bekleyen} kişinin kaporası onay bekliyor.`}
            </p>
            {v.kisiler.length > 0 && (
              <ul className="kisiler" aria-label="Bu partideki kişiler">
                {v.kisiler.map((k, i) => <li key={i} className={k.onayli ? "onay" : ""}>{k.ad}</li>)}
              </ul>
            )}
          </div>
        </section>

        <section className="s-bolum kap" aria-labelledby="adim-b">
          <h2 id="adim-b" className="s-h2">Nasıl işliyor</h2>
          <ol className="adimlar">
            {adimlar.map(([b, a], i) => (
              <li key={b}><span>{i + 1}</span><h3>{b}</h3><p>{a}</p></li>
            ))}
          </ol>
        </section>

      </main>
      <AltKisim />
    </div>
  );
}
