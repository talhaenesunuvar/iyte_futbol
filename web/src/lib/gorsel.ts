import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import { ETIKET } from "./ayar";
import type { VitrinGorsel } from "./forma-ortak";

// Panelden yuklenen gorseller (forma lansman fotograflari, JOGO is birligi logosu). Veri data URL olarak tabloda;
// sayfaya gomulmez, /gorsel/[id]?v=<ozet> adresinden gercek gorsel olarak verilir (ozet degisince adres degisir).
export type GorselTur = "forma_galeri" | "jogo";
export const GORSEL_AZAMI: Record<GorselTur, number> = { forma_galeri: 12, jogo: 1 };
// Server action govdesi 1 MB sinirli; istemci gorseli kucultup gonderir
export const GORSEL_AZAMI_BOY = 900_000;
export const GORSEL_VERI = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

export async function gorselListe(tur: GorselTur): Promise<VitrinGorsel[]> {
  "use cache";
  cacheTag(ETIKET.forma);
  cacheLife("minutes");
  const sql = await db();
  return sql<VitrinGorsel[]>`select id, left(md5(veri), 10) as v, aciklama from gorsel where tur = ${tur} order by sira, id`;
}

export async function gorselVeri(id: number): Promise<string | null> {
  "use cache";
  cacheTag(ETIKET.forma);
  cacheLife("hours");
  const sql = await db();
  const [r] = await sql<{ veri: string }[]>`select veri from gorsel where id = ${id}`;
  return r?.veri ?? null;
}
