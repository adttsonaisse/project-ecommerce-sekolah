# SmeCart launch video

Video launching SmeCart (9:16, 1080×1920, 30 fps, ±34 detik) dibuat dengan [Remotion](https://www.remotion.dev).
Alur adegan ada di [STORYBOARD.md](STORYBOARD.md); warna, font dan logo mengikuti `DESIGN.md` di root repo.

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
| Layar HP (Mobile Buyer Home) | `src/ui/MobileHome.tsx` |
