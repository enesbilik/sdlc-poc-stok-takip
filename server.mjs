// Yerel çalıştırıcı.
//
// Canlıda (Vercel) api/ altındaki her dosya kendi başına bir serverless fonksiyon.
// Yerelde ise aynı dosyaları bu küçük sunucu servis ediyor. Böylece üretilen kod
// tek bir biçimde yazılıyor ve hem `docker compose up` ile hem canlıda çalışıyor.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };

async function govdeOku(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const parcalar = [];
  for await (const p of req) parcalar.push(p);
  const ham = Buffer.concat(parcalar).toString();
  if (!ham) return undefined;
  try {
    return JSON.parse(ham);
  } catch {
    return ham;
  }
}

// Vercel'in handler sözleşmesini yerelde taklit ediyoruz: res.status().json()
function cevapSar(res) {
  res.status = (kod) => {
    res.statusCode = kod;
    return res;
  };
  res.json = (veri) => {
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify(veri));
  };
  res.send = (veri) => res.end(typeof veri === "string" ? veri : JSON.stringify(veri));
  return res;
}

function statikServisEt(url, res) {
  const dosya = url === "/" ? "index.html" : url.slice(1);
  const tam = path.join(__dirname, "public", dosya);
  if (!tam.startsWith(path.join(__dirname, "public")) || !fs.existsSync(tam)) return false;
  res.setHeader("content-type", MIME[path.extname(tam)] || "application/octet-stream");
  res.end(fs.readFileSync(tam));
  return true;
}

const sunucu = http.createServer(async (req, res) => {
  cevapSar(res);
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname.startsWith("/api/")) {
    const ad = url.pathname.replace("/api/", "").replace(/\/$/, "");
    const dosya = path.join(__dirname, "api", `${ad}.js`);
    if (!fs.existsSync(dosya)) return res.status(404).json({ hata: "bulunamadı" });
    try {
      const mod = await import(`${dosya}?v=${Date.now()}`);
      req.query = Object.fromEntries(url.searchParams);
      req.body = await govdeOku(req);
      return await mod.default(req, res);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ hata: String(e.message || e) });
    }
  }

  if (statikServisEt(url.pathname, res)) return;
  res.status(404).end("bulunamadı");
});

sunucu.listen(PORT, () => console.log(`POC ayakta: http://localhost:${PORT}`));
