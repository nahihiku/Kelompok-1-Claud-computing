<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>RuangKita - Booking Ruang Meeting Coworking Space</title>
    <style>
        :root {
            --bg: #f8fafc;
            --surface: #ffffff;
            --text: #0f172a;
            --muted: #475569;
            --border: #e2e8f0;
            --accent: #0f766e;
            --accent-soft: #ccfbf1;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: var(--bg);
            color: var(--text);
            line-height: 1.6;
        }
        header {
            background: var(--surface);
            border-bottom: 1px solid var(--border);
            padding: 1.25rem 1.5rem;
        }
        .container {
            max-width: 1040px;
            margin: 0 auto;
        }
        .header-row {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
        }
        .brand h1 {
            font-size: 1.5rem;
            font-weight: 700;
            letter-spacing: -0.02em;
        }
        .brand p {
            color: var(--muted);
            font-size: 0.9rem;
        }
        .badges {
            display: flex;
            gap: 0.5rem;
            flex-wrap: wrap;
        }
        .badge {
            display: inline-block;
            padding: 0.25rem 0.7rem;
            border-radius: 999px;
            font-size: 0.8rem;
            font-weight: 600;
            border: 1px solid var(--border);
            background: var(--bg);
            color: var(--muted);
        }
        .badge-accent {
            background: var(--accent-soft);
            border-color: #99f6e4;
            color: var(--accent);
        }
        main {
            padding: 2rem 1.5rem 3rem;
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .stat-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 1rem 1.25rem;
        }
        .stat-label {
            font-size: 0.8rem;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: var(--muted);
        }
        .stat-value {
            font-size: 1.5rem;
            font-weight: 700;
            margin-top: 0.25rem;
        }
        .section-title {
            font-size: 1.15rem;
            font-weight: 700;
            margin-bottom: 1rem;
        }
        .room-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .room-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 1.25rem;
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
        }
        .room-head {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            gap: 0.5rem;
        }
        .room-code {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 0.8rem;
            color: var(--accent);
            font-weight: 600;
        }
        .room-price {
            font-weight: 700;
            color: var(--accent);
        }
        .facility-list {
            display: flex;
            flex-wrap: wrap;
            gap: 0.4rem;
            list-style: none;
        }
        .facility-list li {
            font-size: 0.78rem;
            padding: 0.2rem 0.55rem;
            background: var(--bg);
            border: 1px solid var(--border);
            border-radius: 6px;
            color: var(--muted);
        }
        .meta-box {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 1.25rem;
        }
        .meta-box ul {
            margin-top: 0.5rem;
            padding-left: 1.25rem;
            color: var(--muted);
            font-size: 0.92rem;
        }
        .meta-box code {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            background: var(--bg);
            padding: 0.1rem 0.35rem;
            border-radius: 4px;
            color: var(--text);
        }
        footer {
            text-align: center;
            color: var(--muted);
            font-size: 0.85rem;
            padding: 1.5rem;
            border-top: 1px solid var(--border);
        }
    </style>
</head>
<body>
    <header>
        <div class="container header-row">
            <div class="brand">
                <h1>RuangKita</h1>
                <p>Platform Pemesanan Ruang Meeting Coworking Space (Studi Kasus K10)</p>
            </div>
            <div class="badges">
                <span class="badge badge-accent">Version: {{ $appVersion }}</span>
                <span class="badge">Jam Operasional: 08.00 - 21.00</span>
                <a class="badge" href="/health" style="text-decoration: none;">GET /health</a>
            </div>
        </div>
    </header>

    <main class="container">
        <section class="stats">
            <div class="stat-card">
                <div class="stat-label">Ruang Aktif</div>
                <div class="stat-value">{{ $rooms->count() }}</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Booking Terkonfirmasi</div>
                <div class="stat-value">{{ $activeBookingsCount }}</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Durasi Booking</div>
                <div class="stat-value">1 - 8 Jam</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Denda Batal &lt; 2 Jam</div>
                <div class="stat-value">50%</div>
            </div>
        </section>

        <h2 class="section-title">Daftar Ruang Meeting</h2>
        <section class="room-grid">
            @forelse ($rooms as $room)
                <article class="room-card">
                    <div class="room-head">
                        <h3>{{ $room->name }}</h3>
                        <span class="room-code">{{ $room->code }}</span>
                    </div>
                    <p style="color: var(--muted); font-size: 0.9rem;">
                        Kapasitas maksimal: <strong>{{ $room->capacity }} peserta</strong>
                    </p>
                    <p class="room-price">
                        Rp {{ number_format($room->hourly_rate, 0, ',', '.') }} / jam
                    </p>
                    <ul class="facility-list">
                        @foreach (($room->facilities ?? []) as $facility)
                            <li>{{ $facility }}</li>
                        @endforeach
                    </ul>
                </article>
            @empty
                <div class="meta-box">
                    <p>Belum ada data ruang. Jalankan <code>php artisan db:seed</code> untuk mengisi data contoh.</p>
                </div>
            @endforelse
        </section>

        <section class="meta-box">
            <h2 class="section-title" style="margin-bottom: 0.4rem;">Endpoint Awal Tersedia</h2>
            <ul>
                <li><code>GET /health</code> - Memeriksa status aplikasi, versi image, dan koneksi database.</li>
                <li><code>GET /api/rooms</code> - Mengambil daftar ruang meeting aktif dalam format JSON.</li>
                <li><code>GET /api/rooms/{id}</code> - Mengambil detail satu ruang meeting.</li>
            </ul>
        </section>
    </main>

    <footer>
        Kelompok 1 - Komputasi Awan 2026-2027 - Studi Kasus K10 RuangKita
    </footer>
</body>
</html>
