"use client";

import { startTransition, useActionState, useCallback, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { SLOTLAR, gectiMi, gunBaslik, gunler, slotAnahtar, type Gun, type KoyDoluluk, type RandevuSonuc } from "@/lib/koy-sahasi";
import { randevuAction } from "./islemler";
import BotTuzagi from "@/components/BotTuzagi";
import RobotKontrol from "@/components/RobotKontrol";
import type { HaritaBilgi } from "@/lib/harita";

const dakikaDinle = (cb: () => void) => { const t = setInterval(cb, 60_000); return () => clearInterval(t); };

// Koy Sahasi randevu sayfasi. Topluluk sitesinden ayri durur: kendi ust seridi ve altligi var, IYTE menusu yok.
// Ileride koy alt alan adinda (KOY_HOST, src/proxy.ts) dogrudan bu sayfa acilir.
export default function KoySahasi({ doluluk, adres, harita }: { doluluk: KoyDoluluk; adres: string; harita: HaritaBilgi | null }) {
  const konumVar = !!harita || !!adres;
  // "Simdi" dakika cozunurlugunde dis depo: sunucu anlik degeri 0 (takvim yok, hidrasyon uyusmazligi olmaz)
  const dakika = useSyncExternalStore(dakikaDinle, () => Math.floor(Date.now() / 60_000), () => 0);
  const simdi = useMemo(() => (dakika ? new Date(dakika * 60_000) : null), [dakika]);
  const [gunIdx, setGunIdx] = useState(0);
  const [secim, setSecim] = useState<number | null>(null);
  const [durum, gonder, bekliyor] = useActionState<RandevuSonuc, FormData>(randevuAction, {});
  const [kapaliSon, setKapaliSon] = useState<string | null>(null);

  const dolu = useMemo(() => new Set(doluluk.dolu), [doluluk.dolu]);
  const kapali = useMemo(() => new Map(doluluk.kapali.map((k) => [k.anahtar, k.sebep])), [doluluk.kapali]);
  const gunlerL = useMemo(() => (simdi ? gunler(simdi) : []), [simdi]);
  const gun: Gun | undefined = gunlerL[gunIdx];
  const son = durum.tamam ? durum : null;
  // Basarili gonderimden sonra form kapanir (yeni sonuc gelince secim sifirlanir)
  if (son && son.kod !== kapaliSon) { setKapaliSon(son.kod); setSecim(null); }

  // Sabit ref: yalniz form acildiginda calisir (her cizimde degil), kullanici kaydirirken geri cekmez
  const formGetir = useCallback((el: HTMLFormElement | null) => { el?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, []);
  // React, action bitince formu sifirlar: sunucu hata donerse yazilan ad/telefon/not silinirdi (2026-12-09 denemesi).
  // Gonderimi kendimiz yapiyoruz; form sifirlanmaz. JS yokken action calisir.
  const gonderElle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    startTransition(() => gonder(f));
  };
  const gunSec = (i: number) => { setGunIdx(i); setSecim(null); };
  const slotSec = (sira: number) => setSecim((s) => (s === sira ? null : sira));
  // Haftalik tablodan secim: gun + saat birlikte secilir (ayni hucreye tekrar basinca secim kalkar)
  const hucreSec = (i: number, sira: number) => {
    if (i === gunIdx && secim === sira) { setSecim(null); return; }
    setGunIdx(i); setSecim(sira);
  };
  // Bir gun + saatin durumu (haftalik tablo ve saat listesi ayni hesabi kullanir)
  const durumBul = (g: Gun, i: number, sira: number) => {
    const s = SLOTLAR[sira];
    const a = slotAnahtar(g.anahtar, sira);
    const benim = !!son && son.gun === g.anahtar && son.slot === sira;
    const gecti = !!simdi && gectiMi(g, s, simdi);
    const kapaliMi = kapali.has(a);
    const doluMu = dolu.has(a);
    const secili = i === gunIdx && secim === sira;
    const tiklanir = !benim && !gecti && !doluMu && !kapaliMi;
    const sinif = benim ? "benim" : gecti ? "gecmis" : kapaliMi ? "kapali" : doluMu ? "dolu" : "bos";
    const yazi = benim ? "Senin" : gecti ? "Geçti" : kapaliMi ? (kapali.get(a) || "Kapalı") : doluMu ? "Dolu" : secili ? "Seçildi" : "Boş";
    return { secili, tiklanir, sinif, yazi };
  };

  return (
    <div className="t-koy">
      <header className="koy-ust">
        <a href="#ust" className="koy-ad">Köy Sahası</a>
        <a href="#randevu" className="koy-git">Randevu al</a>
      </header>
      <main>
        <section className="giris kap" id="ust">
          <p className="etiket">Halı saha · ücretsiz randevu</p>
          <h1>Köy Sahası</h1>
          <p className="soz">Mahallenin halı sahası. Takımını topla, saatini seç, sahaya gel. Randevu ücretsiz; haftada bir randevu alınabilir.</p>
          <div className="dugme">
            <a className="btn" href="#randevu">Saat seç</a>
            {konumVar && <a className="btn iki" href="#konum">Saha nerede?</a>}
          </div>
        </section>

        <section className="randevu kap" id="randevu">
          <h2>Randevu al</h2>
          <p className="aciklama">Her gün 17.00–03.00 arası saat başı. Gece yarısından sonraki saatler aynı günün devamı olarak listelenir.</p>

          {!simdi || !gun ? (
            <p className="bekle" role="status">Takvim hazırlanıyor…</p>
          ) : (
            <>
              {/* Haftalik doluluk tablosu (Derin, 2026-12-06: okul sahasindaki gibi, "dolu olan yerler gozuksun").
                  Kimin aldigi gosterilmez. Bos hucreye basinca o gun ve saat secilir, form asagida acilir. */}
              <div className="hafta-kap" tabIndex={0} role="region" aria-label="Köy Sahası haftalık doluluk tablosu">
                <table className="hafta">
                  <caption className="gizli">Önümüzdeki 7 gün: dolu ve boş saatler</caption>
                  <thead>
                    <tr>
                      <th scope="col"><span className="gizli">Saat</span></th>
                      {gunlerL.map((g, i) => (
                        <th key={g.anahtar} scope="col" className={i === 0 ? "bugun" : ""}><small>{i === 0 ? "Bugün" : g.kisa}</small><strong>{g.gunNo}</strong></th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {SLOTLAR.map((s) => (
                      <tr key={s.sira}>
                        <th scope="row">{s.etiket.slice(0, 5)}</th>
                        {gunlerL.map((g, i) => {
                          const d = durumBul(g, i, s.sira);
                          return (
                            <td key={g.anahtar}>
                              <button
                                type="button"
                                className={`hc ${d.sinif}`}
                                aria-pressed={d.tiklanir ? d.secili : undefined}
                                aria-disabled={!d.tiklanir || undefined}
                                aria-label={`${gunBaslik(g)}, ${s.etiket}, ${d.yazi}`}
                                title={d.sinif === "kapali" ? d.yazi : undefined}
                                onClick={() => d.tiklanir && hucreSec(i, s.sira)}
                              >
                                {d.sinif === "kapali" ? "Kapalı" : d.sinif === "gecmis" ? "–" : d.yazi}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="hafta-renk" aria-hidden>
                <li className="bos">Boş</li><li className="dolu">Dolu</li><li className="kapali">Kapalı</li><li className="gecmis">Geçti</li>
              </ul>
              <p className="hafta-not">Boş bir saate bas, formu doldur. Telefonda aynı seçim aşağıdaki gün ve saat listesinden de yapılabilir.</p>

              <div className="gunler" role="group" aria-label="Gün seç">
                {gunlerL.map((g, i) => (
                  <button key={g.anahtar} type="button" className={"gun" + (i === 0 ? " bugun" : "")} aria-pressed={i === gunIdx} onClick={() => gunSec(i)}>
                    <small>{i === 0 ? "Bugün" : g.kisa}</small>
                    <strong>{g.gunNo}</strong>
                    <span>{g.ayAd}</span>
                  </button>
                ))}
              </div>

              <h3 className="gun-baslik" aria-live="polite">{gunBaslik(gun)}</h3>
              <ul className="slotlar" aria-label="Saat dilimleri">
                {SLOTLAR.map((s) => {
                  const d = durumBul(gun, gunIdx, s.sira);
                  const { secili, tiklanir, yazi } = d;
                  const sinif = d.sinif === "kapali" ? "dolu" : d.sinif;
                  return (
                    <li key={s.sira}>
                      <button
                        type="button"
                        className={`slot ${sinif}${s.gece ? " gece" : ""}`}
                        aria-pressed={tiklanir ? secili : undefined}
                        aria-disabled={!tiklanir || undefined}
                        aria-label={`${s.etiket}${s.gece ? " gece" : ""}, ${yazi}`}
                        onClick={() => tiklanir && slotSec(s.sira)}
                      >
                        <span className="saat">{s.etiket}</span>
                        <span className="durum">{yazi}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {secim !== null && (
                // Tablodan secilince form ekranin altinda kalabilir; acilinca gorunur yere getirilir
                <form className="form" action={gonder} onSubmit={gonderElle} aria-labelledby="form-baslik" ref={formGetir}>
                  <BotTuzagi />
                  <h3 id="form-baslik">{gunBaslik(gun)}, {SLOTLAR[secim].etiket}</h3>
                  <input type="hidden" name="gun" value={gun.anahtar} />
                  <input type="hidden" name="slot" value={secim} />
                  <label>Ad Soyad<input name="ad" autoComplete="name" required maxLength={80} /></label>
                  <label>Telefon<input name="telefon" type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" required maxLength={30} /></label>
                  <label>Not (isteğe bağlı)<textarea name="not" rows={2} maxLength={300} /></label>
                  <RobotKontrol key={(!durum.tamam && durum.rn) || "ilk"} />
                  {!durum.tamam && durum.hata && <p className="hata" role="alert">{durum.hata}</p>}
                  <div className="dugme">
                    <button className="btn" type="submit" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Randevu al"}</button>
                    <button className="btn iki" type="button" onClick={() => setSecim(null)}>Vazgeç</button>
                  </div>
                </form>
              )}

              {son && secim === null && (
                // Onay karti telefonda ekranin altinda kalip gozden kaciyordu (Derin "olmadi sanirim" dedi); belirince ekrana getir
                <div className="ozet" role="status" ref={(el) => { el?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
                  <strong>Randevun alındı.</strong>
                  <p>{gunBaslik(gunlerL.find((g) => g.anahtar === son.gun) ?? gun)}, {SLOTLAR[son.slot].etiket} · {son.ad}</p>
                  <small>Kod: {son.kod}. Gelemeyeceksen haber ver, saat başkasına açılsın.</small>
                </div>
              )}
            </>
          )}
        </section>

        {konumVar && (
          <section className="konum kap" id="konum" aria-labelledby="konum-b">
            <h2 id="konum-b">Saha nerede?</h2>
            {adres && <p className="adres">{adres}</p>}
            {harita?.gomme && (
              <div className="harita">
                <iframe src={harita.gomme} title="Köy Sahası konumu, Google Haritalar" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
              </div>
            )}
            {harita && (
              <div className="dugme">
                <a className="btn" href={harita.link} target="_blank" rel="noopener noreferrer">Google Haritalar&apos;da aç ↗</a>
              </div>
            )}
          </section>
        )}
      </main>
      <footer className="koy-alt">
        <strong>Köy Sahası</strong>
        <small>Randevular ücretsizdir. Telefon numaran yalnızca randevun için kullanılır.</small>
      </footer>
    </div>
  );
}
