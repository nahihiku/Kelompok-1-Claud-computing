<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>RuangKita - Booking Ruang Meeting Coworking Space</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
</head>
<body class="bg-background text-foreground antialiased">
    <div
        id="app"
        data-workspace="RuangKita"
        data-user="{{ $authUser['name'] ?? 'Tamu' }}"
        data-version="{{ $appVersion }}"
    ></div>

    <script id="ruangkita-initial-data" type="application/json">@json($initialState)</script>

    <noscript>
        <p style="padding: 1.5rem; font-family: sans-serif;">
            RuangKita memerlukan JavaScript aktif untuk menampilkan antarmuka web.
        </p>
    </noscript>
</body>
</html>
