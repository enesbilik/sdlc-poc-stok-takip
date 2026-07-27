// lib/depo.mjs'teki urunDepo nesnesinin bellek içi moddaki (DATABASE_URL
// tanımsızken) davranışını doğrudan test eder. Postgres'e özgü kod
// (havuz(), urunlerTablosunuGarantiEt ve hata kurtarma davranışı) "pg"
// paketi sahte bir Pool ile değiştirilerek test/depo-postgres.test.mjs
// içinde ayrıca test edilir.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { urunDepo, bellekDepo, sorgu, veritabaniVar } from "../lib/depo.mjs";

beforeEach(() => bellekDepo.temizle());

test("DATABASE_URL tanımsızken veritabaniVar false döner", () => {
  assert.equal(veritabaniVar(), false);
});

test("boş depoda listele boş dizi döner", async () => {
  const liste = await urunDepo.listele();
  assert.deepEqual(liste, []);
});

test("boş depoda dusukStoktakiler boş dizi döner", async () => {
  const kritikler = await urunDepo.dusukStoktakiler();
  assert.deepEqual(kritikler, []);
});

test("ekle ile eklenen ürün id ve olusturuldu alanı alır, listelenir", async () => {
  const yeni = await urunDepo.ekle({ ad: "Kalem", adet: 10, kritik_esik: 3 });
  assert.equal(yeni.ad, "Kalem");
  assert.equal(yeni.adet, 10);
  assert.equal(yeni.kritik_esik, 3);
  assert.ok(yeni.id);
  assert.ok(typeof yeni.olusturuldu === "string" && yeni.olusturuldu.length > 0);

  const liste = await urunDepo.listele();
  assert.equal(liste.length, 1);
  assert.deepEqual(liste[0], yeni);
});

test("birden fazla ürün eklenince id'ler artan sırada atanır", async () => {
  const birinci = await urunDepo.ekle({ ad: "Kalem", adet: 10, kritik_esik: 3 });
  const ikinci = await urunDepo.ekle({ ad: "Silgi", adet: 5, kritik_esik: 2 });
  assert.notEqual(String(birinci.id), String(ikinci.id));
  assert.ok(ikinci.id > birinci.id);

  const liste = await urunDepo.listele();
  assert.equal(liste.length, 2);
});

test("guncelle var olan ürünün adedini değiştirir", async () => {
  const yeni = await urunDepo.ekle({ ad: "Silgi", adet: 5, kritik_esik: 2 });
  const guncellenen = await urunDepo.guncelle(yeni.id, { adet: 1 });
  assert.equal(guncellenen.adet, 1);
  assert.equal(guncellenen.ad, "Silgi");

  const liste = await urunDepo.listele();
  assert.equal(liste[0].adet, 1);
});

test("guncelle olmayan bir id için null döner", async () => {
  const sonuc = await urunDepo.guncelle(999, { adet: 1 });
  assert.equal(sonuc, null);
});

test("guncelle boş depoda dahi null döner (bulunamayan kayıt)", async () => {
  const sonuc = await urunDepo.guncelle("herhangi-bir-id", { adet: 0 });
  assert.equal(sonuc, null);
});

test("dusukStoktakiler adet kritik eşiğin altındaki ürünleri döner", async () => {
  await urunDepo.ekle({ ad: "Defter", adet: 5, kritik_esik: 3 });
  const kalem = await urunDepo.ekle({ ad: "Kalem", adet: 10, kritik_esik: 3 });
  await urunDepo.guncelle(kalem.id, { adet: 1 });

  const kritikler = await urunDepo.dusukStoktakiler();
  assert.equal(kritikler.length, 1);
  assert.equal(kritikler[0].ad, "Kalem");
});

test("dusukStoktakiler adet kritik eşiğe eşit olan ürünü dahil ETMEZ", async () => {
  await urunDepo.ekle({ ad: "Defter", adet: 3, kritik_esik: 3 });

  const kritikler = await urunDepo.dusukStoktakiler();
  assert.deepEqual(kritikler, []);
});

test("dusukStoktakiler adet sıfır olan ürünü (kritik_esik pozitifken) dahil eder", async () => {
  await urunDepo.ekle({ ad: "Silgi", adet: 0, kritik_esik: 2 });

  const kritikler = await urunDepo.dusukStoktakiler();
  assert.equal(kritikler.length, 1);
  assert.equal(kritikler[0].ad, "Silgi");
});

test("ekle -> listele -> guncelle -> dusukStoktakiler tam akışı doğru çalışır", async () => {
  const eklenen = await urunDepo.ekle({ ad: "Defter", adet: 10, kritik_esik: 4 });

  let liste = await urunDepo.listele();
  assert.equal(liste.length, 1);
  assert.equal(liste[0].id, eklenen.id);

  let kritikler = await urunDepo.dusukStoktakiler();
  assert.deepEqual(kritikler, []);

  const guncellenen = await urunDepo.guncelle(eklenen.id, { adet: 2 });
  assert.equal(guncellenen.adet, 2);

  liste = await urunDepo.listele();
  assert.equal(liste[0].adet, 2);

  kritikler = await urunDepo.dusukStoktakiler();
  assert.equal(kritikler.length, 1);
  assert.equal(kritikler[0].id, eklenen.id);
});

test("DATABASE_URL tanımsızken sorgu() hata fırlatır", async () => {
  await assert.rejects(() => sorgu("select 1"), /DATABASE_URL tanımlı değil/);
});
