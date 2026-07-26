// Basit veri katmanı.
//
// Kurul "bu proje için veritabanı gerekli" derse DATABASE_URL doldurulur ve
// Postgres kullanılır. Gerekmiyorsa aynı arayüz bellek içi çalışır. Üretilen kod
// her iki durumda da aynı fonksiyonları çağırır.

const bellek = new Map();
let pg = null;

async function havuz() {
  if (!process.env.DATABASE_URL) return null;
  if (pg) return pg;
  const { default: PG } = await import("pg");
  pg = new PG.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  return pg;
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
