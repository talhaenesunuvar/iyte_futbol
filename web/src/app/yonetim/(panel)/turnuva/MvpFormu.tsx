import { mvpKaydetAction } from "./islemler";
import type { Mac, Oyuncu, Takim } from "@/lib/turnuva";

// Macin oyuncusu (Derin, 2026-12-01: "turnuva sekmesinde macin oyuncusu sekmesi eklenebilir, onu ben isaretlerim").
// Iki takimin kadrosundan secilir; kadroda yoksa ad yazilir. Bos birakip kaydetmek isareti kaldirir.
export default function MvpFormu({ m, T, takimlar, oyuncular, don }: { m: Mac; T: number; takimlar: Takim[]; oyuncular: Oyuncu[]; don?: string }) {
  const taraf = [m.ev_id, m.dep_id].filter((x): x is number => x !== null);
  const secili = m.mvp_id !== null ? `o:${m.mvp_id}` : "";
  return (
    // key: kayittan sonra form yeniden kurulsun (React 19 form sifirlamasi select'i ilk degerine donduruyordu; denetim 2026-12-03)
    <form key={`${m.id}-${m.mvp_id ?? ""}-${m.mvp_ad}`} action={mvpKaydetAction} className="y-satir" style={{ alignItems: "end" }}>
      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="turnuva_id" value={T} />
      {don && <input type="hidden" name="don" value={don} />}
      <label>⭐ Maçın oyuncusu
        <select name="mvp" defaultValue={secili}>
          <option value="">— Seçilmedi / aşağıya yazacağım —</option>
          {taraf.map((tid) => (
            <optgroup key={tid} label={takimlar.find((x) => x.id === tid)?.ad ?? "?"}>
              {oyuncular.filter((o) => o.takim_id === tid).map((o) => <option key={o.id} value={`o:${o.id}`}>{o.numara !== null ? `${o.numara} · ` : ""}{o.ad}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label>Adı (kadroda yoksa; listede &quot;Seçilmedi&quot; kalsın)<input name="mvp_ad" maxLength={60} defaultValue={m.mvp_id === null ? m.mvp_ad : ""} placeholder="Ad Soyad" /></label>
      <div><button className="y-btn ikincil" type="submit">{m.mvp_id !== null || m.mvp_ad ? "Güncelle" : "İşaretle"}</button></div>
    </form>
  );
}
