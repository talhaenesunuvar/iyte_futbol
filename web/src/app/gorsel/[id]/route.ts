import { GORSEL_VERI, gorselVeri } from "@/lib/gorsel";

// Panelden yuklenen gorsel (forma galerisi, is birligi logosu). Adres ?v=<ozet> tasidigi icin uzun onbellek guvenli.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Bulunamadı", { status: 404 });
  const veri = await gorselVeri(id);
  const m = veri && GORSEL_VERI.exec(veri);
  if (!m) return new Response("Bulunamadı", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
