"use server";

import { robotSoruUret, type RobotSoru } from "./robot";
import { sinirAsildi } from "./sinir";

// "Robot degilim" kutusu isaretlenince istemci bu soruyu alir (bkz. components/RobotKontrol.tsx, lib/robot.ts)
export async function robotSoru(): Promise<RobotSoru | { hata: string }> {
  if (await sinirAsildi("robot", 60, 10)) return { hata: "Çok fazla deneme yapıldı. Biraz sonra tekrar dene." };
  return robotSoruUret();
}
