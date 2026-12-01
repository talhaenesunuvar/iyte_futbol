"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { azaltilmis } from "@/lib/akici";

// Grup kurasi (KuraSahnesi) ve eleme kurasi (ElemeKuraSahnesi) ortak parcalari: iptal edilebilir bekleme/animasyon,
// tam ekran, klavye/sunum kumandasi, ikonlar ve kura topu. Gorsel dil kura.css (.t-kura) icinde.

// Normal hizda sureler (ms). Hizli = x0.4
export const SURE = { torba: 700, top: 620, salla: 460, acil: 450, oku: 520, kilit: 480, ucus: 720, otur: 320 };
export type Hiz = "normal" | "hizli";
export const CARPAN: Record<Hiz, number> = { normal: 1, hizli: 0.4 };
export const EGRI = "cubic-bezier(.16,1,.3,1)";

// Iptal edilebilir bekleme / animasyon
export class Iptal extends Error {}
export function bekle(ms: number, s: AbortSignal) {
  return new Promise<void>((ok, red) => {
    if (s.aborted) return red(new Iptal());
    const t = setTimeout(() => { s.removeEventListener("abort", birak); ok(); }, ms);
    const birak = () => { clearTimeout(t); red(new Iptal()); };
    s.addEventListener("abort", birak, { once: true });
  });
}
export async function oynat(el: Element | null, kare: Keyframe[], ms: number, s: AbortSignal, egri = EGRI) {
  if (s.aborted) throw new Iptal();
  if (!el || ms <= 0) return;
  const a = el.animate(kare, { duration: ms, easing: egri, fill: "none" });
  const birak = () => a.cancel();
  s.addEventListener("abort", birak, { once: true });
  try { await a.finished; } catch { /* iptal */ }
  s.removeEventListener("abort", birak);
  if (s.aborted) throw new Iptal();
}
export const merkez = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
export const gorunurMu = (r: DOMRect) => r.top >= 0 && r.bottom <= innerHeight;
// Kriptografik rastgele 0..n-1 (deneme kurasi)
export const rastgele = (n: number) => {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0] % n;
};

// Top torbadan cikip isik alanina ucar ve sallanir (hareket azaltilmissa cagrilmaz)
export async function topuCikar(kaynak: Element | null, top: HTMLElement | null, sure: (k: keyof typeof SURE) => number, s: AbortSignal) {
  if (kaynak && top) {
    const k = merkez(kaynak.getBoundingClientRect()), h = merkez(top.getBoundingClientRect());
    const dx = k.x - h.x, dy = k.y - h.y;
    await oynat(top, [
      { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(-240deg)`, opacity: 0 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(.85) rotate(-90deg)`, opacity: 1, offset: 0.55 },
      { transform: "none", opacity: 1 },
    ], sure("top"), s);
  }
  await oynat(top, [
    { transform: "rotate(0)" }, { transform: "rotate(-16deg) translateX(-4px)" }, { transform: "rotate(13deg) translateX(4px)" },
    { transform: "rotate(-9deg)" }, { transform: "rotate(6deg)" }, { transform: "rotate(0)" },
  ], sure("salla"), s, "ease-in-out");
}

// Top acilir, takim karti gorunur
export function kartiAc(kart: HTMLElement | null, sure: (k: keyof typeof SURE) => number, s: AbortSignal) {
  return oynat(kart, [
    { transform: "scale(.35) rotateY(80deg)", opacity: 0, filter: "blur(8px)" },
    { transform: "scale(1.07) rotateY(0)", opacity: 1, filter: "blur(0)", offset: 0.7 },
    { transform: "none", opacity: 1 },
  ], sure("acil"), s);
}

// Kartin kopyasi (React disinda, katmanda) hedef yuvaya ucar; yuva ekranda degilse once kaydirilir
export async function kartiUcur(kopya: HTMLElement | null, kart: HTMLElement | null, yuva: HTMLElement | null, katman: HTMLElement | null, ms: number, s: AbortSignal) {
  if (!kopya || !yuva || !kart || !katman) return;
  if (!gorunurMu(yuva.getBoundingClientRect())) {
    yuva.scrollIntoView({ block: "nearest", behavior: "smooth" });
    await bekle(480, s);
  }
  const r = kart.getBoundingClientRect(), y = yuva.getBoundingClientRect();
  const k = merkez(r), h = merkez(y);
  const olcek = Math.min(y.width / r.width, y.height / r.height, 1);
  Object.assign(kopya.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0" });
  katman.appendChild(kopya);
  try {
    await oynat(kopya, [
      { transform: "translate(0, 0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${(h.x - k.x) * 0.5}px, ${(h.y - k.y) * 0.5 - 70}px) scale(${(1 + olcek) / 2}) rotate(-5deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${h.x - k.x}px, ${h.y - k.y}px) scale(${olcek}) rotate(0)`, opacity: 0.9 },
    ], ms, s, "cubic-bezier(.45,0,.2,1)");
  } finally {
    kopya.remove();
  }
}

const tamEkranAbone = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};
const bosAbone = () => () => {};

// Tam ekran (projeksiyon): sahne elemani tam ekrana gecer
export function useTamEkran(sahne: RefObject<HTMLElement | null>) {
  const tamEkran = useSyncExternalStore(tamEkranAbone, () => !!document.fullscreenElement, () => false);
  const tamEkranVar = useSyncExternalStore(bosAbone, () => !!document.fullscreenEnabled, () => false);
  function tamEkranDegis() {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else sahne.current?.requestFullscreen().catch(() => {});
  }
  return { tamEkran, tamEkranVar, tamEkranDegis };
}

// Klavye: bosluk / sag ok / PageDown (sunum kumandasi) = siradaki; F = tam ekran
export function useKuraTuslari(ileriR: RefObject<(() => void) | null>, tamEkranDegis: () => void) {
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]")) return;
      if ([" ", "ArrowRight", "PageDown"].includes(e.key) && ileriR.current) {
        e.preventDefault();
        if (e.type === "keydown" && !e.repeat) ileriR.current();
      } else if (e.type === "keydown" && (e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        tamEkranDegis();
      }
    };
    addEventListener("keydown", tus);
    addEventListener("keyup", tus);
    return () => { removeEventListener("keydown", tus); removeEventListener("keyup", tus); };
  });
}

// Oynatma baslarken sahneyi menunun altina hizala (tam ekranda gerek yok)
export function sahneyeKaydir(el: HTMLElement | null) {
  if (!el || document.fullscreenElement) return;
  const ust = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 68;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - ust - 8, behavior: azaltilmis() ? "instant" : "smooth" });
}

export function Oynat() {
  return <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1.8v10.4L12 7z" fill="currentColor" /></svg>;
}

export function TamEkranIkon({ acik }: { acik: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      {acik
        ? <path d="M7 2v5H2M11 2v5h5M7 16v-5H2M11 16v-5h5" />
        : <path d="M2 7V2h5M16 7V2h-5M2 11v5h5M16 11v5h-5" />}
    </svg>
  );
}

// Futbol topu (kura topu): ortada besgen, cevresinde kose yonlerinde besgenler ve dikisler
export function Top() {
  const nokta = (cx: number, cy: number, r: number, d: number) => {
    const a = (d * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const bes = (cx: number, cy: number, r: number, ilk: number) =>
    Array.from({ length: 5 }, (_, i) => nokta(cx, cy, r, ilk + i * 72).map((v) => v.toFixed(2)).join(",")).join(" ");
  const yonler = [0, 1, 2, 3, 4].map((i) => -90 + i * 72);
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <defs>
        <radialGradient id="kr-top-g" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".65" stopColor="#EDEEF0" />
          <stop offset="1" stopColor="#B2B5B9" />
        </radialGradient>
        <clipPath id="kr-top-c"><circle cx="50" cy="50" r="46" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="46" fill="url(#kr-top-g)" />
      <g clipPath="url(#kr-top-c)" fill="#1A1A1A" stroke="#1A1A1A" strokeWidth="1.8" strokeLinejoin="round">
        <polygon points={bes(50, 50, 14, -90)} />
        {yonler.map((d) => {
          const [mx, my] = nokta(50, 50, 41, d);
          const [x1, y1] = nokta(50, 50, 14, d);
          const [x2, y2] = nokta(50, 50, 28, d);
          const [a1, b1] = nokta(mx, my, 13, d + 180 + 72);
          const [a2, b2] = nokta(50, 50, 30, d + 36);
          return (
            <g key={d}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              <line x1={a1} y1={b1} x2={a2} y2={b2} />
              <polygon points={bes(mx, my, 13, d + 180)} />
            </g>
          );
        })}
      </g>
      <circle cx="50" cy="50" r="46" fill="none" stroke="#8B151A" strokeWidth="3" />
    </svg>
  );
}
