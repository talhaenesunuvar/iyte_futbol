"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import TakimRozet from "../TakimRozet";
import { azaltilmis } from "@/lib/akici";
import { kuraUret, type KuraAdim, type KuraTakim } from "@/lib/kura";
import {
  CARPAN, Iptal, Oynat, SURE, TamEkranIkon, Top, bekle, kartiAc, kartiUcur, rastgele, sahneyeKaydir as kaydir, topuCikar, useKuraTuslari, useTamEkran,
  type Hiz,
} from "./ortak";

// Kura animasyonu. Her adim: torba vurgulanir ve karisir -> top torbadan cikip sallanir -> acilir, takim gorunur
// -> gruplar arasinda rulet (yalniz bu torbadan henuz takim almamis gruplar) hedefte durur -> kart ucup grubun
// torba yuvasina oturur. Animasyonlar WAAPI + CSS; her calisma AbortController ile iptal edilir, efekt temizlenir.

type Props = {
  baslik: string;
  takimlar: KuraTakim[];
  harfler: string[];
  torbalar: (number | null)[];
  adimlar: KuraAdim[];
  kayitli: boolean;
  zaman: string | null;
};
type Asama = "torba" | "top" | "acil" | "rulet" | "ucus";
type Calisma = { no: number; oyna: boolean };

const torbaAnahtar = (p: number | null) => (p === null ? "x" : String(p));
const torbaAd = (p: number | null) => (p === null ? "Torbasız" : `${p}. torba`);

export default function KuraSahnesi({ baslik, takimlar, harfler, torbalar, adimlar, kayitli, zaman }: Props) {
  const tk = useMemo(() => new Map(takimlar.map((t) => [t.id, t])), [takimlar]);
  const [deneme, setDeneme] = useState<KuraAdim[] | null>(null);
  // kaynak: oynatilacak cekim (kayitli ya da deneme). duzen: oynatma sirasinda kullanicinin sectigi takimlarla
  // yeniden dizilmis hali (Derin, 2026-11-25: "istedigim takima tiklayip secebileyim, benim sectigim yerlessin").
  // Takim->grup eslesmesi DEGISMEZ, yalniz cekilis sirasi degisir; her torbadan her gruba bir takim kurali korunur.
  const kaynak = deneme ?? adimlar;
  const [duzen, setDuzen] = useState<KuraAdim[] | null>(null);
  const sira = duzen ?? kaynak;
  const [secim, setSecim] = useState<number | null>(null);
  const [n, setN] = useState(adimlar.length);
  const [calisma, setCalisma] = useState<Calisma>({ no: 0, oyna: false });
  const [aktif, setAktif] = useState<number | null>(null);
  const [asama, setAsama] = useState<Asama | null>(null);
  const [rulet, setRulet] = useState<{ g: string; kilit: boolean } | null>(null);
  const [yeni, setYeni] = useState<number | null>(null);
  const [hiz, setHiz] = useState<Hiz>("normal");
  const [adimModu, setAdimModu] = useState(false);
  const [duraklat, setDuraklat] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);
  const [bitti, setBitti] = useState(false);

  const sahne = useRef<HTMLElement>(null);
  const katman = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const kart = useRef<HTMLDivElement>(null);
  const hizR = useRef(1);
  const adimR = useRef(false);
  const durR = useRef(false);
  const ileriR = useRef<(() => void) | null>(null);
  const secimR = useRef<number | null>(null);

  useEffect(() => { hizR.current = CARPAN[hiz]; }, [hiz]);
  useEffect(() => {
    adimR.current = adimModu;
    if (!adimModu && !durR.current) ileriR.current?.();
  }, [adimModu]);
  useEffect(() => {
    durR.current = duraklat;
    if (!duraklat && !adimR.current) ileriR.current?.();
  }, [duraklat]);

  const { tamEkran, tamEkranVar, tamEkranDegis } = useTamEkran(sahne);

  // Oynatici: calisma.no degisince onceki iptal edilir; oyna=false ise yalniz iptal (sona atla / sifirla)
  useEffect(() => {
    if (!calisma.oyna) return;
    const ctl = new AbortController();
    const s = ctl.signal;
    const az = azaltilmis();
    const sure = (k: keyof typeof SURE) => SURE[k] * hizR.current;
    const kok = sahne.current!;
    const s2 = [...kaynak];

    // Adim modu ya da duraklatma: dokunma / bosluk / Devam bekler
    const kapi = () => new Promise<void>((ok, red) => {
      if (!adimR.current && !durR.current) return ok();
      setBekliyor(true);
      const birak = () => { ileriR.current = null; red(new Iptal()); };
      ileriR.current = () => { ileriR.current = null; s.removeEventListener("abort", birak); setBekliyor(false); ok(); };
      s.addEventListener("abort", birak, { once: true });
    });

    // Secilen takim siradaki adim olur: kalan adimlar icinde one alinir
    const secileniOneAl = (i: number) => {
      const id = secimR.current;
      secimR.current = null;
      setSecim(null);
      if (id === null) return;
      const j = s2.findIndex((x, k) => k >= i && x.takim_id === id);
      if (j <= i) return;
      const [x] = s2.splice(j, 1);
      s2.splice(i, 0, x);
      flushSync(() => setDuzen([...s2]));
    };

    const adim = async (i: number) => {
      const a = s2[i];
      const anahtar = torbaAnahtar(a.torba);
      flushSync(() => { setAktif(i); setYeni(null); setRulet(null); setAsama("torba"); });

      if (!az) {
        // 1) Torba vurgulanir, icindeki takimlar karisir (CSS .karis)
        await bekle(sure("torba"), s);
        // 2) Top torbadan cikip isik alanina ucar, sallanir
        flushSync(() => setAsama("top"));
        await topuCikar(kok.querySelector(`[data-torba="${anahtar}"]`), top.current, sure, s);
      }

      // 3) Top acilir, takim karti gorunur
      flushSync(() => setAsama("acil"));
      if (!az) await kartiAc(kart.current, sure, s);
      await bekle(az ? 700 : sure("oku"), s);

      // 4) Grup ruleti: yalniz bu torbadan henuz takim almamis gruplar (hedef her zaman dahil)
      const dolu = new Set(s2.slice(0, i).filter((b) => b.torba === a.torba).map((b) => b.grup));
      const uygun = harfler.filter((g) => g === a.grup || !dolu.has(g));
      flushSync(() => setAsama("rulet"));
      if (!az && uygun.length > 1) {
        const hedef = uygun.indexOf(a.grup);
        const bas = rastgele(uygun.length);
        // En az ~6 adim (hizlida ~4) donsun; az aday kaldiysa birkac tur atar
        const tur = Math.max(1, Math.ceil((hizR.current < 1 ? 4 : 6) / uygun.length));
        const adet = tur * uygun.length + ((hedef - bas + uygun.length) % uygun.length) + 1;
        for (let j = 0; j < adet; j++) {
          const g = uygun[(bas + j) % uygun.length];
          flushSync(() => setRulet({ g, kilit: false }));
          // Yavaslayan rulet: 55 ms'den ~240 ms'ye
          const t = j / Math.max(1, adet - 1);
          await bekle((55 + 185 * t * t) * hizR.current, s);
        }
      }
      flushSync(() => setRulet({ g: a.grup, kilit: true }));
      await bekle(az ? 500 : sure("kilit"), s);

      // 5) Kart ucup grubun torba yuvasina oturur
      const kopya = !az && kart.current ? (kart.current.cloneNode(true) as HTMLElement) : null;
      flushSync(() => setAsama("ucus"));
      await kartiUcur(kopya, kart.current, kok.querySelector<HTMLElement>("[data-gelen]"), katman.current, sure("ucus"), s);
      flushSync(() => { setN(i + 1); setYeni(a.takim_id); setAsama(null); setRulet(null); });
      await bekle(az ? 300 : sure("otur"), s);
    };

    (async () => {
      try {
        for (let i = 0; i < s2.length; i++) {
          await kapi();
          secileniOneAl(i);
          await adim(i);
        }
        setAktif(null);
        setBitti(true);
      } catch (e) {
        if (!(e instanceof Iptal)) throw e;
      }
    })();

    const kat = katman.current;
    return () => {
      ctl.abort();
      ileriR.current = null;
      kat?.replaceChildren();
    };
  }, [calisma, kaynak, harfler]);

  // Klavye: bosluk / sag ok / PageDown (sunum kumandasi) = siradaki takim; F = tam ekran
  useKuraTuslari(ileriR, tamEkranDegis);

  function sifirla() {
    secimR.current = null;
    setSecim(null);
    setDuzen(null);
    setAktif(null); setAsama(null); setRulet(null); setYeni(null); setBekliyor(false); setBitti(false); setDuraklat(false);
  }
  // Oynatma baslarken sahneyi menunun altina hizala (tam ekranda gerek yok)
  const sahneyeKaydir = () => kaydir(sahne.current);
  function izle() {
    sifirla();
    sahneyeKaydir();
    setDeneme(null);
    setN(0);
    setCalisma((c) => ({ no: c.no + 1, oyna: true }));
  }
  function denemeBaslat() {
    sifirla();
    sahneyeKaydir();
    setDeneme(kuraUret(takimlar, harfler, rastgele));
    setN(0);
    setCalisma((c) => ({ no: c.no + 1, oyna: true }));
  }
  function sonaAtla() {
    sifirla();
    setN(sira.length);
    setBitti(sira.length > 0);
    setCalisma((c) => ({ no: c.no + 1, oyna: false }));
  }
  function gercegeDon() {
    sifirla();
    setDeneme(null);
    setN(adimlar.length);
    setCalisma((c) => ({ no: c.no + 1, oyna: false }));
  }
  const ileri = () => ileriR.current?.();
  // Torbadaki takima dokunma: siradaki cekilen o takim olur. Beklerken (adim modu / duraklatma) hemen cekilir,
  // otomatik oynatmada bir sonraki adimda. Ayni takima tekrar dokunmak secimi kaldirir.
  function takimSec(id: number) {
    const yeniSecim = secimR.current === id ? null : id;
    secimR.current = yeniSecim;
    setSecim(yeniSecim);
    if (yeniSecim !== null && ileriR.current) ileri();
  }

  const oynuyor = calisma.oyna && !bitti && (n < sira.length || aktif !== null);
  const a = aktif !== null ? sira[aktif] : null;
  const at = a ? tk.get(a.takim_id) : undefined;
  const kartGorunur = asama === "acil" || asama === "rulet" || asama === "ucus";

  // Yerlesmis takimlar (gruba gore) ve cekilmis takimlarin grubu
  const yerlesen = sira.slice(0, n);
  const cekilen = new Map(yerlesen.map((x) => [x.takim_id, x.grup]));
  const cekiliyor = a && kartGorunur ? a.takim_id : null;
  const gelen = a && asama === "ucus" ? a : null;
  const siradaki = n < sira.length ? sira[n] : null;

  const grupTakimlari = (g: string) => {
    const l = yerlesen.filter((x) => x.grup === g).map((x) => ({ x, gelen: false }));
    if (gelen && gelen.grup === g) l.push({ x: gelen, gelen: true });
    return l;
  };

  let durum: ReactNode;
  if (deneme) durum = <><b className="kr-deneme-et">Deneme kurası</b> Kaydedilmez, gerçek gruplar değildir.</>;
  else if (kayitli) durum = <>Kura çekildi{zaman ? `: ${zaman}` : ""}</>;
  else if (adimlar.length) durum = <>Gruplar panelden belirlendi; kayıtlı kura sırası yok.</>;
  else durum = <>Kura henüz çekilmedi.</>;

  return (
    <section
      ref={sahne}
      className={"kr-sahne" + (tamEkran ? " tam" : "") + (deneme ? " deneme" : "") + (bitti ? " bitti" : "")}
      aria-label="Kura çekimi"
    >
      <div className="kr-ust">
        <div className="kr-baslik">
          <h2>Kura çekimi</h2>
          <p>{tamEkran ? baslik : durum}</p>
        </div>
        <div className="kr-kontrol" role="toolbar" aria-label="Kura kontrolleri">
          {kayitli && !deneme && (
            <button type="button" className="kr-btn ana" onClick={izle}>
              <Oynat /> {oynuyor ? "Baştan izle" : "Kurayı izle"}
            </button>
          )}
          {!kayitli && (
            <button type="button" className="kr-btn ana" onClick={denemeBaslat}>
              <Oynat /> {deneme ? "Yeni deneme" : "Deneme kurası"}
            </button>
          )}
          {bekliyor && <button type="button" className="kr-btn vurgu" onClick={ileri}>Sıradaki takım ›</button>}
          {oynuyor && !adimModu && (
            <button type="button" className="kr-btn" onClick={() => setDuraklat((d) => !d)} aria-pressed={duraklat}>
              {duraklat ? "Devam" : "Duraklat"}
            </button>
          )}
          {oynuyor && <button type="button" className="kr-btn" onClick={sonaAtla}>Sona atla</button>}
          {deneme && !oynuyor && <button type="button" className="kr-btn" onClick={gercegeDon}>Deneme kurasını kapat</button>}
          <div className="kr-secim" role="group" aria-label="Hız">
            <button type="button" aria-pressed={hiz === "normal"} onClick={() => setHiz("normal")}>Normal</button>
            <button type="button" aria-pressed={hiz === "hizli"} onClick={() => setHiz("hizli")}>Hızlı</button>
          </div>
          <button type="button" className="kr-btn" aria-pressed={adimModu} onClick={() => setAdimModu((x) => !x)} title="Her takım için dokun ya da boşluk tuşuna bas">
            Adım modu
          </button>
          {tamEkranVar && (
            <button type="button" className="kr-btn ikon" onClick={tamEkranDegis} aria-pressed={tamEkran} title="Tam ekran (F)">
              <TamEkranIkon acik={tamEkran} /><span className="kr-gizli-dar">{tamEkran ? "Küçült" : "Tam ekran"}</span>
            </button>
          )}
        </div>
      </div>

      {deneme && <p className="kr-deneme-serit" role="note">DENEME KURASI · kaydedilmez · gerçek gruplar değildir</p>}

      <div className="kr-alan" onClick={() => { if (ileriR.current) ileri(); }}>
        <div className="kr-torbalar" style={{ "--torba-say": torbalar.length } as CSSProperties}>
          {torbalar.map((p) => {
            const icindekiler = takimlar.filter((t) => t.torba === p);
            const kalan = icindekiler.filter((t) => !cekilen.has(t.id) && t.id !== cekiliyor).length;
            const etkin = a !== null && a.torba === p;
            return (
              <div
                key={torbaAnahtar(p)}
                data-torba={torbaAnahtar(p)}
                className={"kr-torba" + (etkin ? " etkin" : "") + (etkin && asama === "torba" ? " karis" : "")}
              >
                <div className="kr-torba-bas">
                  <span className="kr-torba-no">{p ?? "–"}</span>
                  <span className="kr-torba-ad">{p === null ? "Torbasız" : "Torba"}</span>
                  <span className="kr-torba-say" aria-label={`${kalan} takım kaldı`}>{kalan}</span>
                </div>
                <ul>
                  {icindekiler.map((t, i) => {
                    const g = cekilen.get(t.id);
                    const durumS = g ? " cekildi" : t.id === cekiliyor ? " cekiliyor" : "";
                    const secilebilir = oynuyor && !g && t.id !== cekiliyor;
                    return (
                      <li
                        key={t.id}
                        className={"kr-fis" + durumS + (secilebilir ? " secilebilir" : "") + (secim === t.id ? " secili" : "")}
                        style={{ "--d": `${(i % 4) * 60}ms` } as CSSProperties}
                        title={secilebilir ? `${t.ad}: sıradaki bu takım çekilsin` : t.ad}
                        role={secilebilir ? "button" : undefined}
                        tabIndex={secilebilir ? 0 : undefined}
                        aria-pressed={secilebilir ? secim === t.id : undefined}
                        onClick={secilebilir ? (e) => { e.stopPropagation(); takimSec(t.id); } : undefined}
                        onKeyDown={secilebilir ? (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); takimSec(t.id); } } : undefined}
                      >
                        <TakimRozet t={t} boy={20} />
                        <span className="kr-fis-ad">{t.ad}</span>
                        {g && <span className="kr-fis-grup" aria-label={`${g} grubu`}>{g}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        <div className={"kr-isik" + (asama ? ` a-${asama}` : "")} aria-live="polite">
          <div className="kr-isik-sayac" aria-hidden>{n}<small>/{sira.length}</small></div>
          {asama === "top" || asama === "torba" ? (
            <div className="kr-top-kap">
              <div ref={top} className={"kr-top" + (asama === "torba" ? " bekle" : "")} aria-hidden><Top /></div>
              <p className="kr-isik-not">{a ? `${torbaAd(a.torba)} karıştırılıyor…` : ""}</p>
            </div>
          ) : kartGorunur && at && a ? (
            <div className="kr-acik">
              <div ref={kart} className="kr-kart" data-ucuyor={asama === "ucus" ? "" : undefined}>
                <TakimRozet t={at} boy={64} />
                <div className="kr-kart-y">
                  <small>{torbaAd(a.torba)}</small>
                  <b>{at.ad}</b>
                </div>
              </div>
              <div className={"kr-hedef" + (rulet?.kilit ? " kilit" : "")}>
                <span>Grup</span>
                <b key={rulet?.g ?? "?"}>{rulet?.g ?? "?"}</b>
              </div>
              <p className="kr-gizli">{rulet?.kilit ? `${at.ad}, ${rulet.g} grubuna.` : `${at.ad} çekildi.`}</p>
            </div>
          ) : bekliyor && siradaki ? (
            <div className="kr-isik-bos">
              <b>Torbadan bir takım seç</b>
              <span>Seçtiğin takım çekilir. Boşluk ya da boş alana dokunma: sıradaki ({torbaAd(siradaki.torba)})</span>
            </div>
          ) : bitti || (n > 0 && n === sira.length) ? (
            <div className="kr-isik-bos son">
              <b>{deneme ? "Deneme kurası bitti" : kayitli ? "Kura tamamlandı" : "Gruplar belli"}</b>
              <span>{n} takım · {harfler.length} grup</span>
            </div>
          ) : (
            <div className="kr-isik-bos">
              <b>{sira.length || deneme ? "Hazır" : "Kura henüz çekilmedi"}</b>
              <span>{kayitli ? "Kurayı izle ile başlat" : "Deneme kurası rastgeledir ve kaydedilmez"}</span>
            </div>
          )}
        </div>

        <div className="kr-gruplar">
          {harfler.map((g, gi) => {
            const l = grupTakimlari(g);
            const satirlar: ReactNode[] = [];
            for (const p of torbalar) {
              const buTorba = l.filter((o) => o.x.torba === p);
              if (!buTorba.length) {
                if (p !== null) satirlar.push(<li key={`b${p}`} className="kr-yuva bos"><span>{p}</span></li>);
                continue;
              }
              for (const o of buTorba) {
                const t = tk.get(o.x.takim_id);
                satirlar.push(
                  <li
                    key={o.x.takim_id}
                    className={"kr-yuva" + (o.gelen ? " gelen" : "") + (yeni === o.x.takim_id ? " yeni" : "")}
                    data-gelen={o.gelen ? "" : undefined}
                  >
                    <TakimRozet t={t} boy={22} />
                    <span className="kr-yuva-ad">{t?.ad ?? "?"}</span>
                    <span className="kr-yuva-torba" aria-label={torbaAd(p)}>{p ?? "–"}</span>
                  </li>,
                );
              }
            }
            const durumG = rulet?.g === g ? (rulet.kilit ? " kilit" : " rulet") : "";
            return (
              <div key={g} className={"kr-grup" + durumG} style={{ "--i": gi } as CSSProperties}>
                <div className="kr-grup-bas"><b>{g}</b><span>Grubu</span></div>
                <ol>{satirlar}</ol>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ucan kart kopyalari buraya eklenir (React bu kutunun icerigini yonetmez) */}
      <div ref={katman} className="kr-ucus" aria-hidden />
    </section>
  );
}

