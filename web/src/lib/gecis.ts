import "server-only";
import type postgres from "postgres";
import { AD, HAKEMLER, NUMARALAR, ORNEK_KURALLAR, RENKLER, SOYAD, prng } from "./tohum/turnuva";
import { kaybeden, kazanan, type Mac } from "./turnuva-hesap";
import { agaciOnar } from "./eleme";

// Tek seferlik veri gecisleri. Sema (sema.ts) her acilista IF NOT EXISTS ile calisir; burasi ise mevcut
// veriyi yeni ozelliklere tasir. Her gecis ayar tablosundaki anahtarla bir kez calisir (paralel acilista yalnizca biri).
export async function gecisler(sql: postgres.Sql) {
  await gecisV2(sql);
  await gecisV3(sql);
  await gecisV4(sql);
  await gecisV5(sql);
  await gecisV6(sql);
  await gecisV7(sql);
  await gecisV8(sql);
  await gecisV9(sql);
  await gecisV10(sql);
}

// V10 (2026-12-09, Derin 4 Aralik: "koy sahasi konumu" 38.333046, 26.640770). Konum ayari hic girilmemisse yazilir;
// panelden girilmis bir konum varsa dokunulmaz. Koy Sahasi sayfasinda harita + "Google Haritalar'da ac" dugmesi cikar.
async function gecisV10(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v10', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const satir = await sql<{ anahtar: string; deger: string }[]>`select anahtar, deger from ayar where anahtar in ('koy_harita', 'koy_konum')`;
  if (satir.some((s) => s.deger.trim() !== "")) return;
  await sql`insert into ayar (anahtar, deger) values ('koy_harita', '38.333046, 26.640770') on conflict (anahtar) do update set deger = excluded.deger`;
  await sql`insert into ayar (anahtar, deger) values ('koy_konum', '38.333046,26.640770') on conflict (anahtar) do update set deger = excluded.deger`;
}

// V9 (2026-12-03, Derin: "basvuru formu olusturalim, iyte cup icin siteden basvursunlar, postu videoyu ayarladim").
// Henuz gercek (ornek olmayan) turnuva yoksa basvurusu acik IYTE Cup 2027 kaydi acilir. Vitrine CIKMAZ (aktif degil):
// sitede ornek turnuva gorunmeye devam eder, basvurular /turnuva/basvuru'dan bu kayda duser. Panelden duzenlenir/silinir.
async function gecisV9(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v9', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const [gercek] = await sql`select 1 from turnuva where not ornek limit 1`;
  if (gercek) return;
  // Vitrin degismesin: hic aktif turnuva yoksa vitrin "en yeni" olana duserdi (bos 2027 kaydi). Ornek turnuva aktif yapilir.
  const [aktif] = await sql`select 1 from turnuva where aktif limit 1`;
  if (!aktif) await sql`update turnuva set aktif = true where id = (select id from turnuva where ornek order by olusturma desc, id desc limit 1)`;
  await sql`insert into turnuva (ad, sezon, durum, aciklama, kurallar, kontenjan, basvuru_acik, aktif, ornek)
    values ('İYTE Cup', '2027', 'basvuru', 'Kampüsün en büyük futbol turnuvası. 32 takım, 8 grup, tek maç eleme. Takımını kur, kupayı kaldır.',
      ${ORNEK_KURALLAR}, 32, true, false, false)`;
}

// V8 (2026-12-03, Derin: "turnuva sekmesinde macin oyuncusu"): ornek turnuvanin oynanmis maclarina ornek macin oyuncusu.
// Kazanan takimda en cok gol atan kadro oyuncusu (berabere/golsuzse o takimin kadrosundan sabit secim). Gercek turnuvalara dokunmaz.
async function gecisV8(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v8', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const maclar = await sql<(Omit<Mac, "zaman">)[]>`
    select m.id, m.asama, m.grup, m.sira, m.ev_id, m.dep_id, m.saha, m.ev_gol, m.dep_gol, m.ev_pen, m.dep_pen, m.canli, m.hakem, m.mvp_id, m.mvp_ad
    from mac m join turnuva t on t.id = m.turnuva_id
    where t.ornek and m.mvp_id is null and m.mvp_ad = '' and m.ev_gol is not null and m.dep_gol is not null and m.ev_id is not null and m.dep_id is not null
    order by m.id`;
  for (const m of maclar) {
    const tk = kazanan({ ...m, zaman: null }) ?? (m.id % 2 ? m.ev_id! : m.dep_id!);
    const [golcu] = await sql<{ id: number }[]>`select oyuncu_id as id from gol where mac_id = ${m.id} and takim_id = ${tk} and oyuncu_id is not null
      group by oyuncu_id order by count(*) desc, oyuncu_id limit 1`;
    let id: number | null = golcu?.id ?? null;
    if (id === null) {
      const l = await sql<{ id: number }[]>`select id from oyuncu where takim_id = ${tk} order by id`;
      id = l.length ? l[m.id % l.length].id : null;
    }
    if (id !== null) await sql`update mac set mvp_id = ${id} where id = ${m.id}`;
  }
}

// V7 (2026-11-27, Derin): bedenler XS-4XL. Panelden hic degistirilmemis eski varsayilan listeyi yenisiyle degistirir.
async function gecisV7(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v7', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  await sql`update ayar set deger = 'XS,S,M,L,XL,XXL,3XL,4XL' where anahtar = 'forma_bedenler' and deger = 'S,M,L,XL,XXL'`;
  // Eski siparislerde isim/numara ucretsizdi: yazisi olanlar yazi=true sayilir, tutar null kalir (eski fiyatla verildi)
  await sql`update forma_siparis set yazi = true where arka_isim <> '' or numara is not null`;
}

// V6 (2026-11-27): eleme agaci onarimi. Eski ilerlet yalniz bir tur ileri yaziyordu; sonradan duzeltilen
// sonuclar finale ulasmamis olabilir (canlida: yari finalde 0-3 kaybeden degil, ceyrekte elenen takim finaldeydi).
// Her turnuvada karari olan eleme maclari tur tur yeniden ilerletilir. Skorlara dokunmaz, yalniz takim yerlerini duzeltir.
async function gecisV6(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v6', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const l = await sql<{ id: number }[]>`select id from turnuva order by id`;
  for (const t of l) await agaciOnar(sql, t.id);
}

// V5 (2026-11-24): ornek turnuvanin oyuncularina ornek mevki, bolum ve sinif (artik herkese acik).
// 1 numara kaleci; digerleri numaraya gore defans/orta saha/forvet. Gercek turnuvalara dokunmaz.
const ORNEK_BOLUM = ["Bilgisayar Müh.", "Makine Müh.", "Elektrik-Elektronik Müh.", "İnşaat Müh.", "Kimya Müh.", "Fizik", "Mimarlık", "Moleküler Biyoloji", "Matematik", "Gıda Müh."];
const ORNEK_SINIF = ["Hazırlık", "1. sınıf", "2. sınıf", "3. sınıf", "4. sınıf", "Yüksek lisans"];
function ornekMevki(no: number | null, r: () => number) {
  if (no === 1) return "Kaleci";
  if (no !== null && [2, 3, 4, 5, 6].includes(no)) return "Defans";
  if (no !== null && [7, 8, 10, 14].includes(no)) return "Orta saha";
  if (no !== null && [9, 11, 17].includes(no)) return "Forvet";
  return ["Defans", "Orta saha", "Forvet"][Math.floor(r() * 3)];
}
async function gecisV5(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v5', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const r = prng(5150);
  const oyuncular = await sql<{ id: number; numara: number | null }[]>`
    select o.id, o.numara from oyuncu o join takim k on k.id = o.takim_id join turnuva t on t.id = k.turnuva_id
    where t.ornek and o.mevki = '' order by o.id`;
  for (const o of oyuncular) {
    const bolum = ORNEK_BOLUM[Math.floor(r() * ORNEK_BOLUM.length)];
    const sinif = ORNEK_SINIF[Math.floor(r() * ORNEK_SINIF.length)];
    await sql`update oyuncu set mevki = ${ornekMevki(o.numara, r)}, bolum = case when bolum = '' then ${bolum} else bolum end,
      sinif = case when sinif = '' then ${sinif} else sinif end where id = ${o.id}`;
  }
}

// V4 (2026-11-23): ornek turnuvanin oyuncularina ornek yas, oynanmis maclarina birkac sari/kirmizi kart.
// Bolum ve ogrenci no ornek veride bos kalir (yalniz yonetim girer). Gercek turnuvalara dokunmaz.
async function gecisV4(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v4', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const r = prng(9090);
  const oyuncular = await sql<{ id: number }[]>`
    select o.id from oyuncu o join takim k on k.id = o.takim_id join turnuva t on t.id = k.turnuva_id where t.ornek and o.yas is null order by o.id`;
  for (const o of oyuncular) await sql`update oyuncu set yas = ${18 + Math.floor(r() * 8)} where id = ${o.id}`;
  const maclar = await sql<{ id: number; ev_id: number; dep_id: number }[]>`
    select m.id, m.ev_id, m.dep_id from mac m join turnuva t on t.id = m.turnuva_id
    where t.ornek and m.ev_gol is not null and m.ev_id is not null and m.dep_id is not null
      and not exists (select 1 from kart x where x.mac_id = m.id) order by m.id`;
  for (const m of maclar) {
    const adet = Math.floor(r() * 3);
    for (let i = 0; i < adet; i++) {
      const tk = r() < 0.5 ? m.ev_id : m.dep_id;
      const l = await sql<{ id: number; ad: string }[]>`select id, ad from oyuncu where takim_id = ${tk} order by id`;
      const o = l[Math.floor(r() * l.length)];
      if (!o) continue;
      const renk = r() < 0.12 ? "kirmizi" : "sari";
      await sql`insert into kart (mac_id, takim_id, oyuncu, oyuncu_id, renk, dakika) values (${m.id}, ${tk}, ${o.ad}, ${o.id}, ${renk}, ${5 + Math.floor(r() * 75)})`;
    }
  }
}

// V3 (2026-11-22): ornek turnuvanin hakemsiz maclarina ornek hakem adi. Gercek turnuvalara dokunmaz.
async function gecisV3(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v3', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const maclar = await sql<{ id: number }[]>`select m.id from mac m join turnuva t on t.id = m.turnuva_id where t.ornek and m.hakem = '' order by m.id`;
  for (const [i, m] of maclar.entries()) await sql`update mac set hakem = ${HAKEMLER[(i * 7 + 3) % HAKEMLER.length]} where id = ${m.id}`;
}

// V2 (2026-11-22): canli DB'deki ORNEK turnuvaya (ornek = true) renk, kadro, asist ve 3.luk maci ekler.
// Gercek turnuvalara ve kullanicinin girdigi kayitlara dokunmaz. Yeni kurulumda tohum zaten yeni bicimde
// oldugu icin tohumla() bu anahtari onceden yazar ve gecis atlanir.
async function gecisV2(sql: postgres.Sql) {
  const ilk = await sql`insert into ayar (anahtar, deger) values ('gecis_v2', now()::text) on conflict do nothing returning anahtar`;
  if (!ilk.length) return;
  const turnuvalar = await sql<{ id: number }[]>`select id from turnuva where ornek`;
  for (const { id } of turnuvalar) await ornekTurnuvayiGuncelle(sql, id);
}

async function ornekTurnuvayiGuncelle(sql: postgres.Sql, tid: number) {
  const r = prng(4242 + tid);
  const sec = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const takimlar = await sql<{ id: number; renk: string | null }[]>`select id, renk from takim where turnuva_id = ${tid} order by id`;

  // 1) Renk (bos olanlara)
  for (const [i, k] of takimlar.entries()) {
    if (!k.renk) await sql`update takim set renk = ${RENKLER[i % RENKLER.length]} where id = ${k.id}`;
  }

  // 2) Kadro: kadrosu olmayan takima, gol atan oyunculari + tamamlayici adlarla 7 kisi
  const kadro = new Map<number, { id: number; ad: string }[]>();
  for (const k of takimlar) {
    let l = await sql<{ id: number; ad: string }[]>`select id, ad from oyuncu where takim_id = ${k.id} order by numara nulls last, id`;
    if (!l.length) {
      const adlar = (await sql<{ oyuncu: string }[]>`
        select g.oyuncu from gol g where g.takim_id = ${k.id} group by g.oyuncu order by count(*) desc, g.oyuncu`).map((x) => x.oyuncu).slice(0, 7);
      while (adlar.length < 7) { const a = `${sec(AD)} ${sec(SOYAD)}`; if (!adlar.includes(a)) adlar.push(a); }
      const satir = adlar.map((ad, i) => ({ takim_id: k.id, ad, numara: NUMARALAR[i] }));
      l = await sql<{ id: number; ad: string }[]>`insert into oyuncu ${sql(satir, "takim_id", "ad", "numara")} returning id, ad`;
    }
    kadro.set(k.id, l);
  }

  // 3) Gollerde oyuncu baglantisi + ~%60 asist (asisti olmayan gollere)
  const goller = await sql<{ id: number; takim_id: number; oyuncu: string; oyuncu_id: number | null; asist: string }[]>`
    select g.id, g.takim_id, g.oyuncu, g.oyuncu_id, g.asist from gol g join mac m on m.id = g.mac_id where m.turnuva_id = ${tid} order by g.id`;
  for (const g of goller) {
    const l = kadro.get(g.takim_id) ?? [];
    const o = l.find((x) => x.ad === g.oyuncu);
    const oid = g.oyuncu_id ?? o?.id ?? null;
    let asist = g.asist, asistId: number | null = null;
    if (!asist && r() < 0.6) {
      const aday = l.filter((x) => x.ad !== g.oyuncu);
      const a = aday[Math.floor(r() * aday.length)];
      if (a) { asist = a.ad; asistId = a.id; }
    }
    await sql`update gol set oyuncu_id = ${oid}, asist = ${asist}, asist_id = coalesce(asist_id, ${asistId}) where id = ${g.id}`;
  }

  // 4) 3.luk maci: yoksa ve iki yari final de sonuclanmissa, kaybedenlerle oynanmis bir mac
  const [var_] = await sql`select 1 from mac where turnuva_id = ${tid} and asama = 'ucuncu'`;
  if (var_) return;
  const yari = await sql<(Omit<Mac, "zaman">)[]>`
    select id, asama, grup, sira, ev_id, dep_id, saha, ev_gol, dep_gol, ev_pen, dep_pen, canli, hakem, mvp_id, mvp_ad from mac where turnuva_id = ${tid} and asama = 'yari' order by sira`;
  if (yari.length !== 2) return;
  const [ev, dep] = yari.map((m) => kaybeden({ ...m, zaman: null }));
  const [fin] = await sql<{ zaman: Date | null }[]>`select zaman from mac where turnuva_id = ${tid} and asama = 'final'`;
  const zaman = fin?.zaman ? new Date(new Date(fin.zaman).getTime() - 3 * 3_600_000) : null;
  const [u] = await sql<{ id: number }[]>`
    insert into mac (turnuva_id, asama, grup, sira, ev_id, dep_id, zaman, saha, ev_gol, dep_gol)
    values (${tid}, 'ucuncu', null, 1, ${ev}, ${dep}, ${zaman}, 'Kampüs sahası', ${ev === null || dep === null ? null : 2}, ${ev === null || dep === null ? null : 1}) returning id`;
  if (ev === null || dep === null) return;
  const golEkle = async (tk: number, dk: number, asistli: boolean) => {
    const l = kadro.get(tk) ?? [];
    const o = l[Math.floor(r() * Math.min(3, l.length))];
    const a = asistli ? l.find((x) => x.id !== o?.id) : undefined;
    if (!o) return;
    await sql`insert into gol (mac_id, takim_id, oyuncu, oyuncu_id, asist, asist_id, dakika)
      values (${u.id}, ${tk}, ${o.ad}, ${o.id}, ${a?.ad ?? ""}, ${a?.id ?? null}, ${dk})`;
  };
  await golEkle(ev, 23, true);
  await golEkle(dep, 51, false);
  await golEkle(ev, 74, true);
}
