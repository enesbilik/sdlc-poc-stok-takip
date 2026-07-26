// Sağlık ucu. Orkestratör bunu periyodik yokluyor; düşerse olay yaratıyor.
import { veritabaniVar } from "../lib/depo.mjs";
import { guvenli } from "../lib/hata.mjs";

export default guvenli(async (req, res) => {
  res.status(200).json({
    durum: "ayakta",
    veritabani: veritabaniVar() ? "bagli" : "bellek_ici",
    zaman: new Date().toISOString(),
  });
});
