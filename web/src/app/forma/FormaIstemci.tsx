"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { EPOSTA, ILETISIM } from "@/lib/ortak";
import { ARKA_UST, FORMA_RENKLER, FORMA_RENK_SIRA, gorselYolu, type FormaRenk, type VitrinGorsel } from "@/lib/forma-ortak";
import { siparisAction, type SiparisSonuc } from "./islemler";
import BotTuzagi from "@/components/BotTuzagi";

const GOVDE = "M62 14 L84 6 Q100 20 116 6 L138 14 L188 44 L170 84 L150 74 L150 208 Q100 216 50 208 L50 74 L30 84 L12 44 Z";
const TL = (n: number) => `${n.toLocaleString("tr-TR")} TL`;
const YAZI = { fontFamily: "var(--font-barlow-c), sans-serif" } as const;

// Forma cizimi. On yuz: rozet (3D logo seciliyse kabartmali buyuk rozet). Arka yuz: ustte sabit IZTECH,
// altinda isim, onun altinda numara (Derin, 2026-11-28). Renk secimine gore govde ve baski rengi degisir.
// kimlik: ayni sayfada birden cok cizim oldugu icin filtre id'si benzersiz olmali.
type CizimOzellik = { yuz: "on" | "arka"; renk: FormaRenk; isim: string; numara: string; yazi: boolean; logo3d: boolean; kimlik: string; kucuk?: boolean };
function Forma({ yuz, renk, isim, numara, yazi, logo3d, kimlik, kucuk }: CizimOzellik) {
  const r = FORMA_RENKLER[renk];
  const ornek = !isim && !numara;
  const etiket = yuz === "on"
    ? `${r.ad} formanın önü${logo3d ? ", 3D logo" : ""}`
    : yazi ? `${r.ad} formanın arkası: ${ARKA_UST}, ${isim || "isim"} ${numara || ""}` : `${r.ad} formanın arkası: ${ARKA_UST}, isimsiz`;
  return (
    <svg viewBox="0 0 200 222" role="img" aria-label={etiket} aria-hidden={kucuk || undefined}>
      {!kucuk && (
        <defs>
          <filter id={`${kimlik}-kabart`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1.6" stdDeviation="1.2" floodColor="#000" floodOpacity=".55" />
            <feDropShadow dx="0" dy="-.8" stdDeviation=".5" floodColor="#fff" floodOpacity=".45" />
          </filter>
        </defs>
      )}
      <path d={GOVDE} fill={r.govde} stroke={r.cizgi} strokeWidth="2" strokeLinejoin="round" />
      <path d="M150 74 L150 208 M50 74 L50 208" stroke={r.serit} strokeWidth="5" opacity=".55" />
      <path d="M12 44 L30 84 M188 44 L170 84" stroke={r.yaka} strokeWidth="4" />
      {yuz === "on" ? (
        <>
          <path d="M84 6 Q100 30 116 6" fill="none" stroke={r.yaka} strokeWidth="5" strokeLinecap="round" />
          {logo3d && !kucuk
            ? <image href="/img/logo-rozet.webp" x="106" y="40" width="38" height="38" filter={`url(#${kimlik}-kabart)`} />
            : <image href="/img/logo-rozet.webp" x="112" y="46" width="28" height="28" />}
          <text x="100" y="140" textAnchor="middle" fill={r.yazi} style={YAZI} fontStyle="italic" fontWeight="800" fontSize="19" letterSpacing="0.5">İYTE FUTBOL</text>
        </>
      ) : (
        <>
          <path d="M84 6 Q100 14 116 6" fill="none" stroke={r.yaka} strokeWidth="5" strokeLinecap="round" />
          <text x="100" y="50" textAnchor="middle" fill={r.yazi} style={YAZI} fontWeight="800" fontSize="15" letterSpacing="3">{ARKA_UST}</text>
          {yazi && (
            <>
              {/* Ikisi de bosken soluk ornek; biri yazildiysa yalniz yazilan gorunur (sipariste de yalniz o basilir) */}
              <text x="100" y="74" textAnchor="middle" fill={r.yazi} style={YAZI} fontWeight="800" fontSize={isim.length > 9 ? 15 : 19} letterSpacing="1.5" opacity={ornek ? 0.4 : 1}>{ornek ? "İSMİN" : isim}</text>
              <text x="100" y="152" textAnchor="middle" fill={r.yazi} style={YAZI} fontWeight="800" fontSize="74" opacity={ornek ? 0.4 : 1}>{ornek ? "10" : numara}</text>
            </>
          )}
        </>
      )}
    </svg>
  );
}

type Props = { bedenler: string[]; fiyat: number; kapora: number; yaziUcret: number; logo3dUcret: number; gorseller: VitrinGorsel[]; jogo: VitrinGorsel | null };
// Galeride gosterilen: canli cizim (on/arka) ya da panelden yuklenen bir fotograf (id)
type Gorunum = "on" | "arka" | number;

export default function FormaIstemci({ bedenler, fiyat, kapora, yaziUcret, logo3dUcret, gorseller, jogo }: Props) {
  const [durum, gonder, bekliyor] = useActionState<SiparisSonuc, FormData>(siparisAction, {});
  const [renk, setRenk] = useState<FormaRenk>("kirmizi");
  const [isim, setIsim] = useState("");
  const [numara, setNumara] = useState("");
  const [beden, setBeden] = useState("");
  const [yazi, setYazi] = useState(true);
  const [logo3d, setLogo3d] = useState(false);
  // Fotograf varsa urun sayfasi gibi ilk fotografla acilir; yoksa canli cizimle
  const [gorunum, setGorunum] = useState<Gorunum>(gorseller[0]?.id ?? "arka");
  const [kopya, setKopya] = useState("");
  const arka = isim.toLocaleUpperCase("tr").replace(/[^A-ZÇĞİÖŞÜ .'-]/g, "").slice(0, 12);
  const toplam = fiyat + (yazi ? yaziUcret : 0) + (logo3d ? logo3dUcret : 0);
  const foto = typeof gorunum === "number" ? gorseller.find((g) => g.id === gorunum) : undefined;
  const yuz: "on" | "arka" = gorunum === "on" ? "on" : "arka";
  const cizim = { renk, isim: arka, numara, yazi, logo3d };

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
    <section className="s-bolum kap fm-urun" id="siparis" aria-labelledby="siparis-b">
      <div className="fm-duzen">
        <div className="fm-onizleme">
          <figure className={`fm-sahne${foto ? " foto" : ""}${!foto && renk === "beyaz" ? " koyu" : ""}`}>
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={gorselYolu(foto)} alt={foto.aciklama || "Forma lansman fotoğrafı"} />
            ) : (
              <Forma yuz={yuz} {...cizim} kimlik="fm-buyuk" />
            )}
            {!foto && <figcaption>Önizleme: {FORMA_RENKLER[renk].ad} forma, {yuz === "on" ? "ön" : "arka"} yüz</figcaption>}
          </figure>
          <div className="fm-kucukler" role="group" aria-label="Görseller">
            <button type="button" aria-pressed={gorunum === "on"} aria-label="Önizleme: ön yüz" onClick={() => setGorunum("on")}>
              <Forma yuz="on" {...cizim} kimlik="fm-k-on" kucuk /><span>Ön</span>
            </button>
            <button type="button" aria-pressed={gorunum === "arka"} aria-label="Önizleme: arka yüz" onClick={() => setGorunum("arka")}>
              <Forma yuz="arka" {...cizim} kimlik="fm-k-arka" kucuk /><span>Arka</span>
            </button>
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
            <span><b>JOGO</b> iş birliğiyle</span>
          </p>
          <h2 id="siparis-b">İYTE Futbol Forması</h2>
          <p className="fm-fiyat">{TL(fiyat)} <small>· kapora {TL(kapora)}</small></p>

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
                      <input type="radio" name="renk" value={k} checked={renk === k} onChange={() => { setRenk(k); if (typeof gorunum === "number") setGorunum("on"); }} />
                      <Forma yuz="on" renk={k} isim="" numara="" yazi={false} logo3d={false} kimlik={`fm-r-${k}`} kucuk />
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
                  <span className="fm-kart-y"><b>Arkaya isim ve numara</b><small>{ARKA_UST} yazısının altına ismin, onun altına numaran basılır</small></span>
                  <span className="fm-ucret">+{TL(yaziUcret)}</span>
                </label>
                {yazi && (
                  <div className="s-yan fm-yazi">
                    <label>İsim (en çok 12 harf)<input name="arka_isim" value={arka} onChange={(e) => { setIsim(e.target.value); setGorunum("arka"); }} onFocus={() => setGorunum("arka")} maxLength={12} autoCapitalize="characters" /></label>
                    <label>Numara<input name="numara" type="number" min={1} max={99} inputMode="numeric" value={numara} onChange={(e) => { setNumara(e.target.value.slice(0, 2)); setGorunum("arka"); }} onFocus={() => setGorunum("arka")} /></label>
                  </div>
                )}
                <label className={"fm-kart" + (logo3d ? " acik" : "")}>
                  <input type="checkbox" name="logo3d" checked={logo3d} onChange={(e) => { setLogo3d(e.target.checked); setGorunum("on"); }} />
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
