import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db";

// Robot dogrulamasi (Derin, 2026-12-02: "robot olup olmadigini da dogrulama mutis olur").
// Dis servis ve anahtar gerektirmez: form "Robot degilim" kutusu isaretlenince sunucudan imzali bir soru alir,
// tarayici kucuk bir hesap (is kaniti) yapar, cevap formla birlikte gelir. Her jeton tek kullanimliktir ve 15 dk gecerlidir.
// Basit form botlarini (JS calistirmayan, alanlari doldurup gonderen) durdurur ve toplu gonderimi pahalilastirir;
// kararli bir saldirgani tek basina durdurmaz, o yuzden IP hiz siniri ve bal kupu alaniyla birlikte calisir (sinir.ts).

export const ROBOT_ZORLUK = 13; // ozetin basindaki sifir bit sayisi (ortalama ~8 bin deneme, telefonda < 1 sn)
const SURE_MS = 15 * 60_000;

function sir() {
  // Uretimde yalniz OTURUM_SIRRI (yetki.ts ile ayni kural): panel sifresiyle imzalanmis jeton herkese dagitilsaydi
  // sifre cevrimdisi kirilabilirdi (guvenlik denetimi 2026-12-09). Yerelde YONETIM_SIFRESI'ne dusmesi sorun degil.
  const s = process.env.OTURUM_SIRRI || (process.env.NODE_ENV === "production" ? "" : process.env.YONETIM_SIFRESI);
  if (!s) throw new Error("OTURUM_SIRRI tanimli olmali.");
  return `robot:${s}`;
}
const imza = (veri: string) => createHmac("sha256", sir()).update(veri).digest("hex");
const esit = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export type RobotSoru = { jeton: string; tuz: string; zorluk: number };

export function robotSoruUret(): RobotSoru {
  const tuz = randomBytes(12).toString("hex");
  const govde = `${Date.now() + SURE_MS}.${tuz}`;
  return { jeton: `${govde}.${imza(govde)}`, tuz, zorluk: ROBOT_ZORLUK };
}

function sifirBit(b: Buffer) {
  let n = 0;
  for (const x of b) {
    if (x === 0) { n += 8; continue; }
    return n + Math.clz32(x) - 24;
  }
  return n;
}

export const ROBOT_HATA = "Robot doğrulaması tamamlanmadı. “Robot değilim” kutusunu işaretleyip tekrar dene.";

// Formdaki jeton + cevap gecerli mi? Gecerliyse jetonu tuketir (ikinci kez kullanilamaz).
// Alan dogrulamalarindan SONRA, kayittan hemen once cagrilir: yazim hatasinda kullanici kutuyu yeniden isaretlemek zorunda kalmaz.
export async function robotGecti(f: FormData): Promise<boolean> {
  const jeton = String(f.get("robot_jeton") ?? "");
  const cevap = String(f.get("robot_cevap") ?? "");
  const p = jeton.split(".");
  if (p.length !== 3 || !/^\d{1,12}$/.test(cevap)) return false;
  const [bitis, tuz, im] = p;
  if (!/^\d{13}$/.test(bitis) || !/^[0-9a-f]{24}$/.test(tuz)) return false;
  if (!esit(im, imza(`${bitis}.${tuz}`))) return false;
  if (Number(bitis) < Date.now()) return false;
  if (sifirBit(createHash("sha256").update(`${tuz}:${cevap}`).digest()) < ROBOT_ZORLUK) return false;
  const sql = await db();
  if (Math.random() < 0.05) await sql`delete from robot_jeton where zaman < now() - interval '1 day'`;
  const ilk = await sql`insert into robot_jeton (tuz) values (${tuz}) on conflict do nothing returning tuz`;
  return ilk.length === 1;
}

// Jeton tuketildikten sonra donen hatalarda istemci kutuyu sifirlasin diye rastgele anahtar
export const robotYenile = () => randomBytes(4).toString("hex");
