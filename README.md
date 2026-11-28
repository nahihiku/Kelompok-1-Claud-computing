# RuangKita (Studi Kasus K10) — Tugas Besar 1 Komputasi Awan

Aplikasi pemesanan ruang meeting di coworking space (**RuangKita**) yang dibangun dengan Laravel dan dikemas dalam pipeline CI/CD otomatis menggunakan Jenkins, GitHub Webhook (Ngrok), Docker multi-stage build, dan Docker Compose.

## Identitas Kelompok 1

- **Studi Kasus**: K10 — RuangKita (Booking Ruang Meeting Coworking Space)
- **Repository GitHub**: https://github.com/nahihiku/Kelompok-1-Claud-computing

| No | Nama | NIM | Peran Utama |
|----|------|-----|-------------|
| 1 | MUH NAUFAL RABBANI MARUN | 102062400038 | Tech Lead / Fullstack (Backend & Frontend) |
| 2 | ALLFRIDHO PRIMA ANJAYNATA SARAGI | 102062400045 | DevOps Engineer |
| 3 | ANDIKA CANDRA KURNIAWAN | 102062400129 | Container Engineer |
| 4 | NADHIF (Lengkapi Nama Lengkap) | (Lengkapi NIM) | QA Engineer & Tech Writer |

Detail pembagian tugas, daftar branch/PR, dan jadwal Minggu 1–4 tersedia di [docs/PEMBAGIAN_TUGAS.md](docs/PEMBAGIAN_TUGAS.md).

## Tech Stack

- **Backend**: Laravel 12 (PHP 8.2, kompatibel dengan Azure App Service untuk Tugas Besar 2)
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + struktur shadcn (`resources/js/components/ui`, `motion`, `lucide-react`) dibundle dengan Vite 7
- **Database**: MySQL 8.0 (production/Docker) dan SQLite in-memory (automated test PHPUnit)
- **Containerization**: Docker multi-stage build (`php:8.2-apache`, `composer:2`, `node:22-alpine`) + Docker Compose (`compose.yaml`)
- **CI/CD**: Jenkins Pipeline (`Jenkinsfile`), GitHub Webhook via Ngrok, Docker Hub Registry

## Fitur Wajib & Aturan Bisnis (K10)

### Fitur Wajib
1. **CRUD Ruang**: pengelolaan data ruang meeting (kode, nama, kapasitas, fasilitas, harga per jam, status aktif).
2. **Cek Ketersediaan per Tanggal**: memeriksa slot jam tersedia dan terpakai pada tanggal tertentu.
3. **Booking & Pembatalan**: pemesanan ruang dengan validasi server-side dan pembatalan dengan perhitungan denda otomatis.
4. **Kalender Pemakaian Ruang**: tampilan jadwal pemakaian seluruh ruang per hari/minggu.
5. **Health Endpoint**: `GET /health` mengembalikan HTTP 200 beserta status koneksi database dan versi image aktif.

### Aturan Bisnis yang Divalidasi di Server & Diuji Otomatis
1. Dua booking pada ruang yang sama tidak boleh tumpang tindih (termasuk irisan sebagian).
2. Jumlah peserta tidak boleh melebihi kapasitas ruang.
3. Durasi booking 1–8 jam pada jam operasional 08.00–21.00.
4. Pembatalan kurang dari 2 jam sebelum waktu mulai dikenai denda 50%.

### Tantangan DevOps Khusus (K10 — Auto-Rollback)
- Sebelum stage `Deploy`, pipeline mencatat tag image yang sedang berjalan pada container `ruangkita-app`.
- Jika stage `Smoke Test` (`GET /health`) gagal (HTTP selain 200), blok `post { failure { ... } }` otomatis menarik dan menjalankan ulang tag image sebelumnya, lalu memverifikasi `/health` kembali 200 OK.

## Arsitektur Pipeline & Container

```text
GitHub (PR -> merge main)
   |
   | Webhook (via Ngrok /github-webhook/)
   v
Jenkins Pipeline (6 Stages)
   1. Checkout    -> Ambil source code dari branch main
   2. Test        -> docker build --target test (jalankan php artisan test di dalam container)
   3. Build Image -> docker build --target production (tag :<BUILD_NUMBER> dan :latest)
   4. Push Image  -> Push ke Docker Hub menggunakan Jenkins Credentials
   5. Deploy      -> Catat PREVIOUS_TAG, pull image baru, jalankan docker compose up -d
   6. Smoke Test  -> Curl GET http://localhost:8000/health (harus HTTP 200)
   |
   +-- Jika Smoke Test gagal -> post { failure } otomatis rollback ke PREVIOUS_TAG
```

### Isolasi Jaringan Container (`compose.yaml`)
- `app` (`ruangkita-app`): terhubung ke network `frontend` (port publik `8000:80`) dan `backend` (`internal: true`).
- `db` (`ruangkita-db`, MySQL 8.0): hanya terhubung ke network `backend` (`internal: true`), tidak membuka port publik, memakai volume persisten `ruangkita_db_data`, dilengkapi `healthcheck`.

## Menjalankan Secara Lokal

### Opsi 1: Lokal dengan PHP & SQLite (Pengembangan Cepat)
```bash
composer install
npm install
cp .env.example .env
# Ubah DB_CONNECTION=sqlite pada .env lokal Anda (jangan commit .env)
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan test
npm run build
php artisan serve
# Atau untuk hot-reload UI saat ngoding: npm run dev (di terminal terpisah)
```

### Opsi 2: Uji Container Lokal (Minggu ke-1 sebelum Docker Hub aktif)
```bash
cp .env.example .env
# Isi APP_KEY, DB_PASSWORD, dan MYSQL_ROOT_PASSWORD di .env lokal
docker compose -f compose.yaml -f compose.dev.yaml up -d --build
docker compose ps
curl http://localhost:8000/health
```

### Opsi 3: Uji Stage Test di Dalam Docker
```bash
docker build --target test -t ruangkita:test .
```

## Catatan Keamanan Repository
- File `.env` sudah terdaftar di `.gitignore` dan `.dockerignore`. **Jangan pernah melakukan commit file `.env`, token GitHub, token Docker Hub, atau password ke repository.**
- Seluruh kredensial Jenkins disimpan melalui **Jenkins Credentials** (`dockerhub-credentials` dan Secret file `ruangkita-env`).
