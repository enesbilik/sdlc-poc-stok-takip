// Basit veri katmanı.
//
// Kurul "bu proje için veritabanı gerekli" derse DATABASE_URL doldurulur ve
// Postgres kullanılır. Gerekmiyorsa aynı arayüz bellek içi çalışır. Üretilen kod
// her iki durumda da aynı fonksiyonları çağırır.

const bellek = new Map();

// Bir promise üreten fabrikayı önbelleğe alır (sadece değeri değil, kurulum
// işleminin kendisini) ki eşzamanlı çağrılar aynı kurulumu birden fazla kez
// başlatmasın. Kurulum başarısız olursa önbelleği temizleyip hatayı yeniden
// fırlatır; aksi halde geçici bir hata (örn. bağlantı kopması) süreç ömrü
// boyunca hep aynı reddedilmiş promise'i döndürür ve bir daha toparlanamaz.
function onbellekliKurulum(fabrika) {
  let onbellek = null;
  return function getir() {
    if (!onbellek) {
      onbellek = fabrika().catch((hata) => {
        onbellek = null;
        throw hata;
      });
    }
    return onbellek;
  };
}

const havuzuGetir = onbellekliKurulum(
  () => import("pg").then(({ default: PG }) => new PG.Pool({ connectionString: process.env.DATABASE_URL, max: 3 }))
);
async function havuz() {
  if (!process.env.DATABASE_URL) return null;
  return havuzuGetir();
}

export async function sorgu(metin, parametreler = []) {
  const h = await havuz();
  if (!h) throw new Error("DATABASE_URL tanımlı değil; bellek içi modda sorgu kullanılamaz");
  const r = await h.query(metin, parametreler);
  return r.rows;
}

export const bellekDepo = {
  listele: (koleksiyon) => [...(bellek.get(koleksiyon) || [])],
  ekle: (koleksiyon, kayit) => {
    const liste = bellek.get(koleksiyon) || [];
    const yeni = { id: liste.length + 1, ...kayit };
    liste.push(yeni);
    bellek.set(koleksiyon, liste);
    return yeni;
  },
  guncelle: (koleksiyon, id, degisiklik) => {
    const liste = bellek.get(koleksiyon) || [];
    const i = liste.findIndex((k) => String(k.id) === String(id));
    if (i === -1) return null;
    liste[i] = { ...liste[i], ...degisiklik };
    return liste[i];
  },
  temizle: () => bellek.clear(),
};

export const veritabaniVar = () => !!process.env.DATABASE_URL;

const URUN_KOLEKSIYONU = "urunler";

// Tablo tek seferlik oluşturulur; aynı önbellekli-kurulum deseni `havuz()`
// için de kullanılıyor: hata olursa önbellek sıfırlanır ki DB tekrar sağlıklı
// olduğunda /api/urunler ve /api/uyarilar hep 500 dönmeye devam etmesin.
const tabloKurulumunuGetir = onbellekliKurulum(async () => {
  const h = await havuz();
  return h.query(`
    create table if not exists urunler (
      id serial primary key,
      ad text not null,
      adet integer not null,
      kritik_esik integer not null,
      olusturuldu timestamptz not null default now()
    )
  `);
});
async function urunlerTablosunuGarantiEt() {
  await tabloKurulumunuGetir();
}

// Ürünler için hem Postgres hem bellek içi çalışan ortak depo. DATABASE_URL
// tanımlıysa Postgres'e, değilse bellekDepo'ya (aynı süreç içi paylaşılan Map'e)
// düşer. api/urunler.js ve api/uyarilar.js aynı arayüzü kullanarak aynı veriyi görür.
export const urunDepo = {
  async listele() {
    const h = await havuz();
    if (!h) return bellekDepo.listele(URUN_KOLEKSIYONU);
    await urunlerTablosunuGarantiEt();
    const r = await h.query(
      "select id, ad, adet, kritik_esik, olusturuldu from urunler order by id asc"
    );
    return r.rows;
  },

  async ekle({ ad, adet, kritik_esik }) {
    const h = await havuz();
    if (!h) {
      return bellekDepo.ekle(URUN_KOLEKSIYONU, {
        ad,
        adet,
        kritik_esik,
        olusturuldu: new Date().toISOString(),
      });
    }
    await urunlerTablosunuGarantiEt();
    const r = await h.query(
      `insert into urunler (ad, adet, kritik_esik)
       values ($1, $2, $3)
       returning id, ad, adet, kritik_esik, olusturuldu`,
      [ad, adet, kritik_esik]
    );
    return r.rows[0];
  },

  async guncelle(id, { adet }) {
    const h = await havuz();
    if (!h) return bellekDepo.guncelle(URUN_KOLEKSIYONU, id, { adet });
    await urunlerTablosunuGarantiEt();
    const r = await h.query(
      `update urunler set adet = $1 where id = $2
       returning id, ad, adet, kritik_esik, olusturuldu`,
      [adet, id]
    );
    return r.rows[0] || null;
  },

  async dusukStoktakiler() {
    const h = await havuz();
    if (!h) return bellekDepo.listele(URUN_KOLEKSIYONU).filter((u) => u.adet < u.kritik_esik);
    await urunlerTablosunuGarantiEt();
    // Sıkça poll edilmesi muhtemel bir uç; tüm tabloyu çekip JS tarafında
    // filtrelemek yerine filtreyi veritabanına bırakarak tabloyla birlikte
    // büyüyen gereksiz full-scan/veri transferinden kaçınıyoruz.
    const r = await h.query(
      "select id, ad, adet, kritik_esik, olusturuldu from urunler where adet < kritik_esik order by id asc"
    );
    return r.rows;
  },
};
