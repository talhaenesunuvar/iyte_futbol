import { tarihYaz, type PuanCeza } from "@/lib/turnuva-hesap";

// Puan cezasi isareti (Derin, 2026-12-09: "puan cezasi yiyen takimin yaninda bir isaret ciksin, tiklayinca yeme sebebiyle
// beraber ekranda anlik gozuksun"). Yerel HTML popover: JS gerektirmez, sunucu bileseni olarak calisir; klavye (Enter, Esc)
// ve dokunmayla acilip kapanir, ust katmanda acildigi icin tablonun yatay kaydirmasina kirpilmaz. Disariya dokununca kapanir.
export default function CezaRozet({ id, takim, cezalar }: { id: string; takim: string; cezalar: PuanCeza[] }) {
  if (!cezalar.length) return null;
  const toplam = cezalar.reduce((s, c) => s + c.puan, 0);
  const pid = `ceza-${id}`;
  return (
    <>
      <button type="button" className="ceza-d" popoverTarget={pid} aria-label={`${takim}: ${toplam} puan cezası, sebebini gör`} title="Puan cezası">
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden><path fill="currentColor" d="M12 2 1 21h22L12 2Zm1 15h-2v2h2v-2Zm0-8h-2v6h2V9Z" /></svg>
        −{toplam}
      </button>
      <div id={pid} popover="auto" className="ceza-p" role="dialog" aria-label={`${takim} puan cezası`}>
        <p className="ceza-tk">{takim}</p>
        {cezalar.length === 1 ? (
          <p className="ceza-sat"><b>Puan cezası: −{cezalar[0].puan}</b> · Sebep: {cezalar[0].sebep}<small>{tarihYaz(cezalar[0].olusturma)}</small></p>
        ) : (
          <>
            <p className="ceza-sat"><b>Puan cezası: −{toplam}</b> <span className="ceza-n">({cezalar.length} ceza)</span></p>
            <ul className="ceza-l">
              {cezalar.map((c) => (
                <li key={c.id}><b>−{c.puan}</b> · Sebep: {c.sebep}<small>{tarihYaz(c.olusturma)}</small></li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className="ceza-kapat" popoverTarget={pid} popoverTargetAction="hide">Kapat</button>
      </div>
    </>
  );
}
