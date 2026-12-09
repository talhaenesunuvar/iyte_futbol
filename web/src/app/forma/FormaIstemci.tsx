"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { EPOSTA, ILETISIM } from "@/lib/ortak";
import { ARKA_UST, FORMA_RENKLER, FORMA_RENK_SIRA, gorselYolu, type FormaRenk, type VitrinGorsel } from "@/lib/forma-ortak";
import { siparisAction, type SiparisSonuc } from "./islemler";
import BotTuzagi from "@/components/BotTuzagi";
import RobotKontrol from "@/components/RobotKontrol";
import { uygunsuz } from "@/lib/kufur";
import { Chakra_Petch } from "next/font/google";

// Numara: gercek formadaki koseli (pahli) kolej rakamlarina en yakin acik font (denetim 2026-12-02: Barlow yuvarlak kaliyordu)
const numaraFont = Chakra_Petch({ weight: "700", subsets: ["latin"], variable: "--font-numara", preload: false });
const NUMARA = { fontFamily: "var(--font-numara), var(--font-barlow-c), sans-serif" } as const;

const TL = (n: number) => `${n.toLocaleString("tr-TR")} TL`;
const YAZI = { fontFamily: "var(--font-barlow-c), sans-serif" } as const;
// Baski rengi fotograftaki IZTECH yazisindan olculdu (Derin, 2026-12-03: "yazilan cok parlak duruyor"): saf beyaz/bordo
// yerine kumasa basilmis kirik ton; hafif bulaniklik fotografin netligine uyar.
const BASKI: Record<FormaRenk, string> = { kirmizi: "#E2D6D5", beyaz: "#7A1A1E" };

// Gercek forma fotograflari (Derin'in iyte1/iyte2.png'si, 2026-11-27; public/img/forma). Arka yuzde "bos" surumde
// fotograftaki 10 numara silinmistir; isim/numara yazilinca bunun ustune ayni duzende basilir.
// Duzen gercek formadaki gibi: IYTE-1992, IZTECH, numara, altinda isim (Derin, 2026-12-01: "isim formanin altinda olacak").
const FOTO = (renk: FormaRenk, ne: "arka" | "arka-bos" | "on" | "takim") => `/img/forma/${renk}-${ne}.webp`;
const ORAN = { arka: "900 / 1531", on: "720 / 1051", takim: "4 / 3" } as const;

// Arka yuz: viewBox fotografin 900 px genislikteki olcusu. Numara kutusu x 272-692, y 432-840; isim numaranin altinda.
// kucuk: galerideki kucuk gorsel (ekran okuyucuya kapali, dugmenin kendi etiketi var)
function Arka({ renk, isim, numara, yazi, kucuk }: { renk: FormaRenk; isim: string; numara: string; yazi: boolean; kucuk?: boolean }) {
  const r = FORMA_RENKLER[renk];
  const ornek = yazi && !isim && !numara; // yazi secili ama bos: fotograftaki ornek 10 gorunur
  const bos = !ornek;
  const ic = BASKI[renk]; // numara ve isim dolgusu (kirmizida kirik beyaz, beyazda koyu bordo)
  const cizgi = renk === "kirmizi" ? "#84181D" : "#EDEDED"; // numaradaki ince ic kontur, kumas renginde
  const etiket = !yazi ? `${r.ad} formanın arkası: ${ARKA_UST}, isimsiz` : ornek ? `${r.ad} formanın arkası: ${ARKA_UST}, örnek 10 numara` : `${r.ad} formanın arkası: ${ARKA_UST}${numara ? `, ${numara} numara` : ""}${isim ? `, ${isim}` : ""}`;
  // Iki hane: rakamlar arasi bosluk (letterSpacing) korunarak kutuya sigdirilir; dis konturlar birbirine degmez.
  // letterSpacing son rakamin sagina da bosluk ekler; x 482 + 35 ile murekkepli alan IZTECH ile ayni eksende kalir.
  const genislik = numara.length > 1 ? 450 : 210;
  return (
    <div className="fm-foto" style={{ aspectRatio: ORAN.arka }} role={kucuk ? undefined : "img"} aria-label={kucuk ? undefined : etiket} aria-hidden={kucuk || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={FOTO(renk, bos ? "arka-bos" : "arka")} alt="" />
      {/* Numarasiz surum onceden yuklenir: ilk harf yazilinca bir an 10'lu fotografin ustunde isim gorunmesin */}
      {!kucuk && !bos && <link rel="preload" as="image" href={FOTO(renk, "arka-bos")} />}
      {yazi && bos && (
        <svg viewBox="0 0 900 1531" aria-hidden className="fm-baski">
          {numara && (
            <g style={NUMARA} fontWeight="700" fontSize="560" textAnchor="middle" letterSpacing="70">
              {[{ s: ic, w: 30 }, { s: cizgi, w: 12 }, { s: "none", w: 0 }].map((k, i) => (
                <text key={i} x="517" y="836" fill={ic} stroke={k.s} strokeWidth={k.w} strokeLinejoin="miter" textLength={genislik} lengthAdjust="spacingAndGlyphs">{numara}</text>
              ))}
            </g>
          )}
          {isim && (
            // Numara yoksa isim numaranin yerinde durur (bosluk kalmasin)
            <text x="482" y={numara ? 962 : 700} textAnchor="middle" fill={ic} style={YAZI} fontWeight="700" fontSize="112" textLength={Math.min(isim.length * 37, 470)} lengthAdjust="spacingAndGlyphs">{isim}</text>
          )}
        </svg>
      )}
    </div>
  );
}

function Foto({ src, oran, alt, children }: { src: string; oran: string; alt: string; children?: ReactNode }) {
  return (
    <div className="fm-foto" style={{ aspectRatio: oran }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} />
      {children}
    </div>
  );
}

// On yuzde 3D logo secilince gogusteki rozetin yeri isaretlenir (viewBox: on fotografin 900 px olcusu, rozet ~ (442, 490))
function Logo3d() {
  return (
    <svg viewBox="0 0 900 1314" aria-hidden className="fm-3d">
      <circle cx="442" cy="490" r="112" fill="none" stroke="#fff" strokeWidth="10" strokeDasharray="22 14" opacity=".95" />
      <circle cx="442" cy="490" r="112" fill="none" stroke="var(--bordo)" strokeWidth="4" strokeDasharray="22 14" />
      <g transform="translate(442 722)">
        <rect x="-190" y="-38" width="380" height="76" rx="38" fill="#1a1a1a" />
        <text y="15" textAnchor="middle" fill="#fff" style={YAZI} fontWeight="800" fontSize="44" letterSpacing="2">3D KABARTMALI ROZET</text>
      </g>
    </svg>
  );
}

type Props = { hedef: number; bedenler: string[]; fiyat: number; kapora: number; yaziUcret: number; logo3dUcret: number; gorseller: VitrinGorsel[]; jogo: VitrinGorsel | null };
// Galeride gosterilen: secili rengin gercek fotograflari (arka, on, takim) ya da panelden yuklenen bir fotograf (id)
type Gorunum = "arka" | "on" | "takim" | number;
const GORUNUM_AD = { arka: "Arka", on: "Ön", takim: "Takım" } as const;

export default function FormaIstemci({ hedef, bedenler, fiyat, kapora, yaziUcret, logo3dUcret, gorseller, jogo }: Props) {
  const [durum, gonder, bekliyor] = useActionState<SiparisSonuc, FormData>(siparisAction, {});
  const [renk, setRenk] = useState<FormaRenk>("kirmizi");
  const [isim, setIsim] = useState("");
  const [numara, setNumara] = useState("");
  const [beden, setBeden] = useState("");
  const [yazi, setYazi] = useState(true);
  const [logo3d, setLogo3d] = useState(false);
  // Gercek formanin arka fotografiyla acilir (Derin: "benim attigim png halinde")
  const [gorunum, setGorunum] = useState<Gorunum>("arka");
  const [kopya, setKopya] = useState("");
  const arka = isim.toLocaleUpperCase("tr").replace(/[^A-ZÇĞİÖŞÜ .'-]/g, "").slice(0, 12);
  // Uygunsuz ifade onizlemede de basilmaz; sunucu da reddeder
  const arkaKotu = arka !== "" && uygunsuz(arka);
  const arkaGoster = arkaKotu ? "" : arka;
  const toplam = fiyat + (yazi ? yaziUcret : 0) + (logo3d ? logo3dUcret : 0);
  const foto = typeof gorunum === "number" ? gorseller.find((g) => g.id === gorunum) : undefined;

  // React, action bitince formu sifirlar: sunucu hata donerse kontrollu radyo/onay kutulari DOM'da varsayilana doner
  // ama ekranda eski secim gorunur (denetim 2026-12-01: beyaz secilip kirmizi kaydedildi). Bu yuzden gonderimi
  // kendimiz yapiyoruz; form sifirlanmaz, hata sonrasi yazilanlar ve secimler yerinde kalir. JS yokken action calisir.
  const gonderElle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    startTransition(() => gonder(f));
  };

  const kopyala = async (s: string, ne: string) => {
    try { await navigator.clipboard.writeText(s); setKopya(ne); setTimeout(() => setKopya(""), 1800); } catch { /* izin yok */ }
  };

  return (
    <section className={`s-bolum kap fm-urun ${numaraFont.variable}`} id="siparis" aria-labelledby="siparis-b">
      <div className="fm-duzen">
        <div className="fm-onizleme">
          <figure className={`fm-sahne${foto ? " foto" : ""}`}>
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="fm-yuklu" src={gorselYolu(foto)} alt={foto.aciklama || "Forma lansman fotoğrafı"} />
            ) : gorunum === "arka" ? (
              <Arka renk={renk} isim={arkaGoster} numara={numara} yazi={yazi} />
            ) : gorunum === "on" ? (
              <Foto src={FOTO(renk, "on")} oran={ORAN.on} alt={`${FORMA_RENKLER[renk].ad} formanın önü${logo3d ? ", göğüste 3D kabartmalı rozet" : ""}`}>{logo3d && <Logo3d />}</Foto>
            ) : (
              <Foto src={FOTO(renk, "takim")} oran={ORAN.takim} alt={`${FORMA_RENKLER[renk].ad} takım: forma, şort ve tozluk`} />
            )}
            {!foto && <figcaption>{FORMA_RENKLER[renk].ad} forma · {GORUNUM_AD[gorunum as keyof typeof GORUNUM_AD].toLocaleLowerCase("tr")}{gorunum === "arka" && yazi && (arkaGoster || numara) ? " · senin baskınla" : ""}</figcaption>}
          </figure>
          <div className="fm-kucukler" role="group" aria-label="Görseller">
            {(["arka", "on", "takim"] as const).map((g) => (
              <button key={g} type="button" className="fm-k-foto" aria-pressed={gorunum === g} aria-label={`${FORMA_RENKLER[renk].ad} forma: ${GORUNUM_AD[g].toLocaleLowerCase("tr")}`} onClick={() => setGorunum(g)}>
                {g === "arka"
                  ? <Arka renk={renk} isim={arkaGoster} numara={numara} yazi={yazi} kucuk />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={FOTO(renk, g)} alt="" loading="lazy" />}
                <span>{GORUNUM_AD[g]}</span>
              </button>
            ))}
            {gorseller.map((g, i) => (
              <button key={g.id} type="button" className="fm-k-foto" aria-pressed={gorunum === g.id} aria-label={g.aciklama || `Fotoğraf ${i + 1}`} onClick={() => setGorunum(g.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gorselYolu(g)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>

        <div className="fm-kutu">
          <p className="fm-jogo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {jogo && <img src={gorselYolu(jogo)} alt="JOGO" />}
            <span>İYTE Futbol <i aria-hidden>×</i> <b>JOGO</b> iş birliği</span>
          </p>
          <h2 id="siparis-b">İYTE Futbol Forması</h2>
          <p className="fm-fiyat">{TL(fiyat)} <small>· kapora {TL(kapora)}</small></p>
          <p className="fm-ozet">Topluluğun forması geldi. Tek tek değil, parti parti üretiliyor: {hedef} kişi olunca sipariş veriliyor.</p>

          {durum.tamam ? (
            <div className="s-ozet fm-sonuc" role="status">
              <strong>Siparişin alındı.</strong>
              <p>Sipariş kodun: <b className="kod">{durum.kod}</b> <button type="button" className="kopya" onClick={() => kopyala(durum.kod, "kod")}>{kopya === "kod" ? "Kopyalandı" : "Kopyala"}</button></p>
              <p>{durum.ozet}</p>
              <p>Toplam {TL(durum.tutar)}; şimdi {TL(durum.kapora)} kapora, kalan {TL(Math.max(0, durum.tutar - durum.kapora))} parti dolunca.</p>
              {durum.iban ? (
                <>
                  <p>{TL(durum.kapora)} kaporayı aşağıdaki IBAN&apos;a gönder, açıklamaya kodunu yaz.</p>
                  <p className="iban">{durum.iban} <button type="button" className="kopya" onClick={() => kopyala(durum.iban.replace(/\s/g, ""), "iban")}>{kopya === "iban" ? "Kopyalandı" : "IBAN'ı kopyala"}</button></p>
                  {durum.alici && <small>Alıcı: {durum.alici}</small>}
                </>
              ) : (
                <p>IBAN bilgisi kısa süre içinde paylaşılacak; kodunu sakla. Sorun olursa sipariş kodunla birlikte <a href={ILETISIM}>{EPOSTA}</a> adresine yaz.</p>
              )}
              <small>Kapora ulaşınca siparişin onaylanır ve parti sayacına eklenir.</small>
            </div>
          ) : (
            <form action={gonder} onSubmit={gonderElle} className="s-form fm-form">
              <BotTuzagi />
              <fieldset className="fm-renk">
                <legend>Renk: <b>{FORMA_RENKLER[renk].ad}</b></legend>
                <div>
                  {FORMA_RENK_SIRA.map((k) => (
                    <label key={k} className={renk === k ? "secili" : ""}>
                      <input type="radio" name="renk" value={k} checked={renk === k} onChange={() => { setRenk(k); if (typeof gorunum === "number") setGorunum("arka"); }} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/img/forma/${k}-on-k.webp`} alt="" width={64} height={93} />
                      <span>{FORMA_RENKLER[k].ad}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="fm-beden">
                <legend>Beden</legend>
                <div>
                  {bedenler.map((b) => (
                    <label key={b} className={beden === b ? "secili" : ""}>
                      <input type="radio" name="beden" value={b} required checked={beden === b} onChange={() => setBeden(b)} />
                      <span>{b}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="fm-secenek">
                <label className={"fm-kart" + (yazi ? " acik" : "")}>
                  <input type="checkbox" name="yazi" checked={yazi} onChange={(e) => { setYazi(e.target.checked); setGorunum("arka"); }} />
                  <span className="fm-kart-y"><b>Arkaya isim ve numara</b><small>{ARKA_UST} yazısının altına numaran, onun altına ismin basılır</small></span>
                  <span className="fm-ucret">+{TL(yaziUcret)}</span>
                </label>
                {yazi && (
                  <div className="s-yan fm-yazi">
                    <label>İsim (en çok 12 harf)<input name="arka_isim" value={arka} onChange={(e) => { setIsim(e.target.value); setGorunum("arka"); }} onFocus={() => setGorunum("arka")} maxLength={12} autoCapitalize="characters" /></label>
                    {arkaKotu && <p className="s-hata fm-uyari" role="alert">Forma arkasına bu ifade yazılamaz. Başka bir isim yaz.</p>}
                    <label>Numara<input name="numara" type="number" min={1} max={99} inputMode="numeric" value={numara} onChange={(e) => { setNumara(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 2)); setGorunum("arka"); }} onFocus={() => setGorunum("arka")} /></label>
                  </div>
                )}
                <label className={"fm-kart" + (logo3d ? " acik" : "")}>
                  <input type="checkbox" name="logo3d" checked={logo3d} onChange={(e) => { setLogo3d(e.target.checked); if (e.target.checked) setGorunum("on"); }} />
                  <span className="fm-kart-y"><b>3D logo</b><small>Göğüste kabartmalı rozet</small></span>
                  <span className="fm-ucret">+{TL(logo3dUcret)}</span>
                </label>
              </div>

              <label>Ad Soyad<input name="ad" autoComplete="name" required maxLength={80} /></label>
              <label>Telefon<input name="telefon" type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" required maxLength={30} /></label>

              <dl className="fm-hesap" aria-live="polite">
                <div><dt>{FORMA_RENKLER[renk].ad} forma{beden ? ` · ${beden}` : ""}</dt><dd>{TL(fiyat)}</dd></div>
                {yazi && <div><dt>İsim ve numara</dt><dd>+{TL(yaziUcret)}</dd></div>}
                {logo3d && <div><dt>3D logo</dt><dd>+{TL(logo3dUcret)}</dd></div>}
                <div className="fm-top"><dt>Toplam</dt><dd>{TL(toplam)}</dd></div>
                <div className="fm-alt"><dt>Şimdi kapora</dt><dd>{TL(kapora)}</dd></div>
                <div className="fm-alt"><dt>Parti dolunca</dt><dd>{TL(Math.max(0, toplam - kapora))}</dd></div>
              </dl>

              <RobotKontrol key={durum.rn || "ilk"} />
              {durum.hata && <p className="s-hata" role="alert">{durum.hata}</p>}
              <div className="s-dugme">
                <button className="btn" type="submit" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : `Sipariş ver · ${TL(kapora)} kapora`}</button>
              </div>
              <small className="ornek">Telefonun yalnızca parti dolunca sana ulaşmak için kullanılır, sitede gösterilmez.</small>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
