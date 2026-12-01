"use client";

import { useActionState, useRef, useState } from "react";
import { gorselEkleAction, type GorselSonuc } from "./islemler";

// Vitrin gorseli yukleyici (lansman fotografi ya da JOGO logosu). Gorsel tarayicida kucultulur ve data URL olarak
// server action'a gider (govde siniri 1 MB): fotograf en uzun kenar 1400 px JPEG, logo en uzun kenar 480 px PNG (saydamlik korunur).
const AZAMI = 880_000;

async function kucult(f: File, logo: boolean): Promise<string | null> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("yuklenemedi")); img.src = url; });
    if (!img.naturalWidth || !img.naturalHeight) return null;
    for (const kenar of logo ? [480, 320, 200] : [1400, 1100, 800]) {
      const o = Math.min(1, kenar / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * o));
      c.height = Math.max(1, Math.round(img.naturalHeight * o));
      const x = c.getContext("2d")!;
      x.imageSmoothingQuality = "high";
      if (!logo) { x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(img, 0, 0, c.width, c.height);
      for (const kalite of logo ? [1] : [0.84, 0.72, 0.6]) {
        const d = logo ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", kalite);
        if (d.length <= AZAMI) return d;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function GorselYukle({ tur, dugme }: { tur: "forma_galeri" | "jogo"; dugme: string }) {
  const [d, gonder, bekliyor] = useActionState<GorselSonuc, FormData>(gorselEkleAction, {});
  const [veri, setVeri] = useState("");
  const [hata, setHata] = useState("");
  const dosya = useRef<HTMLInputElement>(null);
  const logo = tur === "jogo";

  async function sec(f: File | undefined) {
    setHata(""); setVeri("");
    if (!f) return;
    if (!f.type.startsWith("image/")) { setHata("Görsel dosyası seç (JPG ya da PNG)."); return; }
    const v = await kucult(f, logo);
    if (!v) { setHata("Görsel okunamadı ya da küçültülemedi; başka bir dosya dene."); return; }
    setVeri(v);
  }

  return (
    <form action={(f) => { gonder(f); setVeri(""); if (dosya.current) dosya.current.value = ""; }} className="y-form y-gorsel-yukle">
      <input type="hidden" name="tur" value={tur} />
      <input type="hidden" name="veri" value={veri} />
      <div className="y-satir">
        <label>{logo ? "Logo dosyası (PNG önerilir)" : "Fotoğraf (JPG/PNG)"}
          <input ref={dosya} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => sec(e.target.files?.[0])} />
        </label>
        {!logo && <label>Açıklama (isteğe bağlı)<input name="aciklama" maxLength={120} placeholder="Örn. Kırmızı forma, ön" /></label>}
      </div>
      {veri && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={veri} alt="Seçilen görselin önizlemesi" className="y-gorsel-on" />
      )}
      <div className="y-dugmeler">
        <button className="y-btn" disabled={bekliyor || !veri}>{bekliyor ? "Yükleniyor…" : dugme}</button>
        {hata && <span className="y-hata" role="alert">{hata}</span>}
        {!hata && d.hata && <span className="y-hata" role="alert">{d.hata}</span>}
        {!hata && d.tamam && !bekliyor && !veri && <span className="y-tamam" role="status">{d.tamam}</span>}
      </div>
    </form>
  );
}
