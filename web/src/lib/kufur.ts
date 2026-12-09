// Uygunsuz ifade suzgeci (Derin, 2026-12-02/03: "isim soy isim olarak kufurlu kelimeler yazmasinlar",
// forma arkasina "PIC" yazildi, parti listesinde ve randevu notunda kufur gorundu).
// Istemci ve sunucuda calisir; asil kontrol sunucudadir. Amac kusursuz sansur degil: acik kufru ve
// bilinen kacamaklari (bosluk, tekrar harf, rakamla yazim) durdurmak, masum kelimelere takilmamak.
// Kok listeleri bilerek dar tutuldu: "arayarak", "isik", "hasta sakaci" gibi kelimeler gecmeli.

const HARF: Record<string, string> = {
  "ı": "i", "İ": "i", "ş": "s", "ç": "c", "ğ": "g", "ö": "o", "ü": "u", "â": "a", "î": "i", "û": "u",
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "€": "e", "!": "i",
};

// Kelime tam olarak buysa
const TAM = new Set([
  "sik", "sikk", "got", "pic", "amk", "amq", "aq", "awk", "mk", "mq", "sg", "amcik", "yarak", "yarram", "yarrak",
  "sikko", "siko", "sktr", "skm", "skim", "sikm", "orsp", "gavat", "anani", "ebeni", "pici", "picin", "picim", "picsin", "gotu", "bok", "boktan",
  "ass", "dick", "cock", "cunt", "shit", "fck", "fuk", "fuq", "porno", "porn", "sex", "seks", "hitler", "nazi",
]);
// Kelime bununla basliyorsa (ek almis halleri de yakalar: "yarragi", "siktirgit", "orospucocugu")
const ON = [
  "yarak", "yarag", "yarrak", "yarrag", "yarram", "tasak", "tasag", "tassak", "tassag", "amcik", "amcig", "aminak", "aminas", "aminiz",
  "orospu", "orosbu", "orspu", "oruspu", "hasiktir", "pezevenk", "pezeveng", "siktir", "sittir", "sktir", "siq", "sikkafa",
  // "sik-" fiilinin e'li cekimleri ("sikerler", "sikeyim", "sikecek", "siken", "sikelim"): "sık-" kokunden gelemez (o "sıkar" olur)
  "siker", "sikey", "sikec", "siken", "sikem", "sikel",
  "sokayim", "sokarim", "sokucam", "kahpe", "ibne", "ipne", "yavsak", "pust", "gotveren", "gotlek", "gotos", "gotun", "gotune", "serefsiz",
  "kaltak", "surtuk", "fahise", "kevase", "godos", "durzu", "dasak", "dassak", "amcuk", "dalyarak", "dallama", "ananisik", "ananizi", "anasini", "avradini", "bacini", "ebenin", "picler", "piclik", "pickuru",
  "fuck", "motherf", "myass", "asshole", "bitch", "nigga", "nigger", "penis", "vajina", "vagina", "dildo", "pussy", "whore", "slut",
];
// Harfler bitistirilince icinde bu geciyorsa (bosluk/nokta ile bolerek yazma kacamagi). Yalniz uzun, baska
// kelimelerin birlesiminden tesadufen cikmayacak kaliplar.
const BITISIK = [
  "aminakoyim", "aminakoyayim", "aminakoyarim", "aminakoydu", "aminakodu", "aminasok", "aminiyim", "amkoyim", "amkoyayim", "ananisik", "anasinisik", "orospu", "orosbu", "pezevenk",
  "siktirgit", "sikeyim", "yarrak", "tassak", "gotveren", "yarakkafa", "yaraktasak", "fuckyou",
];

const duz = (s: string) => s.toLocaleLowerCase("tr").replace(/[ıİşçğöüâîû013457@$€!]/g, (c) => HARF[c] ?? c).normalize("NFD").replace(/[̀-ͯ]/g, "");
// Ayni harfin tekrarini teke indirir: "yarrrak" -> "yarak", "tassak" -> "tasak"
const tekle = (s: string) => s.replace(/(.)\1+/g, "$1");

function kelimeKotu(k: string) {
  if (TAM.has(k)) return true;
  return ON.some((o) => k.startsWith(o));
}

// "sik-" fiilinin i'li cekimleri ("sikiş", "sikti", "sikim", "sikik", "sikiyim", "sikici"). Harf duzlestirmede ı -> i oldugu icin
// "sıkış", "sıktı", "sıkıcı" gibi masum kelimelerle ayni gorunur; bu yuzden yalniz noktali i ile yazilmis kelimelerde aranir.
const SIK_I = ["sikis", "sikti", "sikim", "sikik", "sikiy", "sikic"];
// Kelimeyi duzlestirir ama noktasiz ı'yi korur (w'ye cevirir, hicbir kaliba uymaz). Tamami buyuk harfle ve İ'siz yazilmis
// kelimede (SIKIM) I'nin hangisi oldugu bilinemez; kufur sayilir (forma arkasi ve takim adi cogunlukla buyuk harf).
function noktaliDuz(metin: string) {
  return metin.replace(/[\p{L}\p{N}@$€!]+/gu, (p) => {
    const hepBuyuk = p === p.toLocaleUpperCase("tr") && p !== p.toLocaleLowerCase("tr") && !p.includes("İ");
    return hepBuyuk ? p.toLowerCase() : p.toLocaleLowerCase("tr").replace(/ı/g, "w");
  });
}

/** Metinde acik kufur / uygunsuz ifade var mi? */
export function uygunsuz(metin: string): boolean {
  // "Şık" gercek bir soyadi (Mehmet Şık): harf duzlestirmede "sik" olmasin diye once ayiklanir. "Amina Koyuncu" gibi
  // adlar icin "amina koy" yalniz ayri kelime olarak (koy / koyim / koyayim...) yakalanir.
  const ham = metin.toLocaleLowerCase("tr").replace(/(^|[^\p{L}])şık(?=$|[^\p{L}])/gu, "$1");
  const d = duz(ham);
  if (/(^|[^a-z])am\s*ina\s*koy(im|ayim|arim|dum|dugum|iyim)?($|[^a-z])/.test(d)) return true;
  const kelimeler = d.split(/[^a-z]+/).filter(Boolean);
  for (const k of kelimeler) {
    if (kelimeKotu(k) || kelimeKotu(tekle(k))) return true;
  }
  const noktali = duz(noktaliDuz(metin.replace(/(^|[^\p{L}])[şŞ][ıI][kK](?=$|[^\p{L}])/gu, "$1"))).split(/[^a-z]+/).filter(Boolean);
  for (const k of noktali) {
    if (SIK_I.some((o) => k.startsWith(o) || tekle(k).startsWith(o))) return true;
  }
  const bitisik = d.replace(/[^a-z]/g, "");
  const bitisikTek = tekle(bitisik);
  // Tekrar harfi teke indirilmis karsilastirma yalniz uzun kaliplarda: "yarrak" -> "yarak" kisalinca "arayarak",
  // "tassak" -> "tasak" kisalinca "hasta sakaci" gibi masum birlesimlere takilirdi.
  if (BITISIK.some((b) => bitisik.includes(b) || (b.length >= 8 && bitisikTek.includes(tekle(b))))) return true;
  // Tek tek harf yazma: "s i k", "a.m.k" -> tek harfli parcalar birlesince kotu kelime
  const tekHarfler = d.split(/[^a-z]+/).filter(Boolean);
  let dizi = "";
  for (const k of [...tekHarfler, ""]) {
    if (k.length === 1) { dizi += k; continue; }
    if (dizi.length >= 2 && kelimeKotu(dizi)) return true;
    dizi = "";
  }
  return false;
}

export const UYGUNSUZ_HATA = "Bu alanda uygunsuz ifade var. Lütfen düzelt.";

// Ad soyad: yalniz harf, bosluk, nokta, kesme, tire; en az iki kelime, her biri en az 2 harf.
// (Rakamli ya da tek kelimelik uydurma adlar randevu ve siparis listesini kirletiyordu.)
export function adSoyadHatasi(ad: string): string | null {
  const a = ad.trim().replace(/\s+/g, " ");
  if (a.length < 5) return "Adını ve soyadını yaz.";
  if (!/^[\p{L}][\p{L} .'’-]*$/u.test(a)) return "Ad soyad yalnız harflerden oluşmalı.";
  const k = a.split(" ").filter((x) => x.replace(/[^\p{L}]/gu, "").length >= 2);
  if (k.length < 2) return "Adını ve soyadını birlikte yaz.";
  if (/(.)\1{3,}/u.test(a)) return "Ad soyad geçerli görünmüyor.";
  if (uygunsuz(a)) return UYGUNSUZ_HATA;
  return null;
}

// Herkese acik listelerde gosterilecek ad: eski kayitlarda kalmis uygunsuz ad gizlenir.
export const gosterilecekAd = (ad: string, yedek = "•••") => (uygunsuz(ad) ? yedek : ad);
