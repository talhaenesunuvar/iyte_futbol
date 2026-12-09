"use client";

import { useRef, useState } from "react";
import { robotSoru } from "@/lib/robot-islem";

// "Robot degilim" kutusu. Isaretlenince sunucudan imzali soru alinir, tarayici kisa bir hesap yapar (is kaniti)
// ve sonuc gizli alanlarla forma eklenir. Sunucu kontrolu: lib/robot.ts robotGecti().
// Formu yeniden kullanirken (jeton tek kullanimlik) bileseni `key` degistirerek sifirla.

type Durum = "bos" | "calisiyor" | "tamam" | "hata";

async function coz(tuz: string, zorluk: number, iptal: () => boolean): Promise<string | null> {
  const enc = new TextEncoder();
  for (let n = 0; n < 4_000_000; n++) {
    if (n % 512 === 0) { if (iptal()) return null; await new Promise((r) => setTimeout(r, 0)); }
    const o = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${tuz}:${n}`)));
    let bit = 0;
    for (const x of o) { if (x === 0) { bit += 8; continue; } bit += Math.clz32(x) - 24; break; }
    if (bit >= zorluk) return String(n);
  }
  return null;
}

export default function RobotKontrol() {
  const [durum, setDurum] = useState<Durum>("bos");
  const [veri, setVeri] = useState<{ jeton: string; cevap: string } | null>(null);
  const [hata, setHata] = useState("");
  const tur = useRef(0);
  const kutu = useRef<HTMLInputElement>(null);
  // Dogrulama bitmeden gonderim tarayici tarafinda engellenir (kutu isaretli gorunse de)
  const gecerlilik = (m: string) => kutu.current?.setCustomValidity(m);

  const degis = async (isaretli: boolean) => {
    const benim = ++tur.current;
    setVeri(null); setHata("");
    if (!isaretli) { setDurum("bos"); gecerlilik(""); return; }
    setDurum("calisiyor"); gecerlilik("Doğrulama sürüyor, birkaç saniye bekle.");
    try {
      const s = await robotSoru();
      if (benim !== tur.current) return;
      if ("hata" in s) { setHata(s.hata); setDurum("hata"); gecerlilik(s.hata); return; }
      const cevap = await coz(s.tuz, s.zorluk, () => benim !== tur.current);
      if (benim !== tur.current) return;
      if (cevap === null) { setHata("Doğrulama tamamlanamadı, tekrar dene."); setDurum("hata"); gecerlilik("Doğrulama tamamlanamadı, kutuyu yeniden işaretle."); return; }
      setVeri({ jeton: s.jeton, cevap }); setDurum("tamam"); gecerlilik("");
    } catch {
      if (benim !== tur.current) return;
      setHata("Doğrulama yapılamadı. Bağlantını kontrol edip tekrar dene."); setDurum("hata"); gecerlilik("Doğrulama yapılamadı, kutuyu yeniden işaretle.");
    }
  };

  return (
    <div className={`robot ${durum}`}>
      <label>
        {/* required: kutu isaretlenmeden tarayici formu gondermez; asil kontrol sunucuda */}
        <input ref={kutu} type="checkbox" required checked={durum === "calisiyor" || durum === "tamam"} onChange={(e) => degis(e.target.checked)} />
        <span>Robot değilim</span>
      </label>
      <small role="status" aria-live="polite">
        {durum === "calisiyor" ? "Doğrulanıyor…" : durum === "tamam" ? "Doğrulandı ✓" : durum === "hata" ? hata : "Göndermeden önce işaretle"}
      </small>
      <input type="hidden" name="robot_jeton" value={veri?.jeton ?? ""} />
      <input type="hidden" name="robot_cevap" value={veri?.cevap ?? ""} />
    </div>
  );
}
