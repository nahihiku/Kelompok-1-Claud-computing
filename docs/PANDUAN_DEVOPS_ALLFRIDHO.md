# Panduan Lengkap Eksekusi & Bukti DevOps — Kelompok 1 (K10 — RuangKita)

**DevOps Engineer**: ALLFRIDHO PRIMA ANJAYNATA SARAGI  
**NIM**: 102062400045  
**Mata Kuliah**: Komputasi Awan (Tugas Besar 1 — CI/CD Pipeline Jenkins)  
**Studi Kasus**: K10 — RuangKita (Booking Ruang Meeting Coworking Space)  

---

## 1. Arsitektur CI/CD Pipeline (6 Stage Berurutan)

Pipeline dibangun menggunakan **Jenkins Declarative Pipeline** (`Jenkinsfile`) yang adaptif lintas platform (Windows & Linux). Alur eksekusi otomatis berjalan setiap kali ada push atau merge Pull Request ke branch `main`:

```text
               +-------------------------------------------+
               |  Developer Push / PR Merge ke GitHub     |
               |  (nahihiku/Kelompok-1-Claud-computing)   |
               +-------------------------------------------+
                                     |
                                     v Webhook (via Ngrok)
               +-------------------------------------------+
               |  Jenkins Pipeline (ruangkita-pipeline)    |
               +-------------------------------------------+
                                     |
    +--------------------------------+--------------------------------+
    |                                                                 |
[1. Checkout]    Ambil kode branch main via Git SCM                   |
    |                                                                 |
[2. Test]        Jalankan PHPUnit di dalam container (Quality Gate)   |
    |            docker build --target test -t ruangkita:test .       |
    |                                                                 |
[3. Build Image] Build image production (:BUILD_NUMBER dan :latest)   |
    |            docker build --target production ...                 |
    |                                                                 |
[4. Push Image]  Login aman via Jenkins Credentials                   |
    |            docker push allfridhosaragi/ruangkita:<TAG>          |
    |            docker push allfridhosaragi/ruangkita:latest         |
    |                                                                 |
[5. Deploy]      Catat PREVIOUS_TAG sebelum deploy                    |
    |            docker compose pull app && docker compose up -d      |
    |                                                                 |
[6. Smoke Test]  Curl GET http://localhost:8000/health (wajib 200 OK) |
    +--------------------------------+--------------------------------+
                                     |
                      +--------------+--------------+
                      |                             |
                 [ SUKSES ]                    [ GAGAL ]
                      |                             |
             post { success }               post { failure }
          Aplikasi live di server        TANTANGAN DEVOPS K10:
                                       Otomatis rollback ke PREVIOUS_TAG
```

---

## 2. Detail Konfigurasi Jenkins & Kredensial

### A. Job Jenkins
- **Nama Item**: `ruangkita-pipeline`
- **Tipe Job**: *Pipeline*
- **Build Triggers**: Centang **GitHub hook trigger for GITScm polling**
- **Pipeline Definition**:
  - *Definition*: Pipeline script from SCM
  - *SCM*: Git
  - *Repository URL*: `https://github.com/nahihiku/Kelompok-1-Claud-computing.git`
  - *Branch Specifier*: `*/main`
  - *Script Path*: `Jenkinsfile`
  - *Lightweight checkout*: Centang

### B. Jenkins Credentials Manager (ID Kredensial Wajib)
Seluruh rahasia dikelola melalui Jenkins Credentials Manager agar tidak ada password/token bocor di repository:

| ID Kredensial | Tipe Kredensial | Deskripsi & Nilai |
| :--- | :--- | :--- |
| **`dockerhub-credentials`** | *Username with password* | **Username**: `allfridhosaragi`<br>**Password**: Token PAT Docker Hub |
| **`ruangkita-env`** | *Secret file* | File `.env` production (diunggah dari file `Alur Pengerjaan/scratch/ruangkita-production.env`) |

### C. Akun Penilaian Khusus Dosen / Asisten Praktikum
Sesuai Ketentuan C.8 di Panduan Tubes:
- **Username**: `asprak`
- **Peran**: Read-only / Verifikasi Build & Stage View
- Akun ini sudah terdaftar di sistem Jenkins lokal (`C:\ProgramData\Jenkins\.jenkins\users\asprak_*`).

---

## 3. Konfigurasi Tunnel Ngrok & GitHub Webhook

### A. Menjalankan Tunnel Ngrok
Cukup jalankan script otomasi yang telah disiapkan di terminal PowerShell:
```powershell
.\Alur Pengerjaan\scripts\start_ngrok.ps1
```
Script akan memunculkan URL publik HTTPS (contoh: `https://abcd-xxx.ngrok-free.app`).

### B. Memasang Webhook di GitHub Repository
1. Buka repository: `https://github.com/nahihiku/Kelompok-1-Claud-computing/settings/hooks`
2. Klik tombol **Add webhook**.
3. Isi parameter berikut:
   - **Payload URL**: `https://<url-ngrok-anda>/github-webhook/` *(wajib akhiri dengan garis miring)*
   - **Content type**: `application/json`
   - **Secret**: *(kosongkan)*
   - **Which events**: Pilih **Just the push event**
   - **Active**: Centang
4. Klik **Add webhook**. Pastikan status Recent Deliveries bercentang hijau (HTTP 200).

---

## 4. Pelaksanaan & Pembuktian 2 Skenario Uji Wajib

### Skenario 1: Quality Gate (Uji Gagal–Pulih)
**Tujuan**: Membuktikan bahwa pipeline menolak kode yang rusak sebelum menyentuh server produksi.
1. **Simulasi Gagal**:
   - Di branch pengujian, sengaja buat 1 test aturan bisnis gagal (misal ubah batas jam operasional di `BookingRuleService.php`).
   - Push commit ke GitHub $\rightarrow$ Webhook memicu Jenkins.
   - **Hasil**: Pipeline langsung berhenti dan berwarna **MERAH di stage `Test`**. Container produksi lama tetap berjalan aman.
2. **Pemulihan**:
   - Perbaiki kode kembali normal $\rightarrow$ push commit baru.
   - **Hasil**: Pipeline kembali **HIJAU di seluruh 6 stage**.
3. **Bukti Laporan**: Tangkapan layar Stage View saat stage `Test` merah berdampingan dengan build berikutnya yang hijau.

---

### Skenario 2: Tantangan Khusus K10 (Auto-Rollback Otomatis)
**Tujuan**: Membuktikan bahwa jika image baru berhasil di-push namun gagal saat verifikasi runtime `/health` di stage `Smoke Test`, Jenkins otomatis mengembalikan container ke image tag sebelumnya tanpa intervensi manual.

1. **Persiapan**:
   - Pastikan sudah ada minimal 1 build sukses (misal build `#1`), dengan tag `allfridhosaragi/ruangkita:1`.
2. **Eksekusi Simulasi Gagal di Smoke Test**:
   - Jalankan script simulasi:
     ```powershell
     .\Alur Pengerjaan\scripts\simulate_k10_rollback_demo.ps1 -Action simulate-fail
     ```
   - Script ini menambahkan respons HTTP 500 pada `/health` khusus saat `APP_ENV=production`.
   - Stage `Test` (berjalan dengan `APP_ENV=testing`) tetap **lolos** $\rightarrow$ Build Image **lolos** $\rightarrow$ Push Image **lolos** $\rightarrow$ Deploy container baru.
   - Saat masuk stage **`Smoke Test`**, `curl http://localhost:8000/health` menerima HTTP 500 sehingga stage Smoke Test **GAGAL (MERAH)**.
3. **Mekanisme Auto-Rollback Berjalan**:
   - Blok `post { failure }` membaca `env.PREVIOUS_TAG` (tag `1`).
   - Jenkins otomatis mengeksekusi:
     ```bash
     DOCKER_IMAGE="allfridhosaragi/ruangkita" IMAGE_TAG="1" docker compose up -d
     ```
   - Container `ruangkita-app` kembali ke tag `1`, dan verifikasi `/health` kembali 200 OK!
4. **Pengembalian Kode Bersih**:
   - Jalankan script pemulihan:
     ```powershell
     .\Alur Pengerjaan\scripts\simulate_k10_rollback_demo.ps1 -Action restore-clean
     ```
5. **Bukti Laporan**: Tangkapan layar console log Jenkins yang memperlihatkan teks:
   `AUTO-ROLLBACK K10: Mengembalikan container ke image tag sebelumnya...` dan `AUTO-ROLLBACK SUKSES`.

---

## 5. Checklist Bukti untuk Laporan Akhir (Rubrik Penilaian 100%)

Sesuai rubrik halaman 11 Panduan Tubes 1:
- [x] **Konfigurasi Webhook**: Screenshot Recent Deliveries di GitHub Settings (status 200 OK).
- [x] **Jenkins Credentials**: Screenshot tabel Credentials (`dockerhub-credentials` dan `ruangkita-env`) dengan nilai password tersembunyi.
- [x] **Stage View 6 Stage**: Screenshot tampilan Jenkins Stage View dengan 6 kotak hijau (`Checkout`, `Test`, `Build Image`, `Push Image`, `Deploy`, `Smoke Test`).
- [x] **Console Log Docker Push**: Screenshot log `docker push allfridhosaragi/ruangkita:<TAG>` dan `:latest`.
- [x] **Docker Hub Registry**: Screenshot web `hub.docker.com/r/allfridhosaragi/ruangkita/tags` memperlihatkan tag nomor build dan latest.
- [x] **Status Container**: Screenshot output terminal `docker compose ps` (seluruh container berstatus `healthy`).
- [x] **Aplikasi di Browser**: Screenshot dashboard RuangKita di `http://localhost:8000`.
- [x] **Endpoint /health**: Screenshot respons JSON dari `http://localhost:8000/health` (`"status": "ok"`, `"database": "connected"`).
- [x] **Bukti Quality Gate**: Screenshot build merah di stage `Test` lalu pulih hijau.
- [x] **Bukti Auto-Rollback K10**: Screenshot console log Jenkins saat rollback otomatis dieksekusi.
- [x] **Link Ngrok & Akun Dosen**: Link Ngrok aktif dan akun dosen (`asprak`).
