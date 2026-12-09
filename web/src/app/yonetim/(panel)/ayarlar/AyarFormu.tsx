"use client";

import { startTransition, useActionState } from "react";
import type { Ayarlar } from "@/lib/ayar";
import { ayarKaydet, type AyarSonuc } from "./islemler";

export default function AyarFormu({ a }: { a: Ayarlar }) {
  const [d, gonder, bekliyor] = useActionState<AyarSonuc, FormData>(ayarKaydet, {});
  return (
    // Hata donunce yazilanlar kaybolmasin diye form sifirlamasi engellenir (action yerine elle gonderim)
    <form action={gonder} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => gonder(f)); }} className="y-form">
      <section className="y-kart">
        <h2>Forma ön siparişi</h2>
        <div className="y-satir">
          <label>Forma fiyatı (TL)<input name="forma_fiyat" type="number" min={0} defaultValue={a.forma_fiyat} required /></label>
          <label>Kapora (TL)<input name="forma_kapora" type="number" min={0} defaultValue={a.forma_kapora} required /></label>
          <label>Parti kişi sayısı<input name="forma_hedef" type="number" min={1} max={100} defaultValue={a.forma_hedef} required /></label>
        </div>
        <div className="y-satir">
          <label>Arkaya isim + numara (TL)<input name="forma_yazi_ucret" type="number" min={0} defaultValue={a.forma_yazi_ucret} required /></label>
          <label>3D logo (TL)<input name="forma_logo3d_ucret" type="number" min={0} defaultValue={a.forma_logo3d_ucret} required /></label>
        </div>
        <label>Bedenler (virgülle)<input name="forma_bedenler" defaultValue={a.forma_bedenler} /></label>
        <div className="y-satir">
          <label>IBAN<input name="iban" defaultValue={a.iban} placeholder="TR00 0000 0000 0000 0000 0000 00" autoComplete="off" /></label>
          <label>Alıcı adı<input name="iban_alici" defaultValue={a.iban_alici} /></label>
        </div>
        <p className="y-soluk">IBAN boşken sitede &quot;IBAN bilgisi kısa süre içinde paylaşılacak&quot; yazar.</p>
      </section>

      {/* Derin, 2026-12-09: basvuru formundaki uc resmi belge ve katilim ucreti. Link bossa sayfada "Bağlantı yakında eklenecek" yazar. */}
      <section className="y-kart">
        <h2>İYTE Cup başvuru belgeleri</h2>
        <label>Katılım ücreti (TL, takım başına)<input name="basvuru_ucret" type="number" min={0} defaultValue={a.basvuru_ucret} required /></label>
        <label>Halı Saha Oyun ve Turnuva Kuralları (Kural Kitapçığı) linki<input name="basvuru_belge_kural" type="url" defaultValue={a.basvuru_belge_kural} placeholder="https://drive.google.com/..." /></label>
        <label>Katılım Şartları ve Takım Sözleşmesi linki<input name="basvuru_belge_sozlesme" type="url" defaultValue={a.basvuru_belge_sozlesme} placeholder="https://drive.google.com/..." /></label>
        <label>Katılım Feragat ve Sorumluluk Kabul Formu linki<input name="basvuru_belge_feragat" type="url" defaultValue={a.basvuru_belge_feragat} placeholder="https://drive.google.com/..." /></label>
        <p className="y-soluk">Yalnız https:// ile başlayan linkler kabul edilir (Google Drive&apos;da &quot;bağlantıya sahip olan herkes görüntüleyebilir&quot; olarak paylaş). Boş bırakılan belgenin adı başvuru sayfasında yine görünür, yanında &quot;Bağlantı yakında eklenecek&quot; yazar. Ücret, başvuru sayfasındaki metinlerde &quot;4.000 TL&quot; biçiminde çıkar.</p>
      </section>

      <section className="y-kart">
        <h2>WhatsApp grupları</h2>
        <label>Ana sayfadaki grup düğmeleri (her satır: Ad | davet linki)
          <textarea name="whatsapp_gruplar" rows={3} defaultValue={a.whatsapp_gruplar} placeholder={"Duyuru grubu | https://chat.whatsapp.com/...\nHalı saha grubu | https://chat.whatsapp.com/..."} />
        </label>
        <p className="y-soluk">Boşsa ana sayfada WhatsApp düğmesi görünmez. Yalnız chat.whatsapp.com davet linkleri kabul edilir.</p>
      </section>

      <section className="y-kart">
        <h2>Sahalar</h2>
        <label>Okul sahası randevu adresi<input name="okul_randevu_url" type="url" defaultValue={a.okul_randevu_url} /></label>
        <label>Okul sahası açıklaması<textarea name="okul_saha_bilgi" rows={2} defaultValue={a.okul_saha_bilgi} /></label>
        <label>Köy Sahası adresi (link)<input name="koy_url" defaultValue={a.koy_url} placeholder="/koy-sahasi ya da https://koy.iytefutbol.com" /></label>
        <label>Köy Sahası açık adresi<input name="koy_adres" defaultValue={a.koy_adres} /></label>
        <label>Köy Sahası konumu (Google Haritalar linki)<input name="koy_harita" defaultValue={a.koy_harita} placeholder="https://maps.app.goo.gl/... ya da 38.3231, 26.6402" /></label>
        <p className="y-soluk">Google Haritalar&apos;da sahayı aç → Paylaş → Bağlantıyı kopyala, buraya yapıştır. Köy Sahası sayfasında harita ve &quot;Google Haritalar&apos;da aç&quot; düğmesi çıkar.{a.koy_harita && (a.koy_konum ? ` Konum bulundu: ${a.koy_konum}.` : " Linkten koordinat çıkarılamadı: sayfada harita yerine yalnız düğme görünür (koordinatı \"enlem, boylam\" olarak da yazabilirsin).")}</p>
      </section>

      <div className="y-dugmeler">
        <button className="y-btn" type="submit" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</button>
        {d.hata && <span className="y-hata" role="alert">{d.hata}</span>}
        {d.tamam && !bekliyor && <span className="y-tamam" role="status">Kaydedildi.</span>}
      </div>
    </form>
  );
}
