// Şablonla gelen tek test. Ajan kendi testlerini bunun yanına ekliyor.
import { test } from "node:test";
import assert from "node:assert/strict";
import saglik from "../api/saglik.js";

function sahteCevap() {
  const c = { kod: null, govde: null };
  c.status = (k) => ((c.kod = k), c);
  c.json = (v) => ((c.govde = v), c);
  return c;
}

test("sağlık ucu ayakta döner", async () => {
  const res = sahteCevap();
  await saglik({ url: "/api/saglik", method: "GET" }, res);
  assert.equal(res.kod, 200);
  assert.equal(res.govde.durum, "ayakta");
});
