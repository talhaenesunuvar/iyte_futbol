import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { yetkiGerekli } from "@/lib/yetki";
import { waNumara } from "@/lib/islem";
import { SITE_URL } from "@/lib/site";
import {
  ASAMA_AD, DURUM_AD, GRUP_HARF, MEVKILER, SINIFLAR, SIRALI_ASAMA, basvurular, elemeKuraKaydi, kazanan, oynandi, oyuncuGizli, puanDurumu, renkGecerli, tarihYaz, turnuvaPanel, yerelDeger,
  FORMA_DURUM_AD, type Basvuru, type FormaDurumu, type Gol, type Kart, type Mac, type Oyuncu, type OyuncuGizli, type Takim,
} from "@/lib/turnuva";
import TurnuvaFormu from "../TurnuvaFormu";
import LogoYukle from "../LogoYukle";
import MvpFormu from "../MvpFormu";
import OnayliDugme from "@/components/OnayliDugme";
import PaylasDugmesi from "@/app/turnuva/PaylasDugmesi";
import Agac from "@/app/turnuva/Agac";
import "@/app/turnuva/turnuva.css";
import {
  basvuruAcKapatAction, basvuruOnaylaAction, basvuruReddetAction, elemeOlusturAction, golEkleAction, golSilAction, grupFiksturuAction,
  kadroTopluAction, kartEkleAction, kartSilAction, kuraCekAction, macKaydetAction, oyuncuEkleAction, oyuncuGuncelleAction, oyuncuSilAction,
  takimEkleAction, takimGuncelleAction, takimSilAction, turnuvaSilAction, elemeKuraCekAction, cezaEkleAction, cezaKaldirAction,
} from "../islemler";
import { elemeOynanan, elemeTorbalari } from "@/lib/eleme-kura";

export const metadata = { title: "Turnuva yönet" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ hata?: string | string[] }> };

export default async function TurnuvaYonet({ params, searchParams }: Props) {
  await yetkiGerekli();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const v = await turnuvaPanel(id);
  if (!v) notFound();
  const hataH = (await searchParams).hata;
  const hata = Array.isArray(hataH) ? hataH[0] : hataH;
  const { turnuva: t, takimlar, maclar, goller, oyuncular, kartlar, cezalar } = v;
  const gizli = await oyuncuGizli(id);
  const bv = await basvurular(id);
  const bekleyen = bv.filter((b) => b.durum === "bekliyor");
  const puan = puanDurumu(takimlar, maclar, cezalar);
  const grupMac = maclar.filter((m) => m.asama === "grup");
  const elemeMac = maclar.filter((m) => m.asama !== "grup");
  const asamalar = SIRALI_ASAMA.filter((a) => maclar.some((m) => m.asama === a));
  const G = Math.max(1, Math.round(t.kontenjan / 4));
  const T = t.id;
  // Eleme agaci on kosullari tiklamadan once gorunsun (eskiden yalniz Onayla'dan sonra ?hata= ile donuyordu)
  const elemeTor = elemeTorbalari(puan);
  const elemeHata = "hata" in elemeTor ? elemeTor.hata : null;
  const grupEksik = grupMac.filter((m) => !oynandi(m)).length;
  const elemeOynananSay = elemeOynanan(maclar, goller);
  const elemeKura = await elemeKuraKaydi(T);

  return (
    <>
      <div className="y-baslik">
        <div>
          <p className="y-soluk"><Link href="/yonetim/turnuva">← Turnuvalar</Link></p>
          <h1>{t.ad} <span className="y-soluk">{t.sezon}</span></h1>
        </div>
        <div className="y-dugmeler">
          {t.aktif && <span className="y-rozet yesil">Sitede</span>}
          <span className="y-rozet gri">{DURUM_AD[t.durum]}</span>
          <Link className="y-btn ikincil kucuk" href="/turnuva" target="_blank">Sayfayı aç ↗</Link>
        </div>
      </div>
      {hata && <p className="y-kart y-hata" role="alert">{hata}</p>}

      <section className="y-kart">
        <details className="y-ac">
          <summary>Turnuva bilgileri ve kurallar</summary>
          <div style={{ marginTop: 14 }}><TurnuvaFormu key={`${t.basvuru_acik}-${t.aktif}-${t.durum}`} varsayilan={{ ...t }} /></div>
        </details>
      </section>

      <section className="y-kart" id="basvurular">
        <div className="y-baslik">
          <h2>Başvurular {bekleyen.length > 0 && <span className="y-rozet kirmizi">{bekleyen.length} bekliyor</span>}</h2>
          <div className="y-dugmeler">
            {/* Derin, 2026-12-01: IYTE Cup basvurusu siteden; Instagram'a /turnuva/basvuru baglantisi konur */}
            <form action={basvuruAcKapatAction}>
              <input type="hidden" name="turnuva_id" value={T} />
              <input type="hidden" name="ac" value={t.basvuru_acik ? "" : "on"} />
              <button className={t.basvuru_acik ? "y-btn ikincil kucuk" : "y-btn kucuk"} type="submit">{t.basvuru_acik ? "Başvuruları kapat" : "Başvuruları aç"}</button>
            </form>
            {t.basvuru_acik && <Link className="y-btn ikincil kucuk" href="/turnuva/basvuru" target="_blank">Başvuru sayfası ↗</Link>}
            {bv.length > 0 && <a className="y-btn ikincil kucuk" href={`/yonetim/turnuva/${T}/basvuru-excel`}>Excel indir</a>}
          </div>
        </div>
        {t.basvuru_acik && <p className="y-soluk">Başvurular açık. Instagram/WhatsApp için bağlantı: <strong>{SITE_URL}/turnuva/basvuru</strong></p>}
        {bv.length === 0 ? <p className="y-bos">Başvuru yok.{!t.basvuru_acik && " Başvurular kapalı."}</p> : (
          <div style={{ display: "grid", gap: 10 }}>
            {bv.map((b) => <BasvuruKarti key={b.id} b={b} T={T} />)}
          </div>
        )}
      </section>

      <section className="y-kart" id="takimlar">
        <div className="y-baslik">
          <div>
            <h2>Takımlar <span className="y-soluk">{takimlar.length} / {t.kontenjan}</span></h2>
            <p className="y-soluk">Oyuncu eklemek için takımın satırındaki &quot;oyuncu →&quot; bağlantısına ya da aşağıdaki Kadrolar bölümüne git.</p>
          </div>
          <details className="y-ac">
            <summary>Kura çek</summary>
            <form action={kuraCekAction} className="y-dugmeler" style={{ marginTop: 8 }}>
              <input type="hidden" name="turnuva_id" value={T} />
              <span className="y-soluk">{G} gruba her torbadan birer takım dağıtılır; mevcut gruplar değişir.</span>
              <button className="y-btn" type="submit">Kurayı çek</button>
            </form>
            {/* Kura ekrani: cekilen kuranin sirasini animasyonla oynatir (etkinlikte tam ekran projeksiyon) */}
            <div className="y-dugmeler" style={{ marginTop: 8 }}>
              <span className="y-soluk">Çekilen kura, kura ekranında takım takım animasyonla oynatılır.</span>
              <Link className="y-btn ikincil" href={`/turnuva/kura?t=${T}`} target="_blank" rel="noopener">Canlı kura ekranını aç ↗</Link>
            </div>
          </details>
        </div>
        <form action={takimEkleAction} className="y-satir">
          <input type="hidden" name="turnuva_id" value={T} />
          <label>Takım adı<input name="ad" maxLength={60} required /></label>
          <label>Torba<input name="torba" type="number" min={1} max={8} /></label>
          <label>Grup<GrupSec ad="grup" deger={null} G={G} /></label>
          <label>Renk<input name="renk" type="color" defaultValue="#8B151A" /></label>
          <div><button className="y-btn" type="submit">Takım ekle</button></div>
        </form>
        {takimlar.length > 0 && (
          <div className="y-tablo-kap">
            <table className="y-tablo">
              <thead><tr><th>Takım</th><th>Torba</th><th>Grup</th><th>Renk</th><th>Logo</th><th>Kadro</th><th></th></tr></thead>
              <tbody>
                {takimlar.map((k) => {
                  const fid = `tk-${k.id}`;
                  return (
                    <tr key={k.id}>
                      <td><input form={fid} name="ad" defaultValue={k.ad} maxLength={60} aria-label="Takım adı" /></td>
                      <td style={{ width: 90 }}><input form={fid} name="torba" type="number" min={1} max={8} defaultValue={k.torba ?? ""} aria-label="Torba" /></td>
                      <td style={{ width: 90 }}><GrupSec form={fid} ad="grup" deger={k.grup} G={Math.max(G, GRUP_HARF.indexOf(k.grup ?? "A") + 1)} /></td>
                      <td style={{ width: 64 }}><input form={fid} name="renk" type="color" defaultValue={renkGecerli(k.renk) ? k.renk : "#B2B5B9"} aria-label="Takım rengi" style={{ padding: 2, height: 36 }} /></td>
                      <td><LogoYukle formId={fid} mevcut={k.logo_v ? `/turnuva/logo/${k.id}?v=${k.logo_v}` : null} /></td>
                      <td style={{ whiteSpace: "nowrap" }}><a href={`#kadro-${k.id}`}>{oyuncular.filter((o) => o.takim_id === k.id).length} oyuncu →</a></td>
                      <td className="sag" style={{ whiteSpace: "nowrap" }}>
                        <form id={fid} action={takimGuncelleAction} className="y-satirici">
                          <input type="hidden" name="id" value={k.id} /><input type="hidden" name="turnuva_id" value={T} />
                          <button className="y-btn ikincil kucuk" type="submit">Kaydet</button>
                        </form>{" "}
                        <form action={takimSilAction} className="y-satirici">
                          <input type="hidden" name="id" value={k.id} /><input type="hidden" name="turnuva_id" value={T} />
                          <button className="y-btn tehlike kucuk" type="submit" title="Takımın maçları boşa düşer, golleri silinir">Sil</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* PUAN CEZALARI (Derin, 2026-12-09): puan durumunda takimin puanindan dusulur; sitede takimin yaninda bordo
          isaret cikar, dokununca sebep gorunur. Eleme kurasi/sabit eslesme de cezali siralamayi kullanir. */}
      <section className="y-kart" id="cezalar">
        <div>
          <h2>Puan cezaları {cezalar.length > 0 && <span className="y-soluk">{cezalar.length} ceza</span>}</h2>
          <p className="y-soluk">Verilen puan, grup puan durumunda takımın puanından düşülür ve sıralama buna göre yapılır. Sebep sitede herkese açık görünür.</p>
        </div>
        {takimlar.length === 0 ? <p className="y-bos">Önce takım ekle.</p> : (
          <form action={cezaEkleAction} className="y-satir">
            <input type="hidden" name="turnuva_id" value={T} />
            <label>Takım
              <select name="takim_id" required defaultValue="">
                <option value="" disabled>Takım seç</option>
                {takimlar.map((k) => <option key={k.id} value={k.id}>{k.ad}{k.grup ? ` (${k.grup})` : ""}</option>)}
              </select>
            </label>
            <label>Silinecek puan<input name="puan" type="number" min={1} max={30} defaultValue={3} required /></label>
            <label style={{ gridColumn: "span 2" }}>Sebep<input name="sebep" minLength={3} maxLength={200} required placeholder="Örn. Tribünde küfürlü tezahürat (A Grubu 2. maç)" /></label>
            <div><button className="y-btn" type="submit">Puan cezası ver</button></div>
          </form>
        )}
        {cezalar.length > 0 && (
          <div className="y-tablo-kap">
            <table className="y-tablo">
              <thead><tr><th>Takım</th><th>Puan</th><th>Sebep</th><th>Tarih</th><th></th></tr></thead>
              <tbody>
                {[...cezalar].reverse().map((c) => (
                  <tr key={c.id}>
                    <td><strong>{takimlar.find((k) => k.id === c.takim_id)?.ad ?? "?"}</strong></td>
                    <td><span className="y-rozet kirmizi">−{c.puan}</span></td>
                    <td style={{ overflowWrap: "anywhere" }}>{c.sebep}</td>
                    <td className="y-soluk" style={{ whiteSpace: "nowrap" }}>{tarihYaz(c.olusturma, true)}</td>
                    <td className="sag">
                      <form action={cezaKaldirAction} className="y-satirici">
                        <input type="hidden" name="id" value={c.id} /><input type="hidden" name="turnuva_id" value={T} />
                        <OnayliDugme className="y-btn tehlike kucuk" title="Ceza kaldırılır, puan geri gelir" soru={`${takimlar.find((k) => k.id === c.takim_id)?.ad ?? "Takım"} için −${c.puan} puan cezası kaldırılsın mı?`}>Kaldır</OnayliDugme>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="y-kart" id="kadrolar">
        <h2>Kadrolar <span className="y-soluk">{oyuncular.length} oyuncu</span></h2>
        <p className="y-soluk">
          Takımı aç, oyuncuyu tek tek ya da toplu ekle. <strong>Bölüm ve öğrenci no yalnızca bu panelde görünür</strong>; sitede ad, numara, yaş,
          gol, asist ve kartlar çıkar. Toplu eklemede her satıra bir oyuncu: &quot;10 Ahmet Yılmaz&quot;; yaş ve bölümü sonra tablodan doldur.
        </p>
        {takimlar.length === 0 ? <p className="y-bos">Önce takım ekle.</p> : (
          <div style={{ display: "grid", gap: 8 }}>
            {takimlar.map((k) => (
              <KadroPanel key={k.id} k={k} T={T} oyuncular={oyuncular.filter((o) => o.takim_id === k.id)} gizli={gizli} />
            ))}
          </div>
        )}
      </section>

      <section className="y-kart" id="maclar">
        <div className="y-baslik">
          <h2>Maçlar</h2>
          <div className="y-dugmeler">
            <details className="y-ac">
              <summary>{grupMac.length ? "Grup fikstürünü yeniden oluştur" : "Grup fikstürü oluştur"}</summary>
              <form action={grupFiksturuAction} className="y-dugmeler" style={{ marginTop: 8 }}>
                <input type="hidden" name="turnuva_id" value={T} />
                <span className="y-soluk">{grupMac.length ? `Mevcut ${grupMac.length} grup maçı ve golleri silinir.` : "Grup içi tek devre."}</span>
                <button className={grupMac.length ? "y-btn tehlike" : "y-btn"} type="submit">Onayla</button>
              </form>
            </details>
          </div>
        </div>
        {/* ELEME AGACI: iki ayri yol. (1) Kura: 1.ler ile baska grubun 2.leri rastgele eslesir, cekim canli ekranda oynatilir.
            (2) Sabit: A1-B2, C1-D2 ... Ikisi de mevcut eleme maclarini silip agaci bastan kurar. */}
        {/* Derin, 2026-12-01 ("bu da olmamis", panel Maclar ekran goruntusu): eleme adimlari karisik duruyordu.
            Simdi: durum satiri + ana yol (eleme kurasi) acik; sabit eslesme "gelismis"; kurulan agac gorsel olarak panelde. */}
        <div className="y-eleme">
          <p className="y-eleme-durum">
            <strong>Eleme turu</strong>
            {grupMac.length > 0 ? <span className={grupEksik === 0 ? "y-rozet yesil" : "y-rozet sari"}>Grup maçları {grupMac.length - grupEksik}/{grupMac.length}</span> : <span className="y-rozet gri">Grup fikstürü yok</span>}
            <span className={elemeKura.kura ? "y-rozet yesil" : "y-rozet gri"}>{elemeKura.kura ? `Eleme kurası çekildi${elemeKura.zaman ? ` · ${tarihYaz(elemeKura.zaman)}` : ""}` : elemeMac.length ? "Ağaç sabit eşleşmeyle kuruldu" : "Eleme kurası çekilmedi"}</span>
            {elemeMac.length > 0 && <span className="y-rozet gri">Eleme maçları {elemeOynananSay}/{elemeMac.length} sonuçlu</span>}
          </p>
          <details className="y-ac" id="eleme-kura" open={elemeMac.length === 0}>
            <summary>Eleme kurası çek <span className="y-soluk">(1.ler – başka grubun 2.leri, kura ile)</span></summary>
            <form action={elemeKuraCekAction} className="y-form" style={{ marginTop: 8 }}>
              <input type="hidden" name="turnuva_id" value={T} />
              <span className="y-soluk">
                Grup birincileri bir torbaya, ikincileri diğerine konur; her birinci <strong>başka bir grubun</strong> ikincisiyle rastgele eşleşir.
                Eşleşmeler eleme ağacının ilk turu olur, çekim sırası canlı eleme kurası ekranında oynatılır.
                {elemeKura.zaman && <> Son eleme kurası: {tarihYaz(elemeKura.zaman)}.</>}
              </span>
              <ElemeUyari hata={elemeHata} grupEksik={grupEksik} grupMacYok={grupMac.length === 0} elemeMac={elemeMac.length} oynanan={elemeOynananSay} />
              <div className="y-dugmeler">
                <button className={elemeMac.length ? "y-btn tehlike" : "y-btn"} type="submit" disabled={!!elemeHata}>{elemeMac.length ? "Eleme kurasını yeniden çek" : "Eleme kurasını çek"}</button>
                <Link className="y-btn ikincil" href={`/turnuva/kura/eleme?t=${T}`} target="_blank" rel="noopener">Canlı eleme kurası ekranını aç ↗</Link>
              </div>
            </form>
          </details>
          <details className="y-ac">
            <summary className="y-soluk">Gelişmiş: kurasız sabit eşleşme <span className="y-soluk">(A1–B2, C1–D2 …)</span></summary>
            <form action={elemeOlusturAction} className="y-form" style={{ marginTop: 8 }}>
              <input type="hidden" name="turnuva_id" value={T} />
              <span className="y-soluk">Kura çekilmez; eşleşme grup sırasına göre sabittir. Kayıtlı eleme kurası varsa silinir.</span>
              <ElemeUyari hata={elemeHata} grupEksik={grupEksik} grupMacYok={grupMac.length === 0} elemeMac={elemeMac.length} oynanan={elemeOynananSay} />
              <div className="y-dugmeler">
                <button className={elemeMac.length ? "y-btn tehlike" : "y-btn"} type="submit" disabled={!!elemeHata}>{elemeMac.length ? "Sabit eşleşmeyle yeniden oluştur" : "Sabit eşleşmeyle oluştur"}</button>
              </div>
            </form>
          </details>
        </div>
        {elemeMac.length > 0 && (
          <details className="y-ac" open>
            <summary>Eleme ağacı <span className="y-soluk">(sitede görünen hâli; maça dokun, aşağıda düzenle)</span></summary>
            <div className="t-tur y-agac"><Agac maclar={elemeMac} takimlar={takimlar} panel /></div>
          </details>
        )}
        {puan.size > 0 && (
          <details className="y-ac">
            <summary>Puan durumu ve paylaşım</summary>
            <div className="y-izgara" style={{ marginTop: 10 }}>
              {[...puan.entries()].map(([g, s]) => (
                <div key={g} className="y-soluk" style={{ display: "grid", gap: 6, justifyItems: "start" }}>
                  <span><strong>{g}:</strong> {s.map((x, i) => `${i + 1}. ${x.takim.ad} (${x.P}${x.CZ ? `, ceza −${x.CZ}` : ""})`).join(", ")}</span>
                  <PaylasDugmesi yol={`/turnuva/gorsel/grup/${g}?t=${T}`} dosya={`${t.ad}-${g}-grubu`} etiket={`${g} grubu görseli`} sinif="y-btn ikincil kucuk" />
                </div>
              ))}
              {elemeMac.length > 0 && <PaylasDugmesi yol={`/turnuva/gorsel/agac?t=${T}`} dosya={`${t.ad}-eleme-agaci`} etiket="Eleme ağacı görseli" sinif="y-btn ikincil kucuk" />}
            </div>
          </details>
        )}
        {maclar.length === 0 && <p className="y-bos">Maç yok. Takımları gruplara yerleştirip grup fikstürünü oluştur.</p>}
        {asamalar.map((a) => (
          <details key={a} className="y-ac" open={a !== "grup" || elemeMac.length === 0}>
            <summary>{ASAMA_AD[a]} <span className="y-soluk">({maclar.filter((m) => m.asama === a).filter(oynandi).length}/{maclar.filter((m) => m.asama === a).length} oynandı)</span></summary>
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              {maclar.filter((m) => m.asama === a).map((m) => <MacKarti key={`${m.id}-${m.ev_id}-${m.dep_id}-${m.ev_gol}-${m.dep_gol}-${m.ev_pen}-${m.dep_pen}`} m={m} T={T} takimlar={takimlar} oyuncular={oyuncular} goller={goller.filter((g) => g.mac_id === m.id)} kartlar={kartlar.filter((x) => x.mac_id === m.id)} />)}
            </div>
          </details>
        ))}
      </section>

      <section className="y-kart">
        <details className="y-ac">
          <summary>Turnuvayı sil</summary>
          <form action={turnuvaSilAction} className="y-dugmeler" style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={T} />
            <span className="y-soluk">Takımlar, maçlar, goller ve başvurular dahil her şey kalıcı olarak silinir.</span>
            <button className="y-btn tehlike" type="submit">Kalıcı olarak sil</button>
          </form>
        </details>
      </section>
    </>
  );
}

function Alan({ ad, children }: { ad: string; children: ReactNode }) {
  return <div style={{ display: "grid", gap: 2, minWidth: 0 }}><dt className="y-soluk" style={{ fontSize: 12, fontWeight: 700 }}>{ad}</dt><dd style={{ margin: 0, overflowWrap: "anywhere" }}>{children}</dd></div>;
}

// Basvuru karti (2026-12-09: resmi basvuru formunun tum alanlari). Eski kayitlarda yeni alanlar bos: kaptan/eposta gosterilir.
// Onaylanan basvurunun kadrosu takima aktarilir ("Ad Soyad – Okul No – Bölüm – Telefon": ad, ogrenci no, bolum; telefon yazilmaz).
function BasvuruKarti({ b, T }: { b: Basvuru; T: number }) {
  const [surum, onayIso] = b.onaylar.split(" ");
  const onayZaman = onayIso && !Number.isNaN(Date.parse(onayIso)) ? tarihYaz(onayIso, true) : "";
  const kadro = b.oyuncular.split("\n").filter((x) => x.trim());
  const ig = b.instagram.replace(/^@/, "");
  return (
    <article style={{ border: "1px solid var(--y-cizgi)", borderRadius: "var(--k-m)", padding: 14, display: "grid", gap: 12, background: b.durum === "bekliyor" ? "#FFFDF6" : "#fff" }}>
      <div className="y-baslik">
        <h3 style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {b.takim_ad}
          <span className={`y-rozet ${b.durum === "bekliyor" ? "sari" : b.durum === "onaylandi" ? "yesil" : "gri"}`}>{b.durum === "bekliyor" ? "Bekliyor" : b.durum === "onaylandi" ? "Onaylandı" : "Reddedildi"}</span>
        </h3>
        {b.durum === "bekliyor" && (
          <div className="y-dugmeler">
            <form action={basvuruOnaylaAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="turnuva_id" value={T} /><button className="y-btn kucuk" type="submit" title="Takım oluşturulur, kadro takıma aktarılır">Onayla</button></form>
            <form action={basvuruReddetAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="turnuva_id" value={T} /><button className="y-btn tehlike kucuk" type="submit">Reddet</button></form>
          </div>
        )}
      </div>
      <dl style={{ display: "grid", gap: "10px 18px", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", margin: 0 }}>
        <Alan ad="Instagram">{ig ? <a href={`https://www.instagram.com/${encodeURIComponent(ig)}/`} target="_blank" rel="noopener noreferrer">@{ig}</a> : "—"}</Alan>
        <Alan ad="Kaptan">{b.kaptan_bilgi || b.kaptan}</Alan>
        <Alan ad="Kaptan telefonu (WhatsApp)"><a href={`https://wa.me/${waNumara(b.telefon)}`} target="_blank" rel="noopener noreferrer">0{b.telefon}</a>{b.eposta && <><br /><span className="y-soluk">{b.eposta}</span></>}</Alan>
        <Alan ad="Kulüpler Birliği temsilcisi">{b.temsilci || "—"}</Alan>
        <Alan ad="Özel forma">{FORMA_DURUM_AD[b.forma_durumu as FormaDurumu] ?? (b.forma_durumu || "—")}</Alan>
        <Alan ad="Onaylar">{onayZaman ? `Tümü işaretlendi · ${onayZaman}${surum ? ` (${surum})` : ""}` : "—"}<br /><span className="y-soluk">Başvuru: {tarihYaz(new Date(b.olusturma).toISOString(), true)}</span></Alan>
      </dl>
      <details>
        <summary className="y-soluk" style={{ cursor: "pointer" }}>Kadro: {kadro.length} oyuncu</summary>
        <ol style={{ margin: "8px 0 0", paddingLeft: 22, display: "grid", gap: 3 }}>{kadro.map((x, i) => <li key={i} style={{ overflowWrap: "anywhere" }}>{x}</li>)}</ol>
      </details>
    </article>
  );
}

// Eleme agaci formlarinin uyarilari: on kosul hatasi (dugme kapali), eksik grup maclari, silinecek maclar,
// oynanmis eleme maci varsa zorunlu onay kutusu (sunucu da "onay" olmadan reddeder).
function ElemeUyari({ hata, grupEksik, grupMacYok, elemeMac, oynanan }: { hata: string | null; grupEksik: number; grupMacYok: boolean; elemeMac: number; oynanan: number }) {
  if (hata) return <p className="y-hata" role="alert">{hata} Takımların grubunu Takımlar bölümünden düzelt.</p>;
  return (
    <>
      {/* Denetim 2026-12-01: fikstur yokken kura uyarisiz cekiliyor, birinci/ikinci alfabetik seciliyordu */}
      {grupMacYok && <span className="y-hata">⚠ Grup fikstürü oluşturulmamış: hiç grup maçı yok, sıralama puana göre değil ada göre çıkar. Önce grup maçlarını oluşturup oyna.</span>}
      {grupEksik > 0 && <span className="y-soluk">⚠ {grupEksik} grup maçı henüz oynanmadı; sıralama bugünkü puan durumuna göre alınır.</span>}
      {elemeMac > 0 && oynanan === 0 && <span className="y-soluk">Mevcut {elemeMac} eleme maçı silinip yeniden kurulur.</span>}
      {oynanan > 0 && (
        <label className="y-onay y-hata">
          <input type="checkbox" name="onay" required /> {oynanan} eleme maçının sonucu girilmiş; bu sonuçların ve gollerin silineceğini anlıyorum.
        </label>
      )}
    </>
  );
}

function GrupSec({ ad, deger, G, form }: { ad: string; deger: string | null; G: number; form?: string }) {
  return (
    <select name={ad} defaultValue={deger ?? ""} form={form} aria-label="Grup">
      <option value="">—</option>
      {GRUP_HARF.slice(0, Math.max(1, G)).map((h) => <option key={h} value={h}>{h}</option>)}
    </select>
  );
}

function MacKarti({ m, T, takimlar, oyuncular, goller, kartlar }: { m: Mac; T: number; takimlar: Takim[]; oyuncular: Oyuncu[]; goller: Gol[]; kartlar: Kart[] }) {
  const ad = (id: number | null) => (id === null ? "Belli değil" : takimlar.find((k) => k.id === id)?.ad ?? "?");
  const k = kazanan(m);
  const eleme = m.asama !== "grup";
  const fid = `mf-${m.id}`;
  return (
    <div id={`mac-${m.id}`} style={{ border: "1px solid var(--y-cizgi)", borderRadius: "var(--k-m)", padding: 12, display: "grid", gap: 10 }}>
      <form id={fid} action={macKaydetAction} className="y-satir">
        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="turnuva_id" value={T} />
        {eleme ? (
          <>
            <label>Ev{m.sira ? ` (#${m.sira})` : ""}<TakimSec ad="ev_id" deger={m.ev_id} takimlar={takimlar} /></label>
            <label>Deplasman<TakimSec ad="dep_id" deger={m.dep_id} takimlar={takimlar} /></label>
          </>
        ) : (
          <div style={{ alignSelf: "center", gridColumn: "1 / -1" }}>
            <span className="y-rozet gri">{m.grup}</span> <strong style={{ color: k === m.ev_id && k ? "var(--bordo)" : undefined }}>{ad(m.ev_id)}</strong>
            <span className="y-soluk"> – </span><strong style={{ color: k === m.dep_id && k ? "var(--bordo)" : undefined }}>{ad(m.dep_id)}</strong>
          </div>
        )}
        <label>Tarih-saat<input name="zaman" type="datetime-local" defaultValue={yerelDeger(m.zaman)} /></label>
        <label>Saha<input name="saha" defaultValue={m.saha} maxLength={60} /></label>
        <label>Hakem<input name="hakem" defaultValue={m.hakem} maxLength={60} placeholder="Ad Soyad" /></label>
        <label>Skor
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input name="ev_gol" type="number" min={0} max={99} defaultValue={m.ev_gol ?? ""} aria-label="Ev golü" style={{ width: 64 }} />–
            <input name="dep_gol" type="number" min={0} max={99} defaultValue={m.dep_gol ?? ""} aria-label="Deplasman golü" style={{ width: 64 }} />
          </span>
        </label>
        {eleme && (
          <label>Penaltı
            <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input name="ev_pen" type="number" min={0} max={99} defaultValue={m.ev_pen ?? ""} aria-label="Ev penaltı" style={{ width: 64 }} />–
              <input name="dep_pen" type="number" min={0} max={99} defaultValue={m.dep_pen ?? ""} aria-label="Deplasman penaltı" style={{ width: 64 }} />
            </span>
          </label>
        )}
        <div className="y-dugmeler">
          <button className="y-btn" type="submit">Kaydet</button>
          {m.ev_id !== null && m.dep_id !== null && <Link className="y-btn ikincil" href={`/yonetim/turnuva/mac/${m.id}`}>{m.canli ? "● Canlı yönet" : "Canlı yönet"}</Link>}
          {oynandi(m) && m.ev_id !== null && m.dep_id !== null && <PaylasDugmesi yol={`/turnuva/gorsel/mac/${m.id}`} dosya={`mac-${m.id}`} etiket="Görsel" sinif="y-btn ikincil" />}
          {m.canli && <span className="y-rozet kirmizi">CANLI</span>}
        </div>
      </form>
      {m.ev_id !== null && m.dep_id !== null && (
        <details className="y-ac" open={oynandi(m) && m.mvp_id === null && !m.mvp_ad}>
          <summary>⭐ Maçın oyuncusu{mvpAdi(m, oyuncular) ? <>: <strong>{mvpAdi(m, oyuncular)}</strong></> : <span className="y-soluk"> (işaretlenmedi)</span>}</summary>
          <div style={{ marginTop: 8 }}><MvpFormu m={m} T={T} takimlar={takimlar} oyuncular={oyuncular} /></div>
        </details>
      )}
      {m.ev_id !== null && m.dep_id !== null && (
        <details className="y-ac">
          <summary>Goller ({goller.length})</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {goller.map((g) => (
              <form key={g.id} action={golSilAction} className="y-dugmeler">
                <input type="hidden" name="id" value={g.id} /><input type="hidden" name="turnuva_id" value={T} />
                <span>{g.dakika ? `${g.dakika}'` : "–"} <strong>{g.oyuncu}</strong>{g.asist && <span className="y-soluk"> (asist: {g.asist})</span>} <span className="y-soluk">{ad(g.takim_id)}</span></span>
                <button className="y-btn tehlike kucuk" type="submit">Sil</button>
              </form>
            ))}
            <form action={golEkleAction} className="y-satir">
              <input type="hidden" name="mac_id" value={m.id} /><input type="hidden" name="turnuva_id" value={T} />
              <label>Golü atan<GolcuSec m={m} takimlar={takimlar} oyuncular={oyuncular} /></label>
              <label>Adı (listede yoksa)<input name="oyuncu" maxLength={60} placeholder="Diğer seçiliyse" /></label>
              <label>Asist<AsistSec m={m} takimlar={takimlar} oyuncular={oyuncular} /></label>
              <label>Asist adı (listede yoksa)<input name="asist_ad" maxLength={60} /></label>
              <label>Dakika<input name="dakika" type="number" min={1} max={130} /></label>
              <div><button className="y-btn ikincil" type="submit">Gol ekle</button></div>
            </form>
          </div>
        </details>
      )}
      {m.ev_id !== null && m.dep_id !== null && (
        <details className="y-ac">
          <summary>Kartlar ({kartlar.length}){kartlar.length > 0 && <> · <KartSay l={kartlar} /></>}</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {kartlar.map((x) => (
              <form key={x.id} action={kartSilAction} className="y-dugmeler">
                <input type="hidden" name="id" value={x.id} /><input type="hidden" name="turnuva_id" value={T} />
                <span><KartIkon renk={x.renk} /> {x.dakika ? `${x.dakika}'` : "–"} <strong>{x.oyuncu}</strong> <span className="y-soluk">{ad(x.takim_id)}</span></span>
                <button className="y-btn tehlike kucuk" type="submit">Sil</button>
              </form>
            ))}
            <form action={kartEkleAction} className="y-satir">
              <input type="hidden" name="mac_id" value={m.id} /><input type="hidden" name="turnuva_id" value={T} />
              <label>Oyuncu<GolcuSec m={m} takimlar={takimlar} oyuncular={oyuncular} /></label>
              <label>Adı (listede yoksa)<input name="oyuncu" maxLength={60} placeholder="Diğer seçiliyse" /></label>
              <label>Kart
                <select name="renk" defaultValue="sari">
                  <option value="sari">Sarı kart</option>
                  <option value="kirmizi">Kırmızı kart</option>
                </select>
              </label>
              <label>Dakika<input name="dakika" type="number" min={1} max={130} /></label>
              <div><button className="y-btn ikincil" type="submit">Kart ekle</button></div>
            </form>
          </div>
        </details>
      )}
    </div>
  );
}

const mvpAdi = (m: Mac, oyuncular: Oyuncu[]) => (m.mvp_id !== null ? oyuncular.find((o) => o.id === m.mvp_id)?.ad ?? "" : m.mvp_ad);

function TakimSec({ ad, deger, takimlar }: { ad: string; deger: number | null; takimlar: Takim[] }) {
  return (
    <select name={ad} defaultValue={deger ?? ""}>
      <option value="">— Belli değil —</option>
      {takimlar.map((k) => <option key={k.id} value={k.id}>{k.ad}{k.grup ? ` (${k.grup})` : ""}</option>)}
    </select>
  );
}

// Gol atan: iki takimin kadrolari (o:<id>) + her takim icin "Diger" (t:<id>, ad serbest yazilir)
function GolcuSec({ m, takimlar, oyuncular }: { m: Mac; takimlar: Takim[]; oyuncular: Oyuncu[] }) {
  const taraf = [m.ev_id, m.dep_id].filter((x): x is number => x !== null);
  return (
    <select name="kim" defaultValue={`t:${m.ev_id}`}>
      {taraf.map((tid) => {
        const k = takimlar.find((x) => x.id === tid);
        return (
          <optgroup key={tid} label={k?.ad ?? "?"}>
            {oyuncular.filter((o) => o.takim_id === tid).map((o) => <option key={o.id} value={`o:${o.id}`}>{o.numara !== null ? `${o.numara} · ` : ""}{o.ad}</option>)}
            <option value={`t:${tid}`}>Diğer ({k?.ad})</option>
          </optgroup>
        );
      })}
    </select>
  );
}

function AsistSec({ m, takimlar, oyuncular }: { m: Mac; takimlar: Takim[]; oyuncular: Oyuncu[] }) {
  const taraf = [m.ev_id, m.dep_id].filter((x): x is number => x !== null);
  return (
    <select name="asist" defaultValue="">
      <option value="">Asist yok / yazacağım</option>
      {taraf.map((tid) => (
        <optgroup key={tid} label={takimlar.find((x) => x.id === tid)?.ad ?? "?"}>
          {oyuncular.filter((o) => o.takim_id === tid).map((o) => <option key={o.id} value={`a:${o.id}`}>{o.numara !== null ? `${o.numara} · ` : ""}{o.ad}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function KartIkon({ renk }: { renk: Kart["renk"] }) {
  return <span aria-label={renk === "sari" ? "Sarı kart" : "Kırmızı kart"} style={{ display: "inline-block", width: 10, height: 14, borderRadius: 2, verticalAlign: "-2px", background: renk === "sari" ? "#F2C200" : "#C62828" }} />;
}
function KartSay({ l }: { l: Kart[] }) {
  const s = l.filter((x) => x.renk === "sari").length, k = l.length - s;
  return <span className="y-soluk">{s > 0 && <>{s} sarı</>}{s > 0 && k > 0 && ", "}{k > 0 && <>{k} kırmızı</>}</span>;
}

function Secim({ form, ad, l, deger, etiket }: { form?: string; ad: string; l: readonly string[]; deger: string; etiket?: string }) {
  return (
    <select form={form} name={ad} defaultValue={deger} aria-label={etiket}>
      <option value="">—</option>
      {l.map((x) => <option key={x} value={x}>{x}</option>)}
    </select>
  );
}

// Takim kadrosu: her oyuncu bir satir (form niteligiyle satir ici duzenleme), altta tekli ve toplu ekleme
function KadroPanel({ k, T, oyuncular, gizli }: { k: Takim; T: number; oyuncular: Oyuncu[]; gizli: Map<number, OyuncuGizli> }) {
  return (
    <details className="y-ac" id={`kadro-${k.id}`}>
      <summary>{k.ad} <span className="y-soluk">({oyuncular.length} oyuncu)</span></summary>
      <div style={{ display: "grid", gap: 12, marginTop: 8 }}>
        {oyuncular.length > 0 && (
          <div className="y-tablo-kap">
            <table className="y-tablo">
              <thead><tr><th>No</th><th>Foto</th><th>Ad soyad</th><th>Mevki</th><th>Yaş</th><th>Bölüm</th><th>Sınıf</th><th>Öğrenci no <span className="y-soluk">(gizli)</span></th><th></th></tr></thead>
              <tbody>
                {oyuncular.map((o) => {
                  const fid = `oy-${o.id}`, g = gizli.get(o.id);
                  return (
                    <tr key={o.id}>
                      <td style={{ width: 70 }}><input form={fid} name="numara" type="number" min={0} max={99} defaultValue={o.numara ?? ""} aria-label="Forma no" /></td>
                      <td style={{ whiteSpace: "nowrap" }}><LogoYukle formId={fid} alan="foto" dugme="Foto" kirp mevcut={o.foto_v ? `/turnuva/oyuncu/${o.id}/foto?v=${o.foto_v}` : null} /></td>
                      <td><input form={fid} name="ad" defaultValue={o.ad} maxLength={60} required aria-label="Ad soyad" /></td>
                      <td style={{ width: 120 }}><Secim form={fid} ad="mevki" l={MEVKILER} deger={o.mevki} etiket="Mevki" /></td>
                      <td style={{ width: 70 }}><input form={fid} name="yas" type="number" min={10} max={80} defaultValue={o.yas ?? ""} aria-label="Yaş" /></td>
                      <td><input form={fid} name="bolum" defaultValue={o.bolum} maxLength={80} aria-label="Bölüm" placeholder="Bilgisayar Müh." /></td>
                      <td style={{ width: 130 }}><Secim form={fid} ad="sinif" l={SINIFLAR} deger={o.sinif} etiket="Sınıf" /></td>
                      <td style={{ width: 140 }}><input form={fid} name="ogrenci_no" defaultValue={g?.ogrenci_no ?? ""} maxLength={20} inputMode="numeric" aria-label="Öğrenci no" /></td>
                      <td className="sag" style={{ whiteSpace: "nowrap" }}>
                        <form id={fid} action={oyuncuGuncelleAction} className="y-satirici">
                          <input type="hidden" name="id" value={o.id} /><input type="hidden" name="turnuva_id" value={T} />
                          <button className="y-btn ikincil kucuk" type="submit">Kaydet</button>
                        </form>{" "}
                        <form action={oyuncuSilAction} className="y-satirici">
                          <input type="hidden" name="id" value={o.id} /><input type="hidden" name="turnuva_id" value={T} />
                          <button className="y-btn tehlike kucuk" type="submit" title="Golleri ve kartları ad olarak kalır">Sil</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <form action={oyuncuEkleAction} className="y-satir">
          <input type="hidden" name="turnuva_id" value={T} /><input type="hidden" name="takim_id" value={k.id} />
          <label>No<input name="numara" type="number" min={0} max={99} /></label>
          <label>Ad soyad<input name="ad" maxLength={60} required /></label>
          <label>Mevki<Secim ad="mevki" l={MEVKILER} deger="" /></label>
          <label>Yaş<input name="yas" type="number" min={10} max={80} /></label>
          <label>Bölüm<input name="bolum" maxLength={80} /></label>
          <label>Sınıf<Secim ad="sinif" l={SINIFLAR} deger="" /></label>
          <label>Öğrenci no (gizli)<input name="ogrenci_no" maxLength={20} inputMode="numeric" /></label>
          <div><button className="y-btn" type="submit">Oyuncu ekle</button></div>
        </form>
        <details className="y-ac">
          <summary>Toplu ekle (liste yapıştır)</summary>
          <form action={kadroTopluAction} className="y-form" style={{ marginTop: 8 }}>
            <input type="hidden" name="turnuva_id" value={T} /><input type="hidden" name="takim_id" value={k.id} />
            <label>Her satıra bir oyuncu<textarea name="liste" rows={5} placeholder={"1 Mert Kaya\n10 Emre Demir\nCan Aydın"} /></label>
            <div><button className="y-btn ikincil" type="submit">Listeyi ekle</button></div>
          </form>
        </details>
        <p className="y-soluk"><Link href={`/turnuva/takim/${k.id}`} target="_blank">Takım sayfasını sitede aç ↗</Link></p>
      </div>
    </details>
  );
}
