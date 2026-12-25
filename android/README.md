# Klub Catur Klasik — Android (Kotlin + Jetpack Compose)

Konversi lengkap aplikasi HTML **Klub Catur Klasik** menjadi aplikasi Android native menggunakan **Kotlin**, **Jetpack Compose**, **Material 3**, **Coroutines**, dan **OkHttp**.

## Fitur Utama

- **Mesin Catur Pure Kotlin (`ChessEngine.kt`)**: Tidak memerlukan WebView maupun pustaka native. Mendukung semua aturan resmi: rokade raja/menteri (`O-O`, `O-O-O`), en passant, promosi pion (`q`, `r`, `b`, `n`), skak, skakmat, stalemate, remis (50 langkah, repetisi tiga kali, materi tidak cukup), undo penuh, ekspor/impor FEN, ekspor PGN, deteksi pembukaan (Caro-Kann, Sicilian, Ruy Lopez, Italian Game, French, Queen's Gambit, King's Indian, London System, English), dan parser notasi pintar (`e4`, `c6`, `Nf3`, `e2e4`, `0-0`).
- **Mesin Lokal Minimax Alpha-Beta (`ChessAi.kt`)**: Tabel evaluasi posisi (*piece-square tables*), *move ordering*, dan kedalaman Depth 1 hingga 3 yang berjalan di `Dispatchers.Default`.
- **Chatbot API BYOK (`ChatbotApiClient.kt`)**: Terhubung langsung dari perangkat menggunakan OkHttp untuk **OpenAI (GPT)**, **Google Gemini**, **Anthropic Claude**, atau endpoint **OpenAI-Compatible** (Groq, DeepSeek, OpenRouter, Ollama). Mendukung mode *auto-balas* langkah dan pembatalan permintaan secara aman.
- **UI Jetpack Compose (`KlubCaturScreen.kt`)**:
  - Papan catur interaktif 8×8 dengan ketuk maupun seret (*drag & drop*), koordinat file/rank, titik langkah legal, cincin tangkapan, sorotan langkah terakhir, dan bingkai merah saat skak.
  - Animasi geser bidak & efek tangkapan menggunakan Compose `Animatable` dengan dukungan bidak vektor Staunton (`Canvas` + `Path`).
  - Batang evaluasi vertikal (tablet/landscape) dan horizontal (ponsel).
  - Tata letak adaptif: navigasi bawah 4 tab di ponsel (`Papan`, `Chat AI`, `Kode`, `Skor`) dan tata letak 2 kolom di layar lebar.
  - Tema Terang & Gelap klasik klub catur.

## Cara Menjalankan di Android Studio

1. Ekstrak folder `android/` lalu buka di **Android Studio Ladybug (2024.2+)** atau lebih baru.
2. Pastikan JDK 17 sudah aktif di **Settings → Build, Execution, Deployment → Build Tools → Gradle**.
3. Tunggu Gradle Sync selesai (mengunduh Compose BOM, Material 3, Coroutines, OkHttp).
4. Jalankan di emulator atau perangkat Android (minimal Android 7.0 / API 24).
5. Untuk menjalankan unit test mesin catur:
   ```bash
   ./gradlew test
   ```

## Catatan Keamanan API Key

- API Key tidak pernah di-*hardcode* di dalam aplikasi.
- Pengguna memasukkan kunci sendiri (*Bring Your Own Key*) di panel pengaturan Chatbot AI.
- Opsi penyimpanan lokal (`rememberKey`) secara default nonaktif sehingga kunci hanya berada di memori selama sesi aplikasi terbuka.
