"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { basvuruAction } from "./islemler";
import BotTuzagi from "@/components/BotTuzagi";
import RobotKontrol from "@/components/RobotKontrol";
import { KADRO_AZAMI_KARAKTER, KADRO_EN_AZ, KADRO_EN_COK } from "@/lib/turnuva-hesap";

// IYTE CUP resmi takim basvuru formu (Derin, 2026-12-09: Google Forms icin yazdigi metin birebir). Soru aciklamalari
// ve onay metinleri Derin'in yazdigi gibidir; yalniz ucret ayardan gelir. Panelde Turnuva > Basvurular'a duser.
// Sunucu her onay grubunu ayrica dogrular (islemler.ts ONAY_GRUPLARI ile ayni alan adlari).
const ONAY_GRUPLARI: { alanlar: string[]; hata: string }[] = [
  { alanlar: ["onay_ucret"], hata: "Katılım ücreti ve iade politikası onayını işaretlemen gerekli." },
  { alanlar: ["onay_sozlesme", "onay_feragat"], hata: "Islak imzalı belge teslim taahhüdündeki iki kutunun ikisini de işaretlemen gerekli." },
  { alanlar: ["onay_uygunluk", "onay_mac", "onay_disiplin", "onay_medya", "onay_saglik"], hata: "Kural kitapçığı, disiplin ve organizasyon yükümlülüklerindeki beş kutunun hepsini işaretlemen gerekli." },
];
const ONAY_SAYISI = ONAY_GRUPLARI.reduce((s, g) => s + g.alanlar.length, 0);

const FORMA_SECENEK = [
  { v: "ozel", m: "Özel forma yaptıracağız (İYTE Futbol Topluluğu logosunun formaya eklenmesi zorunludur)." },
  { v: "tek_renk", m: "Tek renk forma/tişört veya yelek ile oynayacağız." },
  { v: "kararsiz", m: "Henüz karar vermedik (Özel forma yaptırmamız hâlinde topluluk logosunu eklemeyi kabul ediyoruz)." },
];

function Onay({ ad, bas, children }: { ad: string; bas?: string; children: ReactNode }) {
  return (
    <label className="b-onay">
      <input type="checkbox" name={ad} />
      <span>{bas && <b>{bas}: </b>}{children}</span>
    </label>
  );
}

export default function BasvuruFormu({ turnuva, ucret }: { turnuva: string; ucret: string }) {
  const [d, gonder, bekliyor] = useActionState(basvuruAction, {});
  const [liste, setListe] = useState("");
  const [isaretli, setIsaretli] = useState(0);
  const [yerelHata, setYerelHata] = useState<string | null>(null);
  const say = liste.split("\n").filter((s) => s.trim()).length;

  // onSubmit + startTransition: React'in form action'i hata donunce de alanlari sifirliyordu (yazilan kadro ve
  // isaretlenen onaylar kayboluyordu). Gonderimi kendimiz yapiyoruz; form sifirlanmaz. JS yokken action calisir.
  function gonderTut(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const eksik = ONAY_GRUPLARI.find((g) => g.alanlar.some((a) => fd.get(a) !== "on"));
    if (eksik) {
      setYerelHata(eksik.hata);
      const ilk = eksik.alanlar.find((a) => fd.get(a) !== "on");
      form.querySelector<HTMLInputElement>(`input[name="${ilk}"]`)?.focus();
      return;
    }
    // Form noValidate: robot kutusunun tarayici kontrolu calismaz, burada bakilir (asil kontrol sunucuda)
    if (!fd.get("robot_cevap")) {
      setYerelHata("Göndermeden önce “Robot değilim” kutusunu işaretle ve doğrulamanın bitmesini bekle.");
      form.querySelector<HTMLInputElement>(".robot input[type=checkbox]")?.focus();
      return;
    }
    setYerelHata(null);
    startTransition(() => gonder(fd));
  }
  // Onay sayaci: isaretli kutu sayisi formdan okunur (kutular kontrolsuz; sifirlanmadiklari icin durum DOM'dadir)
  function degisti(e: FormEvent<HTMLFormElement>) {
    const el = e.target as HTMLInputElement;
    if (el.type !== "checkbox") return;
    setIsaretli(e.currentTarget.querySelectorAll('input[type="checkbox"][name^="onay_"]:checked').length);
    if (yerelHata) setYerelHata(null);
  }

  if (d.tamam) {
    return (
      <div className="s-ozet" role="status">
        <strong>Başvurun alındı.</strong>
        <p>{d.takim} için {turnuva} başvurunu inceleyip kaptana WhatsApp&apos;tan dönüş yapacağız.</p>
        <p>Katılım ücretini ve ıslak imzalı belgeleri organizasyonun bildireceği süre içinde teslim etmeyi unutma.</p>
        <p><Link href="/turnuva" style={{ color: "inherit" }}>Turnuva sayfasına dön →</Link></p>
      </div>
    );
  }
  const hata = yerelHata ?? d.hata;
  return (
    <form action={gonder} onSubmit={gonderTut} onChange={degisti} className="s-form b-form" noValidate>
      <BotTuzagi />

      <fieldset className="b-bolum">
        <legend><span className="b-no">1</span>Takım ve Yetkili Bilgileri</legend>
        <label>Takım Adı
          <input name="takim" maxLength={40} required placeholder="Örn. Mühendislik United" />
        </label>
        <label>Takımın Resmî Instagram Hesabı (@kullanıcıadı)
          <small className="b-ipucu" id="ip-ig">Sözleşme gereği her takımın kendi adına resmî bir Instagram hesabı açması, @iytefutbol hesabını ve @iytefutbol&apos;un takip ettiği hesapları takip etmesi zorunludur.</small>
          <input name="instagram" maxLength={80} required autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@takimadi" aria-describedby="ip-ig" />
        </label>
        <label>Takım Kaptanı (Başvuruyu Yapan Sorumlu) Bilgileri
          <small className="b-ipucu" id="ip-kaptan">Ad Soyad – Okul No (veya Akademik Unvan) – Bölüm / Sınıf şeklinde yazınız.</small>
          <input name="kaptan_bilgi" maxLength={200} required autoComplete="off" placeholder="Ali Yılmaz – 290201001 – Bilgisayar Müh. / 3" aria-describedby="ip-kaptan" />
        </label>
        <label>Takım Kaptanı Telefon Numarası (WhatsApp)
          <input name="telefon" type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" required />
        </label>
        <label>Kulüpler Birliği Temsilcisi Bilgileri
          <small className="b-ipucu" id="ip-temsilci">Ad Soyad – Okul No – Bölüm / Sınıf – Telefon şeklinde yazınız. Temsilcinin en az 2.00 GNO&apos;ya sahip olması zorunludur. (Kaptan aynı zamanda temsilci ise &quot;Kaptan ile aynı&quot; yazınız.)</small>
          <input name="temsilci" maxLength={200} required autoComplete="off" aria-describedby="ip-temsilci" />
        </label>
        <fieldset className="b-secim">
          <legend>Özel Forma Kullanım Durumu</legend>
          {FORMA_SECENEK.map((s) => (
            <label key={s.v} className="b-onay b-radyo">
              <input type="radio" name="forma_durumu" value={s.v} required />
              <span>{s.m}</span>
            </label>
          ))}
        </fieldset>
      </fieldset>

      <fieldset className="b-bolum">
        <legend><span className="b-no">2</span>Kadro ve Katılım Ücreti</legend>
        <label>
          <span className="b-etiket">Takım Kadro Listesi
            <small className={say >= KADRO_EN_AZ && say <= KADRO_EN_COK ? "b-tamam" : undefined} aria-live="polite">
              {say} oyuncu{say < KADRO_EN_AZ ? ` · en az ${KADRO_EN_AZ}` : say > KADRO_EN_COK ? ` · en fazla ${KADRO_EN_COK}` : " ✓"}
            </small>
          </span>
          <small className="b-ipucu" id="ip-kadro">Kadronuzdaki tüm oyuncuların (yalnızca aktif İYTE öğrencileri ve İYTE akademisyenleri) Ad Soyad – Okul No (veya Akademik Unvan) – Bölüm – Telefon bilgilerini her satıra bir kişi gelecek şekilde yazınız. (Maça çıkış en az 5, sahada en fazla 7 oyuncu.)</small>
          <textarea name="oyuncular" rows={10} maxLength={KADRO_AZAMI_KARAKTER} value={liste} onChange={(e) => setListe(e.target.value)} aria-describedby="ip-kadro"
            placeholder={"Ali Yılmaz – 290201001 – Bilgisayar Müh. – 0555 123 45 67\nAyşe Kaya – 300203045 – Mimarlık – 0532 987 65 43\n…"} />
        </label>
        <fieldset className="b-secim">
          <legend>Katılım Ücreti ({ucret}) ve İade Politikası Onayı</legend>
          <Onay ad="onay_ucret">
            Turnuva katılım ücretinin takım başına {ucret} olduğunu; ödemenin belirtilen süre içinde tamamlanmaması hâlinde başvurunun geçersiz sayılacağını, disiplin sebebiyle turnuvadan men edilen takımlara hiçbir ücret iadesi yapılmayacağını ve yalnızca turnuvanın yarıda kalması durumunda oynanmayan maçlar için Yönetim Kurulu kararıyla iade değerlendirmesi yapılacağını kabul ediyorum.
          </Onay>
        </fieldset>
      </fieldset>

      <fieldset className="b-bolum">
        <legend><span className="b-no">3</span>Sözleşme, Feragat ve Turnuva Yükümlülükleri</legend>
        <fieldset className="b-secim">
          <legend>Islak İmzalı Belge Teslim Taahhüdü <small>Tüm şıkların işaretlenmesi zorunludur.</small></legend>
          <Onay ad="onay_sozlesme" bas="Takım Sözleşmesi">
            İYTE CUP Katılım Şartları ve Takım Sözleşmesi&apos;nin takım kaptanı (takım temsilcisi) ve Kulüpler Birliği temsilcisi tarafından ıslak imzalı olarak teslim edileceğini taahhüt ediyorum.
          </Onay>
          <Onay ad="onay_feragat" bas="Oyuncu Feragat Formu (Oyuncu Sözleşmesi)">
            Katılım Feragat ve Sorumluluk Kabul Formu&apos;nun kadrodaki her bir oyuncu tarafından ayrı ayrı okunup imzalanacağını; imzalı formu teslim edilmeyen hiçbir oyuncunun müsabakalarda oynatılmayacağını kabul ediyorum.
          </Onay>
        </fieldset>
        <fieldset className="b-secim">
          <legend>Kural Kitapçığı, Disiplin ve Organizasyon Yükümlülükleri Onayı <small>Tüm şıkların işaretlenmesi zorunludur.</small></legend>
          <Onay ad="onay_uygunluk" bas="Katılım Uygunluğu">
            Takımımızdaki tüm oyuncu ve sorumluların aktif İYTE öğrencisi veya İYTE akademisyeni olduğunu; kapsam dışından oyuncu oynatılması hâlinde takımımızın doğrudan diskalifiye edileceğini kabul ediyorum.
          </Onay>
          <Onay ad="onay_mac" bas="Maç Kuralları ve Oyuncu Değişikliği">
            Maçların 40&apos;ar dakikalık 2 devre (5 dk devre arası) oynanacağını; maç saatinden en az 15 dakika önce sahada hazır bulunmayan takımlara hükmen mağlubiyet/diskalifiye uygulanacağını; normal sürede en fazla 5 oyuncu değişikliği (uzatma devrelerinde +1) yapılabileceğini; sahaya en az 5 oyuncuyla çıkılacağını ve 2 maça çıkmayan takımın doğrudan diskalifiye (+5 averaj) edileceğini kabul ediyorum.
          </Onay>
          <Onay ad="onay_disiplin" bas="Disiplin, Kart Cezaları ve Tribün Sorumluluğu">
            Hakem kararları ile raporlarının bağlayıcı olduğunu; direkt kırmızı kartın 2 maç, çift sarıdan kırmızı kartın 1 maç ceza gerektirdiğini; küfür, hakaret, tehdit, kavga ve provokatif davranışlarda puan silme, uzaklaştırma veya men cezası uygulanabileceğini; itirazların yalnızca Kulüpler Birliği temsilcisi üzerinden yapılacağını ve takımımızın kendi taraftarlarının tribün davranışlarından sorumlu olduğunu kabul ediyorum.
          </Onay>
          <Onay ad="onay_medya" bas="Sosyal Medya, Forma Logosu ve Görsel Kayıt">
            Resmî duyuruların yalnızca İYTE Futbol Topluluğu internet sitesi ve @iytefutbol Instagram hesabından yapılacağını; her maç öncesi topluluk logosu ve @iytefutbol etiketiyle en az 1 paylaşım yapacağımızı, özel formalarda topluluk logosunu kullanacağımızı ve turnuva boyunca çekilen fotoğraf/videoların ücretsiz tanıtım ve arşiv amaçlı kullanımına izin verdiğimizi kabul ediyorum.
          </Onay>
          <Onay ad="onay_saglik" bas="Sağlık, Risk Feragati ve Yetki Beyanı">
            Futbolun doğal sakatlık risklerini bildiğimizi; sağlık, sakatlık, acil müdahale masrafları ve kişisel eşya sorumluluğunun tamamen sporculara ait olduğunu (İYTE, SKS, hakemler ve organizasyonun sorumlu tutulamayacağını), Kulüpler Birliği temsilcimizin en az 2.00 GNO şartını sağladığını ve takım adına başvuru yapmaya tam yetkili olduğumu beyan ederim.
          </Onay>
        </fieldset>
      </fieldset>

      <p className={`b-sayac${isaretli === ONAY_SAYISI ? " b-tamam" : ""}`} aria-live="polite">Onaylar: {isaretli} / {ONAY_SAYISI}{isaretli === ONAY_SAYISI ? " ✓" : ""}</p>
      <RobotKontrol key={d.rn || "ilk"} />
      {hata && <p className="s-hata" role="alert">{hata}</p>}
      <div className="s-dugme">
        <button className="btn" type="submit" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Başvuruyu gönder"}</button>
      </div>
    </form>
  );
}
