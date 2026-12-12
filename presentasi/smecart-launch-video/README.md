# SmeCart launch video

Video launching SmeCart (9:16, 1080×1920, 30 fps, ±34 detik) dibuat dengan [Remotion](https://www.remotion.dev).
Alur adegan ada di [STORYBOARD.md](STORYBOARD.md); warna, font dan logo mengikuti `DESIGN.md` di root repo.

## Setup

```bash
npm i
```

Musik latar tidak ikut di-commit (lisensi Pixabay melarang redistribusi file apa adanya).
Download **"Advertising Promo Upbeat (Oh No)" oleh BombinSound** dari
https://pixabay.com/music/future-bass-advertising-promo-upbeat-oh-no-642743/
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
| Bagian lagu yang dipakai | `defaultProps.musicStart` (detik). Sekarang 60.27 supaya drop di 64.2 detik jatuh tepat saat logo muncul (detik 3,9 video) |
| Teks dan animasi per adegan | `src/scenes/*.tsx` |
| Tempo semua animasi | `SLOW` di `src/theme.ts` (1.35 = 35% lebih pelan dari angka di file adegan) |
| Durasi dan transisi adegan | `src/SmeCartLaunch.tsx` (jadwal SFX ikut frame global di file yang sama) |
| Layar HP (Mobile Buyer Home) | `src/ui/MobileHome.tsx` |
