// Kritik eşiğin altına düşen ürünleri döndüren uç.
import { urunDepo } from "../lib/depo.mjs";
import { guvenli } from "../lib/hata.mjs";

export default guvenli(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ hata: "desteklenmeyen metot" });
  const kritikler = await urunDepo.dusukStoktakiler();
  res.status(200).json(kritikler);
});
