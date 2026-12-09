import { Suspense } from "react";
import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import "../../turnuva.css";
import "../kura.css";
import "./eleme-kura.css";
import UstMenu from "@/components/UstMenu";
import AltKisim from "@/components/AltKisim";
import { OG_BASE, SITE_AD } from "@/lib/site";
import { elemeKuraKaydi, oynandi, puanDurumu, tarihYaz, turnuvaVerisi, turnuvaVerisiIcin } from "@/lib/turnuva";
import { elemeKuraCoz, elemeKuraUzlastir, elemeTorbalari, type ElemeTorbalari } from "@/lib/eleme-kura";
import ElemeKuraSahnesi from "./ElemeKuraSahnesi";

// Eleme kurasi ekrani (Derin, 27-28 Kas): grup birincileri bir torbada, ikinciler digerinde; her birinci baska bir
// grubun ikincisiyle eslesir. Panelde cekilen kuranin sirasini (turnuva.eleme_kura) adim adim oynatir; kayit yoksa
// grup siralamasindan deneme kurasi (istemcide, kaydedilmez). ?t=<id> ile belirli turnuva, yoksa vitrin turnuvasi.
const ACIKLAMA = "İYTE Cup eleme kurası: grup birincileri ve ikincileri nasıl eşleşti, adım adım izle.";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const images = (await parent).openGraph?.images ?? [];
  return {
    title: "Eleme kurası",
    description: ACIKLAMA,
    alternates: { canonical: "/turnuva/kura/eleme" },
    openGraph: { ...OG_BASE, title: `Eleme kurası · ${SITE_AD}`, description: ACIKLAMA, url: "/turnuva/kura/eleme", images },
  };
}

type Props = { searchParams: Promise<{ t?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return (
    <div className="s-sayfa t-tur t-kura">
      {/* searchParams calisma aninda gelir; menu (usePathname) ve icerik Suspense icinde */}
      <Suspense fallback={null}><UstMenu /></Suspense>
      <main>
        <Suspense fallback={<p className="kap kr-bekle">Eleme kurası yükleniyor…</p>}>
          <Icerik searchParams={searchParams} />
        </Suspense>
      </main>
      <AltKisim />
    </div>
  );
}

async function Icerik({ searchParams }: Props) {
  const ham = (await searchParams).t;
  const id = Number(Array.isArray(ham) ? ham[0] : ham);
  const v = Number.isInteger(id) && id > 0 ? await turnuvaVerisiIcin(id) : await turnuvaVerisi();
  if (!v) {
    return (
      <section className="s-giris kap">
        <p className="s-etiket">Turnuva</p>
        <h1>Eleme kurası</h1>
        <p className="s-soz">Henüz turnuva yok. Eleme kurası çekildiğinde burada izleyebileceksin.</p>
      </section>
    );
  }
  const { turnuva: t, takimlar, maclar } = v;
  const kayit = await elemeKuraKaydi(t.id);
  const { asama, adimlar, kayitli } = elemeKuraUzlastir(elemeKuraCoz(kayit.kura), maclar);
  // Kayitli cekimin (ya da panelden kurulan agacin) torbalari: ev = birinci, deplasman = ikinci; grup takimin grubu
  const grup = new Map(takimlar.map((k) => [k.id, k.grup ?? "?"]));
  const kayitTorbalari: ElemeTorbalari | null = asama && adimlar.length ? {
    asama,
    birinciler: [...adimlar].sort((a, b) => (grup.get(a.birinci) ?? "").localeCompare(grup.get(b.birinci) ?? "")).map((a) => ({ takim_id: a.birinci, grup: grup.get(a.birinci)!, yer: 1 })),
    ikinciler: [...adimlar].sort((a, b) => (grup.get(a.ikinci) ?? "").localeCompare(grup.get(b.ikinci) ?? "")).map((a) => ({ takim_id: a.ikinci, grup: grup.get(a.ikinci)!, yer: 2 })),
  } : null;
  // Deneme kurasi: bugunku grup siralamasindan
  const tor = elemeTorbalari(puanDurumu(takimlar, maclar, v.cezalar));
  const grupMac = maclar.filter((m) => m.asama === "grup");
  const eksik = grupMac.filter((m) => !oynandi(m)).length;
  const denemeHata = "hata" in tor ? tor.hata : null;

  return (
    <>
      <section className="kap kr-giris">
        <Link className="kr-geri" href="/turnuva#agac">← Turnuvaya dön</Link>
        <p className="s-etiket">Eleme kurası · {t.sezon}</p>
        <h1>{t.ad}</h1>
        <p className="kr-soz">
          Grup birincileri bir torbada, ikincileri diğerinde. Her birinci, başka bir grubun ikincisiyle eşleşir; aynı gruptan
          iki takım karşılaşmaz. Çekilen eşleşmeler eleme ağacının ilk turu olur.
        </p>
        {!kayitli && !denemeHata && eksik > 0 && <p className="kr-soz ek-uyari">Grup aşamasında {eksik} maç oynanmadı; deneme kurası bugünkü sıralamayı kullanır.</p>}
        <Link className="kr-geri" href={Number.isInteger(id) && id > 0 ? `/turnuva/kura?t=${t.id}` : "/turnuva/kura"}>Grup kurasını izle →</Link>
      </section>
      <ElemeKuraSahnesi
        key={`${t.id}-${kayit.zaman ?? ""}-${adimlar.map((a) => `${a.birinci}.${a.ikinci}`).join()}`}
        baslik={t.ad}
        takimlar={takimlar}
        adimlar={adimlar}
        asama={asama}
        kayitTorbalari={kayitTorbalari}
        denemeTorbalari={"hata" in tor ? null : tor}
        denemeHata={denemeHata}
        kayitli={kayitli}
        zaman={kayitli && kayit.zaman ? tarihYaz(kayit.zaman) : null}
      />
      {t.ornek && <p className="ornek kap kr-ornek">Turnuva verileri örnektir.</p>}
    </>
  );
}
