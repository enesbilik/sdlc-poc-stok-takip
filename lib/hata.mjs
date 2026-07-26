// Yaşayan sistem döngüsünün girdisi.
//
// Uygulama canlıda bir hata yakalayınca orkestratöre haber veriyor. Orkestratör
// bunu okuyup RCA ajanına veriyor, gerekirse düzeltme PR'ı açılıyor.

export async function hataBildir(hata, baglam = {}) {
  const url = process.env.ORKESTRATOR_HATA_URL;
  console.error("[hata]", hata?.message || hata, baglam);
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mesaj: String(hata?.message || hata),
        yigin: hata?.stack || null,
        baglam,
        zaman: new Date().toISOString(),
      }),
    });
  } catch {
    // Bildirim başarısız olursa uygulamayı düşürmüyoruz.
  }
}

// Handler'ları sarmalamak için: hata olursa hem bildir hem 500 dön.
export function guvenli(handler) {
  return async (req, res) => {
    try {
      return await handler(req, res);
    } catch (e) {
      await hataBildir(e, { yol: req.url, metot: req.method });
      return res.status(500).json({ hata: "beklenmeyen hata" });
    }
  };
}
