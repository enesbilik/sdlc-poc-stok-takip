// Ürünler ucu: listeleme, ekleme ve stok güncelleme.
import { bellekDepo } from "../lib/depo.mjs";
import { guvenli } from "../lib/hata.mjs";

const KOLEKSIYON = "urunler";

function sayiMi(deger) {
  return typeof deger === "number" && Number.isFinite(deger);
}

// Negatif adet/kritik_esik anlamsız olduğundan sıfır veya üzeri sayı kabul edilir.
function negatifOlmayanSayiMi(deger) {
  return sayiMi(deger) && deger >= 0;
}

async function listele(req, res) {
  res.status(200).json(bellekDepo.listele(KOLEKSIYON));
}

async function ekle(req, res) {
  const govde = req.body || {};
  const { ad, adet, kritik_esik } = govde;

  if (
    typeof ad !== "string" ||
    ad.trim() === "" ||
    !negatifOlmayanSayiMi(adet) ||
    !negatifOlmayanSayiMi(kritik_esik)
  ) {
    return res.status(400).json({ hata: "ad, adet ve kritik_esik zorunludur ve adet/kritik_esik negatif olamaz" });
  }

  const yeni = bellekDepo.ekle(KOLEKSIYON, { ad: ad.trim(), adet, kritik_esik });
  res.status(201).json(yeni);
}

async function guncelle(req, res) {
  const govde = req.body || {};
  const { id, adet } = govde;

  if (id === undefined || id === null || !negatifOlmayanSayiMi(adet)) {
    return res.status(400).json({ hata: "id zorunludur ve adet negatif olmayan bir sayı olmalıdır" });
  }

  const guncellenen = bellekDepo.guncelle(KOLEKSIYON, id, { adet });
  if (!guncellenen) return res.status(404).json({ hata: "ürün bulunamadı" });
  res.status(200).json(guncellenen);
}

export default guvenli(async (req, res) => {
  if (req.method === "GET") return listele(req, res);
  if (req.method === "POST") return ekle(req, res);
  if (req.method === "PATCH") return guncelle(req, res);
  return res.status(405).json({ hata: "desteklenmeyen metot" });
});
