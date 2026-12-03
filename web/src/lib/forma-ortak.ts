// Forma renkleri (Derin, 2026-11-28: "beyaz ve kırmızı renkler var ya, onları seçebilsinler ama görerek seçebilsinler").
// Istemci (onizleme) ve sunucu (dogrulama, panel, Excel) ayni listeyi kullanir.
export type FormaRenk = "kirmizi" | "beyaz";

export const FORMA_RENKLER: Record<FormaRenk, { ad: string; govde: string; yazi: string; serit: string; yaka: string; cizgi: string }> = {
  kirmizi: { ad: "Kırmızı", govde: "#8B151A", yazi: "#FFFFFF", serit: "#B2B5B9", yaka: "#FFFFFF", cizgi: "#1A1A1A" },
  beyaz: { ad: "Beyaz", govde: "#FFFFFF", yazi: "#8B151A", serit: "#8B151A", yaka: "#8B151A", cizgi: "#1A1A1A" },
};
export const FORMA_RENK_SIRA: FormaRenk[] = ["kirmizi", "beyaz"];
export const renkMi = (s: string): s is FormaRenk => s === "kirmizi" || s === "beyaz";
// Eski sipariste renk bos: o donemde tek renk (kirmizi) vardi
export const renkAdi = (s: string) => (renkMi(s) ? FORMA_RENKLER[s].ad : FORMA_RENKLER.kirmizi.ad);

// Arka baski: ustte sabit IZTECH, altinda numara, en altta isim (Derin 2026-12-01: "isim formanin altinda olacak"; 28 Kas'taki
// "isimler iztech'in altina" istegini degistirdi). Gercek formada IZTECH'in ustunde kucuk IYTE-1992 de var (fotografta).
export const ARKA_UST = "IZTECH";

export type VitrinGorsel = { id: number; v: string; aciklama: string };
export const gorselYolu = (g: { id: number; v: string }) => `/gorsel/${g.id}?v=${g.v}`;
