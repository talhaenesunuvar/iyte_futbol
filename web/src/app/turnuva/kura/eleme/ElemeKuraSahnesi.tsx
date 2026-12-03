"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import TakimRozet from "../../TakimRozet";
import { azaltilmis } from "@/lib/akici";
import { ASAMA_AD, ELEME, ELEME_BOY, type Asama } from "@/lib/turnuva-hesap";
import type { KuraTakim } from "@/lib/kura";
import { elemeKuraUret, type ElemeKuraAdim, type ElemeTorbalari, type ElemeTorbaTakim } from "@/lib/eleme-kura";
import {
  CARPAN, Iptal, Oynat, SURE, TamEkranIkon, Top, bekle, kartiAc, kartiUcur, rastgele, sahneyeKaydir, topuCikar, useKuraTuslari, useTamEkran,
  type Hiz,
} from "../ortak";

// Eleme kurasi animasyonu (Derin, 28 Kas: "kura cek kismindaki gibi simulasyonundaki gibi"). Grup kurasiyla ayni
// gorsel dil ve kontroller. Her mac iki adim: (1) birinciler torbasi karisir -> top cikar -> acilir, takim gorunur ->
// kart "Mac k" yuvasinin ev tarafina ucar; (2) ikinciler torbasi karisir (ayni gruptan takim soluk: cekilemez) ->
// top -> rakip gorunur -> karsisina ucar. Takim->mac eslesmesi kayitla birebir aynidir; torbadaki birinciye
// dokunmak yalniz SIRAYI degistirir (o takimin maci one gelir).

type Props = {
  baslik: string;
  takimlar: KuraTakim[];
  // Kayitli cekim (ya da panelden kurulmus agac) ve onun torbalari; deneme kurasi icin grup siralamasindan torbalar
  adimlar: ElemeKuraAdim[];
  asama: Asama | null;
  kayitTorbalari: ElemeTorbalari | null;
  denemeTorbalari: ElemeTorbalari | null;
  denemeHata: string | null;
  kayitli: boolean;
  zaman: string | null;
};
type Faz = "torba" | "top" | "acil" | "ucus";
type Calisma = { no: number; oyna: boolean };

const TORBA_AD = ["Grup birincileri", "Grup ikincileri"] as const;
const kod = (x: ElemeTorbaTakim | undefined) => (x ? `${x.grup}${x.yer}` : "");

// Sutun genislikleri: ilk tur (takim adlari) genis, ic turlar dar, final biraz genis
const agacSutun = (k: number) => {
  const yan = Array.from({ length: k }, (_, r) => (r === 0 ? "minmax(0,2.3fr)" : "minmax(0,.85fr)"));
  return [...yan, k ? "minmax(0,1.1fr)" : "minmax(0,340px)", ...yan.reverse()].join(" ");
};

// Final yuvasindaki kupa (agacin ortasi)
function Kupa() {
  return (
    <svg className="ek-kupa" viewBox="0 0 48 48" aria-hidden>
      <path d="M14 6h20v9c0 6.2-4.1 11.3-9 12.6V33h6v4H17v-4h6v-5.4C18.1 26.3 14 21.2 14 15V6Z" fill="currentColor" />
      <path d="M14 9H7v4c0 4.6 3.1 8.3 7.4 9.2M34 9h7v4c0 4.6-3.1 8.3-7.4 9.2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="13" y="39" width="22" height="5" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export default function ElemeKuraSahnesi({ baslik, takimlar, adimlar, asama, kayitTorbalari, denemeTorbalari, denemeHata, kayitli, zaman }: Props) {
  const tk = useMemo(() => new Map(takimlar.map((t) => [t.id, t])), [takimlar]);
  const [deneme, setDeneme] = useState<ElemeKuraAdim[] | null>(null);
  // kaynak: oynatilacak cekim (kayitli ya da deneme). duzen: oynatma sirasinda kullanicinin sectigi birincilerle
  // yeniden dizilmis hali. Mac numaralari ve rakipler DEGISMEZ, yalniz cekilis sirasi degisir.
  const kaynak = deneme ?? adimlar;
  const torbalar = deneme ? denemeTorbalari : kayitTorbalari;
  const tur = deneme ? denemeTorbalari?.asama ?? null : asama;
  const [duzen, setDuzen] = useState<ElemeKuraAdim[] | null>(null);
  const sira = duzen ?? kaynak;
  const yarim = sira.length * 2; // her mac iki cekim
  const [secim, setSecim] = useState<number | null>(null);
  const [n, setN] = useState(adimlar.length * 2);
  const [calisma, setCalisma] = useState<Calisma>({ no: 0, oyna: false });
  const [aktif, setAktif] = useState<number | null>(null);
  const [faz, setFaz] = useState<Faz | null>(null);
  const [kilit, setKilit] = useState(false);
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

    const kapi = () => new Promise<void>((ok, red) => {
      if (!adimR.current && !durR.current) return ok();
      setBekliyor(true);
      const birak = () => { ileriR.current = null; red(new Iptal()); };
      ileriR.current = () => { ileriR.current = null; s.removeEventListener("abort", birak); setBekliyor(false); ok(); };
      s.addEventListener("abort", birak, { once: true });
    });

    // Secilen birinci siradaki mac olur: kalan maclar icinde one alinir (rakibi ve mac numarasi ayni kalir)
    const secileniOneAl = (j: number) => {
      const id = secimR.current;
      secimR.current = null;
      setSecim(null);
      if (id === null) return;
      const k = s2.findIndex((x, i) => i >= j && x.birinci === id);
      if (k <= j) return;
      const [x] = s2.splice(k, 1);
      s2.splice(j, 0, x);
      flushSync(() => setDuzen([...s2]));
    };

    const adim = async (h: number) => {
      const a = s2[h >> 1];
      const ikinci = (h & 1) === 1;
      flushSync(() => { setAktif(h); setYeni(null); setKilit(false); setFaz("torba"); });

      if (!az) {
        // 1) Torba vurgulanir, icindeki takimlar karisir; 2) top torbadan cikip isik alanina ucar, sallanir
        await bekle(sure("torba"), s);
        flushSync(() => setFaz("top"));
        await topuCikar(kok.querySelector(`[data-torba="${ikinci ? 2 : 1}"]`), top.current, sure, s);
      }
      // 3) Top acilir, takim karti gorunur; mac yuvasi kilitlenir
      flushSync(() => setFaz("acil"));
      if (!az) await kartiAc(kart.current, sure, s);
      await bekle(az ? 700 : sure("oku"), s);
      flushSync(() => setKilit(true));
      await bekle(az ? 500 : sure("kilit"), s);

      // 4) Kart ucup macin ev (birinci) ya da deplasman (ikinci) yuvasina oturur
      const kopya = !az && kart.current ? (kart.current.cloneNode(true) as HTMLElement) : null;
      flushSync(() => setFaz("ucus"));
      await kartiUcur(kopya, kart.current, kok.querySelector<HTMLElement>("[data-gelen]"), katman.current, sure("ucus"), s);
      flushSync(() => { setN(h + 1); setYeni(ikinci ? a.ikinci : a.birinci); setFaz(null); setKilit(false); });
      await bekle(az ? 300 : sure("otur"), s);
    };

    (async () => {
      try {
        for (let h = 0; h < s2.length * 2; h++) {
          await kapi();
          if ((h & 1) === 0) secileniOneAl(h >> 1);
          await adim(h);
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
  }, [calisma, kaynak]);

  useKuraTuslari(ileriR, tamEkranDegis);

  function sifirla() {
    secimR.current = null;
    setSecim(null);
    setDuzen(null);
    setAktif(null); setFaz(null); setKilit(false); setYeni(null); setBekliyor(false); setBitti(false); setDuraklat(false);
  }
  function izle() {
    sifirla();
    sahneyeKaydir(sahne.current);
    setDeneme(null);
    setN(0);
    setCalisma((c) => ({ no: c.no + 1, oyna: true }));
  }
  function denemeBaslat() {
    if (!denemeTorbalari) return;
    sifirla();
    sahneyeKaydir(sahne.current);
    setDeneme(elemeKuraUret(denemeTorbalari, rastgele));
    setN(0);
    setCalisma((c) => ({ no: c.no + 1, oyna: true }));
  }
  function sonaAtla() {
    sifirla();
    setN(sira.length * 2);
    setBitti(sira.length > 0);
    setCalisma((c) => ({ no: c.no + 1, oyna: false }));
  }
  function gercegeDon() {
    sifirla();
    setDeneme(null);
    setN(adimlar.length * 2);
    setCalisma((c) => ({ no: c.no + 1, oyna: false }));
  }
  const ileri = () => ileriR.current?.();
  // Birinciler torbasindaki takima dokunma: siradaki mac o takimin maci olur (beklerken hemen, otomatikte sonraki macta)
  function takimSec(id: number) {
    const yeniSecim = secimR.current === id ? null : id;
    secimR.current = yeniSecim;
    setSecim(yeniSecim);
    if (yeniSecim !== null && ileriR.current) ileri();
  }

  const oynuyor = calisma.oyna && !bitti && (n < yarim || aktif !== null);
  const aktifMac = aktif !== null ? sira[aktif >> 1] : null;
  const aktifIkinci = aktif !== null && (aktif & 1) === 1;
  const aktifTakim = aktifMac ? (aktifIkinci ? aktifMac.ikinci : aktifMac.birinci) : null;
  const at = aktifTakim !== null ? tk.get(aktifTakim) : undefined;
  const kartGorunur = faz === "acil" || faz === "ucus";

  // Torba bilgisi: takim -> grup ve yer (A1, B2 ...)
  const bilgi = useMemo(() => new Map([...(torbalar?.birinciler ?? []), ...(torbalar?.ikinciler ?? [])].map((x) => [x.takim_id, x])), [torbalar]);
  const grubu = (id: number) => bilgi.get(id)?.grup ?? tk.get(id)?.grup ?? "";

  // Yerlesmis takimlar: takim -> mac numarasi
  const cekilen = new Map<number, number>();
  sira.forEach((x, j) => {
    if (2 * j < n) cekilen.set(x.birinci, x.mac);
    if (2 * j + 1 < n) cekilen.set(x.ikinci, x.mac);
  });
  const cekiliyor = aktifTakim !== null && kartGorunur ? aktifTakim : null;
  // Ikinci cekilirken birincinin grubundan ikinci cekilemez (soluk)
  const yasakGrup = aktifMac && aktifIkinci ? grubu(aktifMac.birinci) : null;
  const siradaki = n < yarim ? n : null;
  const macSay = Math.max(sira.length, torbalar?.birinciler.length ?? 0);
  // Agac boyu: ilk turdaki mac sayisi (2'nin kuvvetine yuvarlanir). Mac m bir sonraki turda ceil(m/2). yuvaya gider
  // (sonrakiYer): 1-2 -> 1, 3-4 -> 2 ... Sol yarı maç 1..P/2, sag yari P/2+1..P; final ortada.
  let agacP = 1;
  while (agacP < macSay) agacP *= 2;
  const agacK = Math.round(Math.log2(agacP));
  const ilkTurI = ELEME.findIndex((a) => ELEME_BOY[a] === agacP);
  const turAd = (r: number) => (ilkTurI >= 0 && ELEME[ilkTurI + r] ? ASAMA_AD[ELEME[ilkTurI + r]] : r === agacK ? ASAMA_AD.final : `${r + 1}. tur`);

  // Ilk tur mac karti: ev (grup birincisi) ustte, deplasman (ikinci) altta. data-gelen ucan kartin hedefidir.
  const macKarti = (m: number) => {
    const j = sira.findIndex((x) => x.mac === m);
    const x = j >= 0 ? sira[j] : null;
    const evVar = x !== null && 2 * j < n, depVar = x !== null && 2 * j + 1 < n;
    const evGelen = x !== null && aktif === 2 * j && faz === "ucus";
    const depGelen = x !== null && aktif === 2 * j + 1 && faz === "ucus";
    const hedef = x !== null && aktif !== null && aktif >> 1 === j && kilit;
    const yuva = (id: number | null, var_: boolean, gelen: boolean, yer: 1 | 2) => {
      if (id === null || (!var_ && !gelen)) return <li className="kr-yuva bos"><span>{yer}</span></li>;
      const t = tk.get(id);
      return (
        <li className={"kr-yuva" + (gelen ? " gelen" : "") + (yeni === id ? " yeni" : "")} data-gelen={gelen ? "" : undefined}>
          <TakimRozet t={t} boy={22} />
          <span className="kr-yuva-ad">{t?.ad ?? "?"}</span>
          <span className="ek-kod acik">{kod(bilgi.get(id)) || yer}</span>
        </li>
      );
    };
    return (
      <div className={"kr-grup ek-mac" + (hedef ? " kilit" : "") + (evVar && depVar ? " dolu" : "")} style={{ "--i": m - 1 } as CSSProperties}>
        <div className="kr-grup-bas"><b>{m}</b><span>Maç</span></div>
        <ol>
          {yuva(x?.birinci ?? null, evVar, evGelen, 1)}
          {yuva(x?.ikinci ?? null, depVar, depGelen, 2)}
        </ol>
      </div>
    );
  };
  // Sonraki turlarin bos yuvalari: ilk turdan hemen sonraki turda hangi macin galibinin gelecegi yazar
  const bosKart = (r: number, no: number) => (
    <div className="ek-bos-mac">
      <ol>
        <li>{r === 1 ? `M${2 * no - 1} galibi` : "—"}</li>
        <li>{r === 1 ? `M${2 * no} galibi` : "—"}</li>
      </ol>
    </div>
  );
  const sutun = (yan: "sol" | "sag", r: number) => {
    const say = agacP >> (r + 1);
    const bas = yan === "sol" ? 1 : say + 1;
    const hucre = (no: number) => <div key={no} className="ek-hucre">{r === 0 ? macKarti(no) : bosKart(r, no)}</div>;
    const govde: ReactNode[] = [];
    if (say === 1) govde.push(<div key={bas} className="ek-tek">{hucre(bas)}</div>);
    else for (let i = 0; i < say; i += 2) govde.push(<div key={bas + i} className="ek-cift">{hucre(bas + i)}{hucre(bas + i + 1)}</div>);
    return (
      <div key={`${yan}${r}`} className={`ek-sutun ${yan}` + (r === 0 ? " ilk" : "")}>
        <div className="ek-sutun-ad">{turAd(r)}</div>
        <div className="ek-sutun-g">{govde}</div>
      </div>
    );
  };

  let durum: ReactNode;
  if (deneme) durum = <><b className="kr-deneme-et">Deneme kurası</b> Kaydedilmez, gerçek eşleşmeler değildir.</>;
  else if (kayitli) durum = <>Eleme kurası çekildi{zaman ? `: ${zaman}` : ""}</>;
  else if (adimlar.length) durum = <>Eşleşmeler panelden sabit sırayla belirlendi; kayıtlı eleme kurası yok.</>;
  else durum = <>Eleme kurası henüz çekilmedi.</>;

  const torbaListesi = [torbalar?.birinciler ?? [], torbalar?.ikinciler ?? []] as const;

  return (
    <section
      ref={sahne}
      className={"kr-sahne ek-sahne" + (tamEkran ? " tam" : "") + (deneme ? " deneme" : "") + (bitti ? " bitti" : "")}
      aria-label="Eleme kurası"
    >
      <div className="kr-ust">
        <div className="kr-baslik">
          <h2>Eleme kurası{tur ? <span className="ek-tur"> · {ASAMA_AD[tur]}</span> : null}</h2>
          <p>{tamEkran ? baslik : durum}</p>
        </div>
        <div className="kr-kontrol" role="toolbar" aria-label="Kura kontrolleri">
          {kayitli && !deneme && (
            <button type="button" className="kr-btn ana" onClick={izle}>
              <Oynat /> {oynuyor ? "Baştan izle" : "Kurayı izle"}
            </button>
          )}
          {!kayitli && (
            <button type="button" className="kr-btn ana" onClick={denemeBaslat} disabled={!denemeTorbalari} title={denemeHata ?? undefined}>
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

      {deneme && <p className="kr-deneme-serit" role="note">DENEME KURASI · kaydedilmez · gerçek eşleşmeler değildir</p>}

      <div className="kr-alan" onClick={() => { if (ileriR.current) ileri(); }}>
        <div className="kr-torbalar" style={{ "--torba-say": 2 } as CSSProperties}>
          {torbaListesi.map((l, ti) => {
            const kalan = l.filter((x) => !cekilen.has(x.takim_id) && x.takim_id !== cekiliyor).length;
            const etkin = aktif !== null && aktifIkinci === (ti === 1);
            return (
              <div key={ti} data-torba={ti + 1} className={"kr-torba" + (etkin ? " etkin" : "") + (etkin && faz === "torba" ? " karis" : "")}>
                <div className="kr-torba-bas">
                  <span className="kr-torba-no">{ti + 1}</span>
                  <span className="kr-torba-ad ek-torba-ad">{TORBA_AD[ti]}</span>
                  <span className="kr-torba-say" aria-label={`${kalan} takım kaldı`}>{kalan}</span>
                </div>
                <ul>
                  {l.map((x, i) => {
                    const t = tk.get(x.takim_id);
                    const m = cekilen.get(x.takim_id);
                    const yasak = ti === 1 && !m && yasakGrup !== null && x.grup === yasakGrup && x.takim_id !== cekiliyor;
                    const durumS = m ? " cekildi" : x.takim_id === cekiliyor ? " cekiliyor" : yasak ? " yasak" : "";
                    // Yalniz birinciler secilebilir: rakip kayitta belli (ikinciye dokunmak sonucu degistiremez).
                    // Rakip cekilisini beklerken de secilemez (secim bir sonraki maca kalirdi, karisik olur).
                    const secilebilir = ti === 0 && oynuyor && !m && x.takim_id !== cekiliyor && !(bekliyor && siradaki !== null && siradaki % 2 === 1);
                    return (
                      <li
                        key={x.takim_id}
                        className={"kr-fis" + durumS + (secilebilir ? " secilebilir" : "") + (secim === x.takim_id ? " secili" : "")}
                        style={{ "--d": `${(i % 4) * 60}ms` } as CSSProperties}
                        title={secilebilir ? `${t?.ad}: sıradaki bu takım çekilsin` : yasak ? `${t?.ad}: aynı gruptan, bu maça çekilemez` : t?.ad}
                        role={secilebilir ? "button" : undefined}
                        tabIndex={secilebilir ? 0 : undefined}
                        aria-pressed={secilebilir ? secim === x.takim_id : undefined}
                        onClick={secilebilir ? (e) => { e.stopPropagation(); takimSec(x.takim_id); } : undefined}
                        onKeyDown={secilebilir ? (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); takimSec(x.takim_id); } } : undefined}
                      >
                        <TakimRozet t={t} boy={20} />
                        <span className="kr-fis-ad">{t?.ad ?? "?"}</span>
                        <span className="ek-kod" aria-label={`${x.grup} grubu ${x.yer}.`}>{kod(x)}</span>
                        {m && <span className="kr-fis-grup">M{m}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        <div className={"kr-isik" + (faz ? ` a-${faz}` : "")} aria-live="polite">
          <div className="kr-isik-sayac" aria-hidden>{Math.floor(n / 2)}<small>/{sira.length}</small></div>
          {faz === "top" || faz === "torba" ? (
            <div className="kr-top-kap">
              <div ref={top} className={"kr-top" + (faz === "torba" ? " bekle" : "")} aria-hidden><Top /></div>
              <p className="kr-isik-not">
                {aktifIkinci ? `${TORBA_AD[1]} karıştırılıyor…` : `${TORBA_AD[0]} karıştırılıyor…`}
                {aktifIkinci && yasakGrup && <><br /><span className="ek-not">{yasakGrup} grubundan takım çekilemez</span></>}
              </p>
            </div>
          ) : kartGorunur && at && aktifMac ? (
            <div className="kr-acik">
              <div ref={kart} className="kr-kart" data-ucuyor={faz === "ucus" ? "" : undefined}>
                <TakimRozet t={at} boy={64} />
                <div className="kr-kart-y">
                  <small>{aktifIkinci ? "Grup ikincisi" : "Grup birincisi"} · {kod(bilgi.get(at.id))}</small>
                  <b>{at.ad}</b>
                </div>
              </div>
              <div className={"kr-hedef" + (kilit ? " kilit" : "")}>
                <span>{aktifIkinci ? `Rakip: ${tk.get(aktifMac.birinci)?.ad ?? "?"}` : "Maç"}</span>
                <b>{aktifMac.mac}</b>
              </div>
              <p className="kr-gizli">
                {aktifIkinci ? `${at.ad}, maç ${aktifMac.mac}: ${tk.get(aktifMac.birinci)?.ad} ile.` : `${at.ad} çekildi, maç ${aktifMac.mac}.`}
              </p>
            </div>
          ) : bekliyor && siradaki !== null ? (
            siradaki % 2 === 0 ? (
              <div className="kr-isik-bos">
                <b>Birinciler torbasından bir takım seç</b>
                <span>Seçtiğin takımın maçı çekilir. Boşluk ya da boş alana dokunma: sıradaki takım</span>
              </div>
            ) : (
              <div className="kr-isik-bos">
                <b>Sırada rakip</b>
                <span>{tk.get(sira[siradaki >> 1].birinci)?.ad} için ikinciler torbasından çekiliş. Boşluk ya da dokun.</span>
              </div>
            )
          ) : bitti || (n > 0 && n === yarim) ? (
            <div className="kr-isik-bos son">
              <b>{deneme ? "Deneme kurası bitti" : kayitli ? "Eleme kurası tamamlandı" : "Eşleşmeler belli"}</b>
              <span>{sira.length} maç{tur ? ` · ${ASAMA_AD[tur]}` : ""}</span>
            </div>
          ) : (
            <div className="kr-isik-bos">
              <b>{sira.length || deneme ? "Hazır" : "Eleme kurası henüz çekilmedi"}</b>
              <span>{kayitli ? "Kurayı izle ile başlat" : denemeHata ?? "Deneme kurası rastgeledir ve kaydedilmez"}</span>
            </div>
          )}
        </div>

        {macSay > 0 && (
          <div className="ek-agac-kap">
            <div
              className={"ek-agac" + (agacP === 1 ? " tek" : "")}
              style={{ "--agac-sutun": agacSutun(agacK) } as CSSProperties}
              role="group"
              aria-label="Eleme ağacı"
            >
              {Array.from({ length: agacK }, (_, r) => sutun("sol", r))}
              <div className="ek-sutun orta">
                <div className="ek-sutun-ad">{turAd(agacK)}</div>
                <div className="ek-sutun-g">
                  <div className="ek-final">
                    <Kupa />
                    <span className="ek-final-et" aria-hidden>Final</span>
                    <div className="ek-final-kart">{agacP === 1 ? macKarti(1) : bosKart(agacK, 1)}</div>
                  </div>
                </div>
              </div>
              {Array.from({ length: agacK }, (_, i) => sutun("sag", agacK - 1 - i))}
            </div>
          </div>
        )}
      </div>

      {/* Ucan kart kopyalari buraya eklenir (React bu kutunun icerigini yonetmez) */}
      <div ref={katman} className="kr-ucus" aria-hidden />
    </section>
  );
}
