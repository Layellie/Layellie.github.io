# layellie.dev

Kişisel portfolyo sitesi (GitHub Pages) ve onu yöneten admin paneli (Cloudflare Worker). Genel tanıtım
`README.md`'de, admin kurulumu ve güvenliği `docs/admin-setup.md` ile `docs/admin-architecture.md`'de.

## Yayın

- `main`'e push siteyi otomatik canlıya çıkarır (`.github/workflows/deploy.yml`). `main`'e doğrudan push yapma: dal aç, PR ile ilerle.
- Site yayını testleri beklemez; testler ayrı bir iş akışında koşar (`admin-checks.yml`). Birleştirmeden önce PR'da yeşil olduğunu gör.
- Admin paneli ve Worker bu yayına dahil değildir, ayrıca dağıtılır. `src/content/schemas.js` değişince site, admin ve Worker üçü de etkilenir.
- Admin paneli de `main`'e commit atar: işe başlamadan ve birleştirmeden önce uzaktaki `main`'e bak.

## Komutlar

| İş | Komut |
| --- | --- |
| Site / admin geliştirme | `npm run dev:site` (5173) / `npm run dev:admin` (5174) |
| Testler | `npm test`, tek dosya: `npx vitest run tests/site/<dosya>` |
| Worker | `npm run test:worker`, `npm run typecheck:worker` |
| İçerik JSON'ları | `npm run validate:content` |
| Push öncesi hepsi | `npm run check` |

`npm run deploy` siteyi testsiz ve doğrudan canlıya gönderir, kullanma.

## Mimari

- `src/site/`: ziyaretçinin gördüğü site. `src/admin/`: panel. `worker/`: panelin API'si. `build/`: Vite eklentileri.
- İçerik `src/content/*.json`'dadır, metin koda gömülmez. Alanlar Türkçe ve İngilizce birlikte girilir. Yeni alan: önce `schemas.js`, sonra admin paneli.
- Her dilin kendi adresi vardır: Türkçe `/`, İngilizce `/en/` (`LANG_PATHS`, `src/site/lib/browser.js`). Adres dili belirler; eski `?lang=` linkleri de çalışır. İngilizce sayfanın `<head>`'ini `build/prerender-shell.js` (`renderPage`) `index.html`'den üretir. İngilizce link önizleme resmi `public/og-en.png`, elle hazırlanır.
- Zod sitenin ilk paketine girmemeli (şimdi yalnızca sonradan yüklenen proje mockup'ında var). Site içeriği `publicContent.js`'ten okur.
- `lazy(...)` ile sonradan inen parçayı `LazyBoundary` ile sar (`src/site/components/LazyBoundary.jsx`). Yalın `Suspense` içinde parça inemezse bütün site siyah kalır; yayın sonrası açık kalmış sekmede olur.
- Framer Motion yalnızca admin içindir. Sitede animasyon CSS ile yapılır.
- `build/prerender-shell.js` hero'nun ilk HTML'ini üretir. `Hero.jsx` ya da `Navbar.jsx`'in ilk görünümü değişince orası da değişmeli, yoksa açılışta sıçrama olur.
- Tailwind yalnızca listelenen dosyaları tarar (`vite.config.js`, `vite.admin.config.js`). Yeni dosyanın sınıfları çalışmıyorsa önce o listeye bak.

## 3D laptop

- `src/site/components/HeroLaptop.jsx` sayfayla bağlantısı, `src/site/laptop/` sahnenin kendisidir. three.js yalnızca oradan ve sonradan yüklenir, ana pakete girmemeli.
- Tek WebGL tuvali vardır: hero, terminal bölümü ve laptopun içi arasında taşınır.
- Laptopun içindeyken site bölümleri sayfada iki kopya bulunur. `window` dinleyicisi ya da `document.querySelector` yazarken arkadaki kopyayı hesaba kat (`isBehindDialog`, `src/site/lib/browser.js`).
- Kurulum küçük parçalara bölünmüştür: ağır bir adım eklersen önüne `await pause()`, ekran kartını bekleyen işten sonra `await gpuDone(renderer)` koy.
- WebGL2 yoksa ya da veri tasarrufu açıksa yerine Discord kartı gelir. `prefers-reduced-motion` açıkken laptop dönmez.

## Kod ve doğrulama

- Kod adları İngilizce, yorumlar Türkçe ve kısa; neyi değil nedenini anlatır.
- Prettier ayarı repoda yok, yeni dosyalarda `--print-width 110` kullanıldı. Eski dosyaları topluca biçimlendirme.
- Hata düzeltmesine ve yeni davranışa `tests/` altında test ekle. jsdom'da WebGL yoktur, sahneyi gerçek tarayıcıda dene.
- Hero ya da laptopa dokunduysan `npm run test:visual -- hero-laptop` çalıştır; sabit pozları kayıtlı resimlerle karşılaştırır, yalnızca yereldedir. Görünüş bilerek (ya da panelden metinle) değiştiyse sonuna `--update-snapshots` ekle ve yeni resimlere gözle bak.
- Görünüm değişikliğini masaüstü ve telefon genişliğinde, Türkçe ve İngilizce kontrol et.
- Hız hedefi Lighthouse mobil 90 üstü, masaüstü 100. Dev sunucusunda değil derlenmiş sitede, en az 3 kez ölç ve ortancayı al.
