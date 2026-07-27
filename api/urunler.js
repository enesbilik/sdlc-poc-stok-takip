// Ürünler ucu: listeleme, ekleme ve stok güncelleme.
import { urunDepo } from "../lib/depo.mjs";
import { guvenli } from "../lib/hata.mjs";

// Postgres tarafında `adet`/`kritik_esik` integer sütun; kesirli bir değer
// (örn. 3.5) veritabanına ulaşırsa "invalid input syntax" hatasıyla 500'e
// düşer. Bu yüzden burada tam sayı zorunlu kılınıyor.
function tamSayiMi(deger) {
  return typeof deger === "number" && Number.isInteger(deger);
}

// Negatif adet/kritik_esik anlamsız olduğundan sıfır veya üzeri sayı kabul
// edilir. Üst sınır, Postgres integer (int4) taşmasını ve büyük/anlamsız
// değerlerle olası kaynak tüketimini önlemek için konuldu.
const SAYI_UST_SINIRI = 1_000_000_000;
function negatifOlmayanSayiMi(deger) {
  return tamSayiMi(deger) && deger >= 0 && deger <= SAYI_UST_SINIRI;
}

// Ad alanı için üst sınır; sınırsız uzunluk anlamsız veri girişine ve
// depo/DB katmanında olası sorunlara yol açabilir.
const AD_MAKS_UZUNLUK = 200;

// PATCH'te id doğrudan sorguya parametre olarak geçiyor; SQL injection riski
// yok (parametrize sorgu) ama tip kontrolü olmadan obje/dizi gibi beklenmeyen
// değerler depo katmanına sızabilir. id'yi pozitif bir tam sayı (veya onun
// string temsili) ile sınırlıyoruz.
function pozitifKimlikMi(deger) {
  if (typeof deger === "number") return Number.isInteger(deger) && deger > 0;
  if (typeof deger === "string") return /^[1-9]\d*$/.test(deger);
  return false;
}

async function listele(req, res) {
  res.status(200).json(await urunDepo.listele());
}

async function ekle(req, res) {
  const govde = req.body || {};
  const { ad, adet, kritik_esik } = govde;

  if (
    typeof ad !== "string" ||
    ad.trim() === "" ||
    ad.trim().length > AD_MAKS_UZUNLUK ||
    !negatifOlmayanSayiMi(adet) ||
    !negatifOlmayanSayiMi(kritik_esik)
  ) {
    return res.status(400).json({
      hata: `ad, adet ve kritik_esik zorunludur; ad en fazla ${AD_MAKS_UZUNLUK} karakter, adet/kritik_esik negatif olmayan tam sayı (en fazla ${SAYI_UST_SINIRI}) olmalıdır`,
    });
  }

  const yeni = await urunDepo.ekle({ ad: ad.trim(), adet, kritik_esik });
  res.status(201).json(yeni);
}

async function guncelle(req, res) {
  const govde = req.body || {};
  const { id, adet } = govde;

  if (!pozitifKimlikMi(id) || !negatifOlmayanSayiMi(adet)) {
    return res.status(400).json({ hata: "id pozitif bir tam sayı olmalı ve adet negatif olmayan bir tam sayı olmalıdır" });
  }

  const guncellenen = await urunDepo.guncelle(id, { adet });
  if (!guncellenen) return res.status(404).json({ hata: "ürün bulunamadı" });
  res.status(200).json(guncellenen);
}

export default guvenli(async (req, res) => {
  if (req.method === "GET") return listele(req, res);
  if (req.method === "POST") return ekle(req, res);
  if (req.method === "PATCH") return guncelle(req, res);
  return res.status(405).json({ hata: "desteklenmeyen metot" });
});
