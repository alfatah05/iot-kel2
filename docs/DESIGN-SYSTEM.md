# Design System

Gaya: iOS modern. Membulat, pill, kaca buram (glass blur), hitam putih dengan warna status pastel.
Dibuat mobile-first (lebar acuan 390 px), nyaman juga di layar lebar dengan konten dibatasi 430 px di tengah.

Berkas terkait:

- `web/src/styles/tokens.css`: semua nilai desain (warna, radius, spasi, tipografi).
- `web/src/styles/base.css`: reset, body, kontainer aplikasi.
- `web/src/styles/components.css`: gaya komponen bersama.
- `docs/reference/dashboard-iot.html`: prototipe yang memakai gaya ini (Dashboard dan Usage).

**Aturan emas: tidak ada nilai warna, radius, atau ukuran font di komponen. Semuanya dari token.**

---

## 1. Prinsip

1. **Hitam putih dulu.** Warna primer hanya hitam dan putih. Elemen aktif/terpilih = putih solid dengan teks hitam.
2. **Warna hanya untuk status.** Hijau pastel = aktif/baik/hemat. Merah pastel = offline/masalah/boros.
   Kuning pastel = peringatan atau saran. Perangkat yang sengaja dimatikan memakai abu netral, bukan merah,
   supaya merah hanya muncul saat ada masalah.
3. **Kaca untuk permukaan.** Semua kartu memakai latar putih transparan 7% + blur. Tidak ada kartu solid.
4. **Bulat di mana-mana.** Kartu besar 32 px, kartu biasa 28 px, tombol/chip/pill/nav 999 px (pill penuh).
5. **Ikon di dalam lingkaran.** Ikon perangkat selalu dalam lingkaran 44 px. Aktif = lingkaran putih, ikon hitam.
6. **Navigasi hanya ikon.** Bottom nav tanpa label; wajib `aria-label` di tiap tombol.
7. **Hanya mode gelap.** Tidak ada mode terang di versi 1.

---

## 2. Token

### Warna

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--color-bg` | `#050505` | Latar halaman |
| `--color-fg` | `#ffffff` | Teks utama, elemen aktif |
| `--color-fg-muted` | `rgba(255,255,255,.62)` | Label, keterangan, satuan |
| `--color-fg-soft` | `rgba(255,255,255,.78)` | Nilai sekunder (mis. watt di kartu perangkat) |
| `--color-fg-inverse` | `#000000` | Teks/ikon di atas putih solid |
| `--glass-bg` | `rgba(255,255,255,.07)` | Latar semua kartu kaca |
| `--glass-border` | `rgba(255,255,255,.10)` | Garis tepi kartu |
| `--status-ok` / `-bg` | `#A6EBC0` / 14% | Aktif, hemat, live |
| `--status-error` / `-bg` | `#FFAFAF` / 14% | Offline, boros, error |
| `--status-warn` / `-bg` | `#FFD38A` / 16% | Saran, peringatan |
| `--status-idle-fg` / `-bg` | 72% putih / 9% putih | Perangkat mati |

Semua teks memenuhi kontras minimal 4,5:1 terhadap `#050505` (teks muted 62% putih sekitar 7,6:1).

### Bentuk dan spasi

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--radius-pill` | 999px | Tombol, chip, pill, nav, switch, bar |
| `--radius-xl` | 32px | Kartu hero |
| `--radius-lg` | 28px | Kartu biasa (mini, perangkat, usage) |
| `--space-1..8` | 4, 8, 12, 16, 20, 24, 32, 40 px | Skala spasi |
| `--app-gutter` | 20px | Margin kiri-kanan halaman |
| `--app-max-width` | 430px | Lebar maksimum konten |
| `--tap-min` | 44px | Ukuran minimum area sentuh |

Ritme tata letak: jarak antar blok halaman **16 px**, jarak antar kartu dalam grid/list **12 px**,
padding kartu **14–22 px** (makin besar kartu makin besar padding).

### Tipografi

Font: **Inter** (400, 500, 600, 700). Angka besar memakai `letter-spacing: -.03em`.

| Token | Ukuran | Dipakai untuk |
|---|---|---|
| `--text-hero` | 56px / 700 | Angka utama kWh |
| `--text-2xl` | 30px / 700 | Angka kartu ringkas |
| `--text-xl` | 21px / 650 | Nilai statistik (W, V, A) |
| `--text-lg` | 19px / 700 | Judul seksi, nama rumah |
| `--text-md` | 15px / 600 | Nama perangkat |
| `--text-base` | 14px | Teks isi, chip |
| `--text-sm` | 12–13px | Keterangan, pill |
| `--text-xs` | 11px | Label sumbu grafik |

### Efek

| Token | Nilai |
|---|---|
| `--glass-blur` | `blur(24px) saturate(150%)` |
| `--glass-highlight` | `inset 0 1px 0 rgba(255,255,255,.08)` (kilau tipis di tepi atas) |
| Nav pill | latar `rgba(28,28,28,.55)`, blur 30 px, border 14%, bayangan `0 14px 40px rgba(0,0,0,.55)` |
| Transisi | 200 ms untuk warna latar, posisi switch |

Karena latar hampir hitam pekat, efek blur nyaris tak terlihat. Karena itu `base.css` menaruh dua **glow**
abu-abu lembut (radial gradient putih transparan) di belakang konten. Jangan dihapus.

---

## 3. Katalog komponen

Nama kelas sama dengan prototipe di `docs/reference/dashboard-iot.html`. Nama komponen Vue di kolom kanan.

| Komponen | Kelas | Komponen Vue | Aturan |
|---|---|---|---|
| Kartu kaca | `.glass` | `GlassCard` | Dasar semua kartu. Tambahkan radius sesuai ukuran |
| Header halaman | `.header` | `PageHeader` | Kiri: lingkaran putih berisi ikon + teks dua baris. Kanan: tombol ikon kaca 44 px |
| Kartu hero | `.hero` | `UsageHero` | Radius 32, padding 22. Isi: label + pill, angka besar + delta, keterangan, grafik, statistik 3 kolom |
| Kartu ringkas | `.mini` | `GlassCard` | Dipakai berpasangan (grid 2 kolom). Label, angka 30 px, visual kecil, keterangan |
| Pill status | `.pill.green/.red/.gray` | `StatusPill` | Titik 6 px + teks. Selalu ada teks, tidak hanya warna |
| Delta | `.delta` (`.up` = merah) | `DeltaBadge` | Turun = hijau (hemat), naik = merah (boros) |
| Chip filter | `.chip(.active)` | `Chip` | Pill, tinggi 40 px, aktif = putih solid. Boleh di-scroll horizontal |
| Segmented | `.seg` | `SegmentedControl` | Pill kaca berisi tombol, terpilih = putih solid |
| Switch | `.switch .track` | `Switch` | `role="switch"` + `aria-checked`. Area sentuh 50×44, visual 46×28 |
| Lingkaran ikon | `.dev-ic` | `IconCircle` | 44 px. Aktif putih, offline merah pastel, lainnya putih 10% |
| Kartu perangkat (grid) | `.dev` | `DeviceCard` | Tinggi minimal 156. Atas: ikon + switch. Tengah: nama + ruangan. Bawah: pill + nilai |
| Kartu baris (list) | `.ucard` | `UsageRow` | Satu kolom. Atas: ikon, nama, nilai. Bawah: progress bar + persen |
| Progress | `.progress` | `ProgressBar` | Tinggi 6–8 px, pill, isi putih |
| Grafik batang | `.bars` + `.axis` | `BarSpark` | Batang pill. Sekarang = putih, lalu = 30% putih, masa depan = 10% putih |
| Pill insight | `.insight` | `InsightPill` | Pill penuh, ikon kuning pastel di lingkaran, teks dua baris, chevron |
| Bottom nav | `.nav` | `BottomNav` | Pill melayang, 4 tombol ikon 56×48, aktif = putih solid. `aria-label` wajib |
| Fade bawah | `.fade` | `FadeBottom` | Gradien tetap di dasar layar: konten memudar sekitar 0,2 di tepi bawah menuju penuh di atas nav |
| Judul seksi | `.sec` | `SectionTitle` | Judul 19 px kiri, keterangan kecil kanan |
| Keadaan kosong | `.empty` | `EmptyState` | Teks muted di tengah, padding 28 px |

### Aturan pemakaian

- **Aksi utama** = tombol putih solid (pill) dengan teks hitam. **Aksi sekunder** = tombol kaca (`.glass`) dengan teks putih.
  Jangan membuat tombol berwarna.
- **Aksi berbahaya** (hapus perangkat, cabut token): tombol kaca dengan teks `--status-error`, selalu dengan
  konfirmasi (bottom sheet).
- **Ikon**: gaya outline, `stroke-width: 1.9`, `stroke-linecap/linejoin: round`, ukuran 20–22 px di dalam
  lingkaran 40–44 px. Ikon dekoratif `aria-hidden="true"`.
- **Angka**: pakai koma desimal (8,4), satuan dalam ukuran lebih kecil dan warna muted. Rupiah: `Rp 12.136`.
- **Loading**: tampilkan kartu dengan blok kaca berdenyut (skeleton), bukan spinner.
- **Aksesibilitas**: area sentuh minimal 44 px, tombol berupa `<button>`, fokus terlihat (outline putih 2 px),
  status tidak hanya dengan warna.

---

## 4. Pola halaman

Setiap halaman mengikuti urutan yang sama:

```
┌──────────────────────────┐
│ Header (ikon + judul)    │  .header
│                          │
│ [Kontrol periode/filter] │  opsional: .seg / .chips
│                          │
│ Kartu hero               │  ringkasan utama halaman
│                          │
│ Kartu ringkas (2 kolom)  │  opsional
│                          │
│ Judul seksi              │
│ Daftar kartu             │  grid 2 kolom (perangkat) atau list 1 kolom (baris)
│                          │
│          · · ·           │  padding bawah 132 px agar tidak tertutup nav
└──────────────────────────┘
        ( nav pill )          melayang, 22 px dari bawah
```

- Gap vertikal antar blok: 16 px.
- Konten scroll di halaman (bukan di dalam kontainer), nav dan fade menempel di viewport.
- Pindah tab selalu scroll ke atas.

### Wireframe Activity

```
Header: ikon denyut | "Aktivitas" / "Riwayat kejadian"
[ Semua · Perintah · Status · Peringatan ]        ← chip filter
── Hari ini ──────────────────────────────        ← judul seksi
┌───────────────────────────────────────────┐
│ (ikon)  Lampu Teras dimatikan       19:42 │     kartu baris (.ucard-style)
│         oleh Kamu                         │     ikon di lingkaran, jam di kanan
└───────────────────────────────────────────┘
┌───────────────────────────────────────────┐
│ (merah) Kamera Teras offline        18:05 │     lingkaran merah pastel = masalah
│         [Offline]                         │     pill status di bawah
└───────────────────────────────────────────┘
── Kemarin ───────────────────────────────
...
```

- Kelompok per hari dengan judul seksi. Kartu baris satu kolom, tidak ada grid.
- Warna lingkaran ikon: putih = perintah/aktif, merah pastel = offline/error, kuning pastel = peringatan,
  putih 10% = netral.
- Muat lebih banyak dengan tombol kaca "Muat lagi" di akhir list (paginasi cursor).

### Wireframe Setting

```
Header: ikon slider | "Pengaturan" / "Rumah Utama"
┌───────────────────────────────────────────┐
│ Tarif listrik            Rp 1.444,7 / kWh │     satu kartu kaca per grup
│ ───────────────────────────────────────── │     baris dipisah garis 1 px
│ Target bulanan               300 kWh      │
└───────────────────────────────────────────┘
── Perangkat ─────────────────────────────
┌───────────────────────────────────────────┐
│ (ikon) Lampu Teras · Teras            ›   │
│ (ikon) Smart Plug TV · Ruang tamu     ›   │
│ [ + Tambah perangkat ]                    │     tombol kaca
└───────────────────────────────────────────┘
── Node (ESP32) ──────────────────────────
│ node-teras      [Online]   fw 1.0.0   ›   │
── Akun ──────────────────────────────────
│ email@contoh.com                          │
│ [ Keluar ]                                │     teks merah pastel
```

- Pengaturan dikelompokkan dalam kartu kaca. Tiap baris tinggi minimal 52 px, label kiri, nilai kanan.
- Mengedit nilai membuka **bottom sheet** kaca (radius atas 28 px, handle pill di tengah atas).
- Token node baru hanya ditampilkan **sekali** di bottom sheet dengan tombol salin.

---

## 5. Menambah komponen baru

1. Cek katalog di atas. Kalau sudah ada, pakai ulang.
2. Gaya baru hanya dengan token. Kalau butuh nilai baru, tambahkan token dulu di `tokens.css`.
3. Pastikan: area sentuh 44 px, `aria-label` untuk ikon tanpa teks, status tidak hanya warna, jalan di lebar 360 px.
4. Tambahkan baris di katalog ini.
