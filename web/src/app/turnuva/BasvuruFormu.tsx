"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { basvuruAction } from "./islemler";
import BotTuzagi from "@/components/BotTuzagi";

// IYTE Cup takim basvurusu (Derin, 2026-12-01). /turnuva/basvuru sayfasinda; panelde Turnuva > Basvurular'a duser.
export default function BasvuruFormu({ turnuva }: { turnuva: string }) {
  const [d, gonder, bekliyor] = useActionState(basvuruAction, {});
  const [liste, setListe] = useState("");
  const say = liste.split("\n").filter((s) => s.trim()).length;
  function gonderTut(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => gonder(fd));
  }
  if (d.tamam) {
    return (
      <div className="s-ozet" role="status">
        <strong>Başvurun alındı.</strong>
        <p>{d.takim} için {turnuva} başvurunu inceleyip kaptana WhatsApp&apos;tan ya da e-postayla dönüş yapacağız.</p>
        <p><Link href="/turnuva" style={{ color: "inherit" }}>Turnuva sayfasına dön →</Link></p>
      </div>
    );
  }
  return (
    // onSubmit + startTransition: React'in form action'i hata donunce de alanlari sifirliyordu (yazilan kadro kayboluyordu)
    <form action={gonder} onSubmit={gonderTut} className="s-form b-form" noValidate>
      <BotTuzagi />
      <h3>Takım bilgileri</h3>
      <label>Takım adı<input name="takim" maxLength={60} required placeholder="Örn. Mühendislik United" /></label>
      <div className="s-yan">
        <label>Kaptan ad soyad<input name="kaptan" autoComplete="name" maxLength={80} required /></label>
        <label>Kaptan telefonu<input name="telefon" type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" required /></label>
      </div>
      <label>Kaptanın okul e-postası<input name="eposta" type="email" autoComplete="email" placeholder="ad.soyad@std.iyte.edu.tr" required /></label>
      <label>
        <span className="b-etiket">Oyuncu listesi <small className={say >= 7 ? "b-tamam" : undefined}>{say} oyuncu{say < 7 ? " · en az 7" : " ✓"}</small></span>
        <textarea name="oyuncular" rows={9} maxLength={2000} value={liste} onChange={(e) => setListe(e.target.value)}
          placeholder={"Her satıra bir oyuncu: Ad Soyad, forma no\nAli Yılmaz, 10\nMehmet Kaya, 1\n…"} />
      </label>
      <label className="b-onay">
        <input type="checkbox" name="kural" required />
        <span>Turnuva kurallarını okudum; kadromuzdaki herkes İYTE öğrencisi. Bilgilerimiz yalnızca turnuva organizasyonu için kullanılır.</span>
      </label>
      {d.hata && <p className="s-hata" role="alert">{d.hata}</p>}
      <div className="s-dugme">
        <button className="btn" type="submit" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Başvuruyu gönder"}</button>
      </div>
    </form>
  );
}
