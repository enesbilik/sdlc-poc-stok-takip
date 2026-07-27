import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import urunler from "../api/urunler.js";
import uyarilar from "../api/uyarilar.js";
import { bellekDepo } from "../lib/depo.mjs";

function sahteCevap() {
  const c = { kod: null, govde: null };
  c.status = (k) => ((c.kod = k), c);
  c.json = (v) => ((c.govde = v), c);
  return c;
}

beforeEach(() => bellekDepo.temizle());

test("stok kritik eşiğin altına düşerse uyarılarda çıkar", async () => {
  await urunler({ method: "POST", body: { ad: "Defter", adet: 5, kritik_esik: 3 } }, sahteCevap());
  const eklemeRes = sahteCevap();
  await urunler({ method: "POST", body: { ad: "Kalem", adet: 10, kritik_esik: 3 } }, eklemeRes);
  const kalemId = eklemeRes.govde.id;

  await urunler({ method: "PATCH", body: { id: kalemId, adet: 1 } }, sahteCevap());

  const res = sahteCevap();
  await uyarilar({ method: "GET" }, res);
  assert.equal(res.kod, 200);
  assert.equal(res.govde.length, 1);
  assert.equal(res.govde[0].ad, "Kalem");
});

test("kritik eşiğin üstündeyken uyarıda çıkmaz", async () => {
  await urunler({ method: "POST", body: { ad: "Defter", adet: 10, kritik_esik: 3 } }, sahteCevap());
  const res = sahteCevap();
  await uyarilar({ method: "GET" }, res);
  assert.equal(res.kod, 200);
  assert.equal(res.govde.length, 0);
});

test("desteklenmeyen metotta 405 döner", async () => {
  const res = sahteCevap();
  await uyarilar({ method: "POST" }, res);
  assert.equal(res.kod, 405);
});
