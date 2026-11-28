# Panduan Pembagian Tugas & Alur Kerja — Kelompok 1 (RuangKita / K10)

Dokumen ini membagi tanggung jawab Tugas Besar 1 (Komputasi Awan) secara seimbang untuk **4 anggota Kelompok 1** sesuai tabel pembagian peran pada Panduan Tugas Besar 1 agar:
1. Seluruh komponen rubrik terpenuhi (Aplikasi 20%, Test 10%, Container 15%, Jenkins 25%, Tantangan K10 15%, Kolaborasi Git 5%, Laporan & Demo 10%).
2. Setiap anggota memegang satu peran utama, memiliki branch sendiri, Pull Request (PR) ke `main`, dan riwayat commit bermakna di GitHub.

> Catatan: Penugasan peran di bawah ini dapat ditukar antaranggota sesuai kesepakatan tim sebelum Minggu ke-2 dimulai. Lengkapi nama lengkap dan NIM Nadhif pada dokumen ini dan `README.md`.

---

## 1. Pembagian Peran (4 Anggota — Sesuai Panduan Tubes 1)

### Anggota 1 — MUH NAUFAL RABBANI MARUN (102062400038)
**Peran: Tech Lead / Fullstack (Backend & Frontend)**

Tanggung jawab utama:
- Inisialisasi repository GitHub, mengundang seluruh anggota + akun dosen, dan mengaktifkan aturan kolaborasi (`main` hanya diubah lewat Pull Request).
- Merancang struktur aplikasi Laravel, skema database (`rooms`, `bookings`), migrasi, seeder idempotent, dan endpoint `GET /health`.
- Mengimplementasikan logika backend & aturan bisnis inti di server:
  - CRUD Ruang (`POST/PUT/DELETE /api/rooms` & web controller)
  - Cek ketersediaan ruang per tanggal (`GET /api/rooms/{room}/availability`)
  - Booking ruang dengan validasi anti-overlap (termasuk irisan sebagian), kapasitas peserta, serta jam operasional 08.00–21.00 dan durasi 1–8 jam (`POST /api/bookings`)
  - Pembatalan booking dengan perhitungan denda 50% jika kurang dari 2 jam sebelum mulai (`POST /api/bookings/{booking}/cancel`)
  - Endpoint kalender pemakaian ruang (`GET /api/calendar`)
- Mengembangkan antarmuka web (Frontend Blade):
  - Halaman daftar & form CRUD ruang meeting
  - Form cek ketersediaan per tanggal, form booking, dan aksi pembatalan beserta info denda
  - Halaman kalender pemakaian ruang agar seluruh fitur dapat didemokan rapi di browser
- Melakukan code review dan merge PR dari anggota lain ke `main`.

Target branch & PR:
- `feat/setup-awal` (Minggu 1: kerangka Laravel, `/health`, migrasi, seeder, `BookingRuleService`)
- `feat/room-crud` (Minggu 2–3: CRUD ruang backend + UI Blade)
- `feat/booking-business-rules` (Minggu 3: booking, cek ketersediaan, pembatalan & denda 50%, endpoint kalender)
- `feat/ui-booking-calendar` (Minggu 3: antarmuka form booking/batal, cek ketersediaan, dan kalender pemakaian ruang)

Bukti di laporan:
- Kode fitur inti, aturan bisnis, tampilan web/UI RuangKita, daftar PR yang dibuat/di-review/di-merge, dan riwayat commit.

---

### Anggota 2 — ALLFRIDHO PRIMA ANJAYNATA SARAGI (102062400045)
**Peran: DevOps Engineer**

Tanggung jawab utama:
- Menjalankan dan mengonfigurasi Jenkins (Modul 2 Opsi A atau B), membuat akun khusus dosen, dan menjalankan Ngrok untuk akses webhook & demo penilaian.
- Mengelola Jenkins Credentials (`dockerhub-credentials`, `github-credentials` bila repo private, serta Secret file `ruangkita-env`) agar tidak ada token/password tertulis di `Jenkinsfile`.
- Mengonfigurasi GitHub Webhook (`<url-ngrok>/github-webhook/`) dan memverifikasi Recent Deliveries sukses.
- Menyusun dan menguji `Jenkinsfile` (Pipeline script from SCM) dengan 6 stage berurutan: `Checkout` -> `Test` -> `Build Image` -> `Push Image` -> `Deploy` -> `Smoke Test`, lengkap dengan tagging ganda (`BUILD_NUMBER` + `latest`) dan blok `post`.
- Mengimplementasikan dan membuktikan **Tantangan DevOps Khusus K10 (Auto-Rollback)**:
  - Mencatat tag image yang sedang berjalan sebelum `Deploy` (`PREVIOUS_TAG`).
  - Memastikan blok `post { failure { ... } }` otomatis men-deploy ulang `PREVIOUS_TAG` jika `Smoke Test` (`/health`) gagal.
  - Memimpin simulasi demo rollback (merilis versi yang membuat `/health` gagal -> bukti aplikasi kembali ke tag sebelumnya).

Target branch & PR:
- `ci/jenkins-pipeline` (Minggu 2: konfigurasi nama image Docker Hub pada `Jenkinsfile`, penyesuaian `sh`/`bat` dengan OS agent Jenkins, uji webhook hingga 6 stage hijau)
- `ci/k10-auto-rollback` (Minggu 3: penyempurnaan & verifikasi skenario auto-rollback K10 pada `Jenkinsfile`)

Bukti di laporan:
- Konfigurasi job Jenkins, webhook (Recent Deliveries sukses), Jenkins Credentials (nilai tersembunyi), Stage View 6 stage hijau, console log push image & tag Docker Hub, serta bukti log + respons `/health` saat auto-rollback K10.

---

### Anggota 3 — ANDIKA CANDRA KURNIAWAN (102062400129)
**Peran: Container Engineer**

Tanggung jawab utama:
- Menyusun dan memelihara `Dockerfile` multi-stage (`base`, `vendor`, `test`, `production`) beserta `.dockerignore`, `docker/000-default.conf`, dan `docker/entrypoint.sh` sehingga stage `test` dapat menjalankan PHPUnit di dalam container tanpa memasang runtime di mesin Jenkins.
- Menyusun dan memelihara `compose.yaml` sesuai Ketentuan B:
  - Minimal 2 service (`app` + `db` MySQL 8.0)
  - Network `backend` dengan `internal: true` (service `db` terisolasi tanpa port publik)
  - Volume persisten `ruangkita_db_data` untuk data MySQL
  - `healthcheck` pada `db` dan `app`, `depends_on` dengan `condition: service_healthy`, dan `restart: unless-stopped`
  - Image `app` mengambil dari Docker Hub (`image: ...`), bukan `build:` lokal (`compose.dev.yaml` hanya untuk uji lokal Minggu 1)
- Mengelola `.env.example` dan memastikan `.env` serta file sensitif lainnya masuk `.gitignore` dan tidak pernah ter-push ke repository.
- Menguji dan memastikan seluruh container berstatus `healthy` (`docker compose ps`) serta kesiapan image untuk deployment Azure di Tugas Besar 2.

Target branch & PR:
- `chore/docker-multistage` (Minggu 1: finalisasi `Dockerfile`, `.dockerignore`, `docker/entrypoint.sh`, uji `docker build --target test`)
- `chore/compose-network-healthcheck` (Minggu 1–2: finalisasi `compose.yaml`, `.env.example`, verifikasi isolasi network `internal: true` dan `docker compose ps` semua healthy)

Bukti di laporan:
- Isi `Dockerfile`, `compose.yaml`, `.env.example` beserta alasan desain, output `docker compose ps` semua healthy, dan bukti respons `GET /health` dari container.

---

### Anggota 4 — NADHIF MAUALANA FAYZALTY (102062400016)
**Peran: QA Engineer & Tech Writer**

Tanggung jawab utama:
- Menulis dan melengkapi **Automated Tests** (PHPUnit) hingga minimal 8–10 test (melampaui ketentuan minimal 5 test & minimal 2 aturan bisnis):
  - Test `GET /health` (200 OK & status koneksi database)
  - Test CRUD ruang
  - Test tolak booking tumpang tindih (penuh maupun irisan sebagian) & izinkan slot bersebelahan
  - Test tolak booking jika jumlah peserta melebihi kapasitas ruang
  - Test tolak booking di luar jam operasional 08.00–21.00 atau durasi < 1 jam / > 8 jam
  - Test denda pembatalan 50% (< 2 jam sebelum mulai) vs 0% (>= 2 jam sebelum mulai)
  - Test cek ketersediaan per tanggal & kalender pemakaian ruang
- Melakukan pengujian end-to-end (API & UI browser) terhadap seluruh fitur yang dibangun Tech Lead/Fullstack.
- Menjalankan dan mendokumentasikan skenario **Quality Gate (Uji Gagal–Pulih)**:
  - Membuat PR/commit yang sengaja membuat 1 test aturan bisnis gagal -> screenshot Jenkins berhenti merah di stage `Test` sementara container lama tetap berjalan -> memperbaiki kode via PR baru -> screenshot build kembali hijau.
- Memelihara `README.md`, membuat diagram alur pipeline (`GitHub -> webhook -> Jenkins -> Docker Hub -> deploy`) & arsitektur container, mengompilasi seluruh screenshot bukti, serta menyusun laporan PDF `Kelompok1_RuangKita_TugasDevOps.pdf`.

Target branch & PR:
- `test/business-rules-suite` (Minggu 2–3: melengkapi Feature & Unit Tests untuk seluruh fitur & aturan bisnis)
- `test/quality-gate-demo` (Minggu 3: simulasi gagal-pulih pada stage Test)
- `docs/readme-diagrams-report` (Minggu 4: pembaruan `README.md`, diagram pipeline/container, penyusunan laporan akhir)

Bukti di laporan:
- File test dan tabel daftar test vs aturan bisnis, screenshot build merah lalu hijau (Quality Gate), screenshot aplikasi di browser, `README.md`, diagram alur pipeline & arsitektur container, serta laporan PDF final.

---

## 2. Roadmap Pengerjaan (Minggu 9 s.d. Minggu 12)

| Minggu | Fokus | Checklist Utama |
|--------|-------|-----------------|
| **Minggu ke-9 (Minggu 1)** | Kickoff, Kerangka Aplikasi & Container | Repo GitHub dibuat + undang 4 anggota & dosen; setup awal Laravel (`main`) ter-push; `GET /health` 200 OK; migrasi & seeder jalan; `php artisan test` lulus; `Dockerfile` + `compose.yaml` lulus uji lokal (`docker compose ps` semua healthy). |
| **Minggu ke-10 (Minggu 2)** | Pipeline Jenkins & Webhook | Docker Hub repo dibuat; Jenkins jalan + akun dosen aktif; Jenkins Credentials (`dockerhub-credentials`, `ruangkita-env`) terpasang; webhook Ngrok aktif; 1 PR merge ke `main` memicu 6 stage hijau end-to-end. |
| **Minggu ke-11 (Minggu 3)** | Fitur Lengkap, Quality Gate & Auto-Rollback K10 | Seluruh fitur wajib RuangKita & UI selesai lewat PR; seluruh Feature & Unit Test hijau; demo **Quality Gate** (merah di stage `Test` -> perbaiki -> hijau); demo **Auto-Rollback K10** (sengaja rusakkan `/health` -> `Smoke Test` gagal -> `post { failure }` otomatis rollback ke tag sebelumnya). |
| **Minggu ke-12 (Minggu 4)** | Laporan Akhir & Demo | Laporan `Kelompok1_RuangKita_TugasDevOps.pdf` lengkap dengan seluruh screenshot + link Ngrok + akun dosen; latihan demo pemicu build real-time saat presentasi. |

---

## 3. Aturan Git & Pull Request (Wajib Diikuti Semua Anggota)

1. **Jangan push langsung ke `main`** setelah setup awal terunggah. Selalu buat branch baru dari `main` terbaru:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/nama-fitur
   ```
2. **Jalankan test sebelum push**:
   ```bash
   php artisan test
   ```
3. **Pastikan `.env` tidak masuk staging Git**:
   ```bash
   git status
   ```
4. **Push branch dan buat Pull Request (PR)** di GitHub menuju `main`, minta minimal 1 anggota lain review sebelum merge.
5. Setelah PR di-merge ke `main`, webhook GitHub akan otomatis memicu build di Jenkins.

---

## 4. Panduan Demo Tantangan Khusus K10 (Auto-Rollback)

Untuk membuktikan tantangan khusus K10 pada Minggu ke-3 & Laporan:
1. Pastikan minimal sudah ada 1 build sukses (misal build `#5`), cek `curl http://localhost:8000/health` menampilkan `"status": "ok"` dan `"version": "5"`.
2. Buat branch baru (misal `demo/broken-health`), ubah `HealthController` sementara agar mengembalikan HTTP 500 saat `app()->environment('production')`. Dengan cara ini stage `Test` (`APP_ENV=testing`) tetap lolos sehingga pipeline masuk ke `Build Image`, `Push Image`, `Deploy`, lalu **gagal tepat di stage `Smoke Test`** dan memicu auto-rollback di `post { failure }`.
3. Merge PR ke `main` -> Jenkins build `#6` berjalan -> stage `Smoke Test` merah -> blok `post { failure }` otomatis menjalankan rollback ke tag `5`.
4. Ambil screenshot Stage View (stage `Smoke Test` merah), console log rollback, `docker ps` (image kembali ke tag `5`), dan output `curl http://localhost:8000/health` (`"version": "5"`, HTTP 200).
5. Revert perubahan simulasi via PR baru agar build `#7` kembali hijau normal.
