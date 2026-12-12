# SmeCart launch video

Video launching SmeCart (9:16, 1080×1920, 30 fps, ±40 detik) dibuat dengan [Remotion](https://www.remotion.dev).
Alur adegan ada di [STORYBOARD.md](STORYBOARD.md); warna, font dan logo mengikuti `DESIGN.md` di root repo.
Adegan 3–5 memakai rekaman layar app SmeCart asli (lihat *Merekam ulang layar app*).

## Setup

```bash
npm i
```

Musik latar tidak ikut di-commit (lisensi Pixabay melarang redistribusi file apa adanya).
Download **"City Stroll (Chill Boom Bap)" oleh 9JackJack8** dari
https://pixabay.com/music/old-school-hip-hop-city-stroll-chill-boom-bap-642466/
dan simpan sebagai `public/music.mp3`.
Tanpa file itu, ubah `music` di `src/Root.tsx` menjadi `""` untuk render tanpa musik.

## Preview dan render

```bash
npm run dev                                                      # Remotion Studio
npx remotion render SmeCartLaunch out/smecart-launch.mp4 --crf=16 # video final
```

Render butuh internet: sound effect diambil dari `https://remotion.media/`.

## Yang bisa diubah

| Apa | Di mana |
|---|---|
| Nama sekolah di outro | `defaultProps.school` di `src/Root.tsx` |
| Bagian lagu yang dipakai | `defaultProps.musicStart` (detik). Sekarang 0.44: jeda sepi lagu (3,5–4,4 dtk) jatuh di akhir hook, dan beat masuk lagi di 4,37 dtk tepat saat logo muncul (detik 3,9 video) |
| Teks dan animasi per adegan | `src/scenes/*.tsx` |
| Tempo semua animasi | `SLOW` di `src/theme.ts` (1.35 = 35% lebih pelan dari angka di file adegan) |
| Durasi dan transisi adegan | `src/SmeCartLaunch.tsx` (jadwal SFX ikut frame global di file yang sama) |
| Rekaman app di adegan 3–5 | `public/app/` + `src/app-clips.ts` (hasil `demo/record.mjs`) |
| Kecepatan / potongan rekaman checkout | `RATE`, `TRIM_END` di `src/scenes/Checkout.tsx` |

## Merekam ulang layar app

Adegan 3–5 berasal dari app Laravel di repo ini, dijalankan dengan database demo terpisah
(`smecart_demo`) supaya database pengembangan tidak tersentuh. Langkahnya, dari root repo:

1. Buat database `smecart_demo` di MySQL/MariaDB lokal, lalu ekspor environment demo
   (env asli menang atas `.env`):

   ```bash
   export APP_URL=http://127.0.0.1:8010 DB_DATABASE=smecart_demo
   export TELEGRAM_BOT_TOKEN= TELEGRAM_CHAT_ID= BROADCAST_CONNECTION=log MAIL_MAILER=log QUEUE_CONNECTION=sync
   # R2 diarahkan ke bucket tiruan lokal yang selalu kosong, jadi gambar memakai disk "public" lokal.
   export R2_ENDPOINT=http://127.0.0.1:9009 R2_USE_PATH_STYLE_ENDPOINT=true R2_BUCKET=demo R2_ACCESS_KEY_ID=demo R2_SECRET_ACCESS_KEY=demo
   ```

   Bucket tiruan: server HTTP kecil di `127.0.0.1:9009` yang menjawab 404 untuk objek dan
   daftar kosong untuk listing (lihat `demo/fake-r2.py`).
2. Render foto produk demo ke disk lokal (dari folder project video):

   ```bash
   npx remotion still ProductPhoto ../../storage/app/public/products/demo-video-es-kopi-susu.png \
     --props='{"icon":"coffee","tint":"#FDE68A","color":"#92400E"}'
   ```

   Ulangi untuk `es-teh-manis`, `risol-mayo`, `mie-ayam`, `pulpen-gel-hitam`, `buku-tulis`, `kaos-rpl`
   (daftar ikon dan warna ada di `demo/photos.txt`).
3. `bun run build`, `php artisan storage:link`, lalu `presentasi/smecart-launch-video/demo/reset-demo.sh`
   (migrate:fresh + akun tes + katalog demo + 2 item di keranjang).
4. Jalankan app dari folder `public`:
   `php -S 127.0.0.1:8010 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`
5. Rekam: `DEMO_EMAIL=buyer@educart.test DEMO_PASSWORD=password node presentasi/smecart-launch-video/demo/record.mjs <folder>`.
   Hasilnya `order.mp4`, `checkout.mp4`, frame `tracking-*`, dan `*.taps.json`; salin ke `public/app/`
   dan perbarui jumlah frame serta tap di `src/app-clips.ts`.
