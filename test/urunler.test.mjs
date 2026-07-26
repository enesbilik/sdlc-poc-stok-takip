import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import urunler from "../api/urunler.js";
import { bellekDepo } from "../lib/depo.mjs";

function sahteCevap() {
  const c = { kod: null, govde: null };
  c.status = (k) => ((c.kod = k), c);
  c.json = (v) => ((c.govde = v), c);
  return c;
}

beforeEach(() => bellekDepo.temizle());

test("ürün eklenince 201 döner ve listede görünür", async () => {
  const ekleRes = sahteCevap();
  await urunler({ method: "POST", body: { ad: "Kalem", adet: 10, kritik_esik: 3 } }, ekleRes);
  assert.equal(ekleRes.kod, 201);
  assert.equal(ekleRes.govde.ad, "Kalem");

  const listeRes = sahteCevap();
  await urunler({ method: "GET" }, listeRes);
  assert.equal(listeRes.kod, 200);
  assert.equal(listeRes.govde.length, 1);
  assert.equal(listeRes.govde[0].ad, "Kalem");
});

test("eksik alanla ürün eklenirse 400 döner", async () => {
  const res = sahteCevap();
  await urunler({ method: "POST", body: { ad: "Kalem" } }, res);
  assert.equal(res.kod, 400);
});

test("adet veya kritik_esik sayı değilse 400 döner", async () => {
  const res = sahteCevap();
  await urunler({ method: "POST", body: { ad: "Kalem", adet: "on", kritik_esik: 3 } }, res);
  assert.equal(res.kod, 400);
});

test("stok güncelleme adedi değiştirir", async () => {
  const ekleRes = sahteCevap();
  await urunler({ method: "POST", body: { ad: "Silgi", adet: 5, kritik_esik: 2 } }, ekleRes);
  const id = ekleRes.govde.id;

  const guncelleRes = sahteCevap();
  await urunler({ method: "PATCH", body: { id, adet: 1 } }, guncelleRes);
  assert.equal(guncelleRes.kod, 200);
  assert.equal(guncelleRes.govde.adet, 1);
});

test("olmayan ürün güncellenirse 404 döner", async () => {
  const res = sahteCevap();
  await urunler({ method: "PATCH", body: { id: 999, adet: 1 } }, res);
  assert.equal(res.kod, 404);
});

test("desteklenmeyen metotta 405 döner", async () => {
  const res = sahteCevap();
  await urunler({ method: "DELETE" }, res);
  assert.equal(res.kod, 405);
});
