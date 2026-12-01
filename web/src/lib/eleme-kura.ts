// Eleme kurasi saf hesaplari (Derin, 27-28 Kas: "gruplardan 1.ler diger gruplarin 2.leri ile eslesecek",
// "kura cek kismindaki gibi simulasyonundaki gibi kura cekmek istiyorum"). Veritabanina dokunmaz; panel action'i
// (sunucu, crypto randomInt), eleme kura ekrani (kayitli cekimi oynatir) ve deneme kurasi (istemci) kullanir.
import { ELEME, ELEME_BOY, type Asama, type Mac, type PuanSatiri } from "./turnuva-hesap";

// Torbadaki takim: grubu ve gruptaki yeri (1 = birinci, 2 = ikinci)
export type ElemeTorbaTakim = { takim_id: number; grup: string; yer: 1 | 2 };
export type ElemeTorbalari = { asama: Asama; birinciler: ElemeTorbaTakim[]; ikinciler: ElemeTorbaTakim[] };
// Bir cekim adimi: once birinci torbasindan `birinci` cekilir ve ilk turun `mac`. macina (ev) oturur,
// sonra ikinci torbasindan `ikinci` cekilir ve karsisina (deplasman) oturur. turnuva.eleme_kura bu dizinin JSON'u.
export type ElemeKuraAdim = { mac: number; birinci: number; ikinci: number };

const ILK_TUR: Record<number, Asama> = { 8: "son16", 4: "ceyrek", 2: "yari", 1: "final" };

// Grup siralamasindan iki torba. Kural elemeEslesme ile ayni: 1, 2, 4 ya da 8 grup, her grupta en az 2 takim.
export function elemeTorbalari(puan: Map<string, PuanSatiri[]>): ElemeTorbalari | { hata: string } {
  const g = [...puan.keys()].sort();
  const asama = ILK_TUR[g.length];
  if (!asama) return { hata: `Eleme ağacı için 1, 2, 4 ya da 8 grup gerekli (şu an ${g.length} grup var).` };
  for (const h of g) if ((puan.get(h)?.length ?? 0) < 2) return { hata: `${h} grubunda en az 2 takım olmalı.` };
  return {
    asama,
    birinciler: g.map((h) => ({ takim_id: puan.get(h)![0].takim.id, grup: h, yer: 1 as const })),
    ikinciler: g.map((h) => ({ takim_id: puan.get(h)![1].takim.id, grup: h, yer: 2 as const })),
  };
}

// Kalan birincilerin tamami, ayni gruptan olmayan kalan ikincilerle eslestirilebilir mi? (artirici yol ile
// en buyuk eslesme; en fazla 8x8, maliyetsiz). Tek grup (final) durumunda grup kurali yoktur.
function tamamlanabilir(b: ElemeTorbaTakim[], i: ElemeTorbaTakim[], serbest: boolean) {
  if (b.length !== i.length) return false;
  const uygun = (x: ElemeTorbaTakim, y: ElemeTorbaTakim) => serbest || x.grup !== y.grup;
  const eslesen = new Array<number>(i.length).fill(-1);
  const dene = (bi: number, gorulen: boolean[]): boolean => {
    for (let k = 0; k < i.length; k++) {
      if (gorulen[k] || !uygun(b[bi], i[k])) continue;
      gorulen[k] = true;
      if (eslesen[k] < 0 || dene(eslesen[k], gorulen)) { eslesen[k] = bi; return true; }
    }
    return false;
  };
  for (let bi = 0; bi < b.length; bi++) if (!dene(bi, new Array(i.length).fill(false))) return false;
  return true;
}

// Kura uretimi: canli cekimdeki gibi sirayla. Birinci torbasindan rastgele bir takim cekilir ve siradaki maca oturur;
// rakibi, ikinci torbasindaki BASKA gruptan kalan takimlar arasindan rastgele cekilir. Bir aday kalanlarin
// eslesmesini imkansiz kiliyorsa (or. son kalan birinci ile ikinci ayni gruptan) o aday atlanir; boylece cekim
// cikmaza girmez (UEFA kurasindaki bilgisayar denetimi gibi). rastgele(n): 0..n-1 arasi tamsayi.
export function elemeKuraUret(t: ElemeTorbalari, rastgele: (n: number) => number): ElemeKuraAdim[] {
  const serbest = t.birinciler.length === 1;
  const b = [...t.birinciler], i = [...t.ikinciler];
  if (!tamamlanabilir(b, i, serbest)) throw new Error("Eleme kurası için geçerli eşleşme yok.");
  const adimlar: ElemeKuraAdim[] = [];
  while (b.length) {
    const [x] = b.splice(rastgele(b.length), 1);
    const aday = i.filter((y) => serbest || y.grup !== x.grup).filter((y) => tamamlanabilir(b, i.filter((z) => z !== y), serbest));
    const y = aday[rastgele(aday.length)];
    i.splice(i.indexOf(y), 1);
    adimlar.push({ mac: adimlar.length + 1, birinci: x.takim_id, ikinci: y.takim_id });
  }
  return adimlar;
}

// Ilk turun maclari: macin sirasi = adimin `mac` alani; ev birinci, deplasman ikinci
export const elemeCiftleri = (adimlar: ElemeKuraAdim[]): [number, number][] =>
  [...adimlar].sort((a, b) => a.mac - b.mac).map((a) => [a.birinci, a.ikinci]);

// turnuva.eleme_kura metnini guvenle cozer; bozuk kayit null
export function elemeKuraCoz(ham: string | null | undefined): ElemeKuraAdim[] | null {
  if (!ham) return null;
  try {
    const v: unknown = JSON.parse(ham);
    if (!Array.isArray(v)) return null;
    const l: ElemeKuraAdim[] = [];
    for (const x of v) {
      if (!x || typeof x !== "object") continue;
      const { mac, birinci, ikinci } = x as Record<string, unknown>;
      if (typeof mac !== "number" || typeof birinci !== "number" || typeof ikinci !== "number") continue;
      l.push({ mac, birinci, ikinci });
    }
    return l.length ? l : null;
  } catch {
    return null;
  }
}

// Sonucu girilmis (skoru ya da golu olan) eleme maci sayisi: agaci yeniden kurmak bunlari siler
export function elemeOynanan(maclar: Pick<Mac, "id" | "asama" | "ev_gol" | "dep_gol">[], goller: { mac_id: number }[]) {
  const golu = new Set(goller.map((g) => g.mac_id));
  return maclar.filter((m) => m.asama !== "grup" && ((m.ev_gol !== null && m.dep_gol !== null) || golu.has(m.id))).length;
}

// Eleme agacinin ilk turu: maclarda bulunan en erken eleme asamasi
export function ilkTur(maclar: Pick<Mac, "asama">[]): Asama | null {
  return ELEME.find((a) => maclar.some((m) => m.asama === a)) ?? null;
}

// Animasyonun oynatacagi sira. Esas olan ilk turun BUGUNKU maclaridir (kuradan sonra panelden takim degistiyse
// ekran mevcut takimla oynar, iki takimi da belli olmayan mac atlanir). Kayittaki sira korunur, kayitta olmayan
// maclar sona eklenir. Boylece animasyon bittiginde eslesmeler eleme agaciyla birebir aynidir.
export function elemeKuraUzlastir(kayit: ElemeKuraAdim[] | null, maclar: Pick<Mac, "asama" | "sira" | "ev_id" | "dep_id">[]) {
  const asama = ilkTur(maclar);
  const ilk = asama ? maclar.filter((m) => m.asama === asama && m.ev_id !== null && m.dep_id !== null) : [];
  const bySira = new Map(ilk.map((m) => [m.sira, m]));
  const goruldu = new Set<number>();
  const adimlar: ElemeKuraAdim[] = [];
  for (const a of kayit ?? []) {
    const m = bySira.get(a.mac);
    if (!m || goruldu.has(m.sira)) continue;
    goruldu.add(m.sira);
    adimlar.push({ mac: m.sira, birinci: m.ev_id!, ikinci: m.dep_id! });
  }
  const kayitli = adimlar.length > 0;
  for (const m of [...ilk].sort((a, b) => a.sira - b.sira)) {
    if (!goruldu.has(m.sira)) adimlar.push({ mac: m.sira, birinci: m.ev_id!, ikinci: m.dep_id! });
  }
  return { asama, adimlar, kayitli, macSayisi: asama ? ELEME_BOY[asama] : 0 };
}
