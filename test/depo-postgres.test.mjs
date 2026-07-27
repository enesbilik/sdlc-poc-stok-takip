// lib/depo.mjs'in Postgres'e özgü kodunu (havuz(), urunlerTablosunuGarantiEt
// ve bunların hata kurtarma davranışı) test eder. Gerçek bir Postgres
// bağlantısı kurmak yerine "pg" paketinin Pool sınıfını sahte bir
// implementasyonla değiştiriyoruz.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const ORIJINAL_DATABASE_URL = process.env.DATABASE_URL;
const orijinalPool = pg.Pool;

// lib/depo.mjs modül seviyesinde havuz ve tablo kurulumu için önbellekli
// promise'ler tutuyor; testler arasında bu önbelleklerin sızmaması için her
// testte modülün taze bir kopyasını (önbelleği atlayan bir sorgu dizesiyle) yüklüyoruz.
let sayac = 0;
function tazeDepoYukle() {
  sayac += 1;
  return import(`../lib/depo.mjs?test-${sayac}`);
}

// `insaHatasi` sayacı > 0 iken constructor Pool kurulumunun geçici olarak
// başarısız olduğu senaryoyu simüle etmek için hata fırlatır (bkz. "havuz
// oluşturma geçici olarak başarısız olursa" testi).
class SahtePool {
  constructor() {
    if (SahtePool.insaHatasi > 0) {
      SahtePool.insaHatasi -= 1;
      throw new Error("pool oluşturulamadı");
    }
    this.sorgular = [];
    SahtePool.olusturulanlar.push(this);
  }
  async query(metin, parametreler = []) {
    this.sorgular.push({ metin, parametreler });
    const sonraki = SahtePool.kuyruk.shift();
    if (sonraki === undefined) return { rows: [] };
    if (sonraki instanceof Error) throw sonraki;
    return { rows: sonraki };
  }
}
SahtePool.kuyruk = [];
SahtePool.olusturulanlar = [];
SahtePool.insaHatasi = 0;

beforeEach(() => {
  process.env.DATABASE_URL = "postgres://sahte-test";
  SahtePool.kuyruk = [];
  SahtePool.olusturulanlar = [];
  SahtePool.insaHatasi = 0;
  pg.Pool = SahtePool;
});

afterEach(() => {
  if (ORIJINAL_DATABASE_URL === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = ORIJINAL_DATABASE_URL;
  pg.Pool = orijinalPool;
});

test("DATABASE_URL tanımlıyken veritabaniVar true döner", async () => {
  const { veritabaniVar } = await tazeDepoYukle();
  assert.equal(veritabaniVar(), true);
});

test("CREATE TABLE geçici olarak başarısız olursa önbellek sıfırlanır ve sonraki çağrı toparlanır", async () => {
  const { urunDepo } = await tazeDepoYukle();

  SahtePool.kuyruk.push(new Error("geçici bağlantı hatası"));
  await assert.rejects(() => urunDepo.listele(), /geçici bağlantı hatası/);

  // Önbellek sıfırlanmamış olsaydı, aşağıdaki çağrı da aynı reddedilmiş
  // promise'i bekleyip hep aynı hatayı fırlatırdı.
  SahtePool.kuyruk.push([]); // create table (ikinci deneme) başarılı
  SahtePool.kuyruk.push([]); // select sorgusu
  const liste = await urunDepo.listele();
  assert.deepEqual(liste, []);
});

test("havuz oluşturma geçici olarak başarısız olursa önbellek sıfırlanır ve sonraki çağrı toparlanır", async () => {
  SahtePool.insaHatasi = 1;
  const { sorgu } = await tazeDepoYukle();

  await assert.rejects(() => sorgu("select 1"), /pool oluşturulamadı/);

  SahtePool.kuyruk.push([{ ok: 1 }]);
  const satirlar = await sorgu("select 1");
  assert.deepEqual(satirlar, [{ ok: 1 }]);
});

test("urunDepo.ekle CREATE TABLE'ı garanti edip insert sorgusu çalıştırır", async () => {
  const { urunDepo } = await tazeDepoYukle();
  SahtePool.kuyruk.push([]); // create table
  SahtePool.kuyruk.push([{ id: 1, ad: "Kalem", adet: 10, kritik_esik: 3, olusturuldu: "2026-01-01" }]); // insert

  const yeni = await urunDepo.ekle({ ad: "Kalem", adet: 10, kritik_esik: 3 });
  assert.equal(yeni.id, 1);

  const havuz = SahtePool.olusturulanlar[0];
  assert.match(havuz.sorgular[0].metin, /create table if not exists urunler/);
  assert.match(havuz.sorgular[1].metin, /insert into urunler/);
});

test("dusukStoktakiler filtreyi JS yerine SQL'e bırakır", async () => {
  const { urunDepo } = await tazeDepoYukle();
  SahtePool.kuyruk.push([]); // create table
  SahtePool.kuyruk.push([{ id: 2, ad: "Silgi", adet: 1, kritik_esik: 3, olusturuldu: "2026-01-01" }]); // select

  const kritikler = await urunDepo.dusukStoktakiler();
  assert.deepEqual(kritikler, [
    { id: 2, ad: "Silgi", adet: 1, kritik_esik: 3, olusturuldu: "2026-01-01" },
  ]);

  const havuz = SahtePool.olusturulanlar[0];
  const secimSorgusu = havuz.sorgular[1].metin;
  assert.match(secimSorgusu, /where adet < kritik_esik/);
});
