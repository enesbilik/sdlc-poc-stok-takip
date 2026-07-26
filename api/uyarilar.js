// Kritik eşiğin altına düşen ürünleri döndüren uç.
import { bellekDepo } from "../lib/depo.mjs";
import { guvenli } from "../lib/hata.mjs";

export default guvenli(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ hata: "desteklenmeyen metot" });
  const kritikler = bellekDepo.listele("urunler").filter((u) => u.adet < u.kritik_esik);
  res.status(200).json(kritikler);
});
