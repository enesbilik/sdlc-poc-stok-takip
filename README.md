# POC

Bu depo bir SDLC orkestratörü tarafından üretildi. İskelet bir şablondan geliyor;
iş mantığı, testler ve arayüz orkestratörün ajanları tarafından yazıldı.

## Yerelde çalıştırma

```
npm install
npm start          # http://localhost:3000
npm test
```

Docker ile:

```
docker compose up --build
```

## Yapı

```
api/         her dosya bir uç nokta (yerelde server.mjs, canlıda Vercel serverless)
lib/depo.mjs veri katmanı (DATABASE_URL varsa Postgres, yoksa bellek içi)
lib/hata.mjs hataları orkestratöre bildirir (yaşayan sistem döngüsü)
public/      tek sayfalık arayüz
test/        node --test ile koşan testler
```

## CI

Her push'ta testler, lint ve bağımlılık taraması koşar; ayrıca CodeQL güvenlik
taraması yapılır. Bulgular orkestratöre döner ve triyaj ajanı değerlendirir.
