# SPEC.md — TOEFLprep (TOEFL iBT 2026: Reading & Listening)

## 1. Ringkasan Produk & Ruang Lingkup
- **Nama Aplikasi:** TOEFLprep
- **Tujuan:** Aplikasi simulasi dan latihan ujian TOEFL iBT sesuai standar pembaruan **ETS Januari 2026**, difokuskan khusus pada bagian **Reading** dan **Listening** (tanpa Speaking dan Writing).
- **Arsitektur MVP:** 100% *client-side* + aset statis (tanpa biaya server/API eksternal). Bank soal disimpan sebagai JSON terstruktur, file audio di-host secara lokal di `public/audio/listening/`, dan riwayat skor disimpan di `localStorage`.

## 2. Tech Stack & Struktur Direktori
- **Framework:** Next.js (App Router) + TypeScript (Strict Mode)
- **Styling & UI:** Tailwind CSS + Lucide Icons (desain bersih menyerupai antarmuka tes resmi ETS, mendukung *full-screen test mode*)
- **Data Pipeline Tools:** Python (`pdfplumber` / `pypdf`) untuk ekstraksi 7 paket PDF ETS & pemetaan file audio.
- **Struktur Proyek:**
  ```text
  toeflprep/
  ├── SPEC.md
  ├── scripts/
  │   └── build-ets-dataset.py     # Ekstraksi 7 PDF ETS + penataan audio Listening
  ├── public/
  │   └── audio/listening/         # File audio Listening yang sudah dinormalisasi
  └── src/
      ├── app/
      │   ├── page.tsx             # Dashboard utama (Simulation / Practice / History)
      │   ├── simulation/page.tsx  # Mesin ujian adaptif penuh (~59 menit)
      │   ├── practice/page.tsx    # Mode latihan bebas per tipe soal
      │   └── review/[id]/page.tsx # Pembahasan jawaban & transkrip
      ├── components/
      │   ├── reading/             # CompleteTheWords, DailyLife, AcademicPassage
      │   ├── listening/           # StrictAudioPlayer, ListeningQuestion
      │   └── test-engine/         # Timer, NavigationHeader, ScoreReport
      ├── data/
      │   ├── listening-2026.json  # Bank soal Listening dari 7 paket ETS
      │   └── reading-2026.json    # Bank soal Reading dari 7 paket ETS
      └── lib/
          ├── adaptive-engine.ts   # Logika percabangan Module 1 -> Module 2
          └── scoring.ts           # Kalkulasi skor 1.0 - 6.0 & pemetaan CEFR
  ```

## 3. Pipeline Sumber Data Lokal (`_raw_ets/`) & Skema JSON

### A. Aturan Ekstraksi Data (`scripts/build-ets-dataset.py`)
1. **Input Lokal:** Baca seluruh file `.pdf` dan arsip `.zip` / folder audio di dalam `_raw_ets/` (terdiri dari *Full-Length Practice Test 1–2* [`pt1`, `pt2`] dan *Teacher Practice Test 1–5* [`t1`–`t5`]).
2. **Filter Audio:**
   - Ekstrak semua arsip `.zip` jika masih terkompresi.
   - Ambil **hanya** file audio bagian **Listening** (abaikan file audio *Speaking* dan abaikan file audio instruksi/*Directions*).
   - Salin ke `public/audio/listening/` dengan penamaan standar: `<test_set>_<module>_<task_type><nomor>.<mp3|ogg>` (contoh: `pt1_m1_cr01.mp3`, `t2_m2_at01.mp3`).
3. **Ekstraksi Teks & Kunci Jawaban PDF:**
   - Parse bagian **Reading** (Module 1 & Module 2) dan **Listening** (Module 1 & Module 2) dari setiap PDF.
   - Cocokkan setiap nomor soal dengan bagian **Answer Key** serta **Audio Scripts / Transcripts** yang terdapat di halaman belakang PDF.
   - Validasi bahwa setiap soal memiliki `correct_answer` dan setiap item Listening memiliki `audio_url` yang benar-benar ada di `public/audio/listening/`.

### B. Skema `src/data/listening-2026.json`
```json
[
  {
    "id": "pt1_m1_cr01",
    "test_set": "pt1",
    "module": "m1",
    "task_type": "cr",
    "audio_url": "/audio/listening/pt1_m1_cr01.mp3",
    "transcript": "Teks transkrip audio dari PDF...",
    "questions": [
      {
        "q_id": "pt1_m1_cr01_q1",
        "question": "Pertanyaan soal...",
        "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
        "correct_answer": "B"
      }
    ]
  }
]
```
*(Catatan: `task_type` terdiri dari `cr` = Listen and Choose a Response, `cv` = Conversation, `an` = Announcement, `at` = Academic Talk).*

### C. Skema `src/data/reading-2026.json`
```json
[
  {
    "id": "r_pt1_m1_ctw01",
    "test_set": "pt1",
    "module": "m1",
    "task_type": "complete_the_words",
    "passage_template": "Elephants are social animals that commu{{nicate}} using low-frequency sou{{nds}}.",
    "answers": ["nicate", "nds"]
  },
  {
    "id": "r_pt1_m1_daily01",
    "test_set": "pt1",
    "module": "m1",
    "task_type": "daily_life",
    "title": "Campus Library Notice",
    "passage": "Teks email/pengumuman/jadwal singkat...",
    "questions": [
      {
        "q_id": "r_pt1_m1_daily01_q1",
        "question": "Pertanyaan...",
        "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
        "correct_answer": "C"
      }
    ]
  },
  {
    "id": "r_pt1_m1_acad01",
    "test_set": "pt1",
    "module": "m1",
    "task_type": "academic_passage",
    "title": "Judul Bacaan Akademik",
    "passage": "Teks bacaan akademik lengkap...",
    "questions": [
      {
        "q_id": "r_pt1_m1_acad01_q1",
        "question": "Pertanyaan...",
        "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
        "correct_answer": "A"
      }
    ]
  }
]
```

## 4. Spesifikasi Fungsional & Aturan Ujian (Standar 2026)

### A. Simulation Mode (~59 Menit Total)
1. **Urutan Sesi:** Pilih Paket Tes (`pt1`–`pt2`, `t1`–`t5`) -> Reading (~30 menit) -> Layar Transisi -> Listening (~29 menit) -> Score Report.
2. **Multistage Adaptive (MST) Routing:**
   - Berlaku independen untuk Reading dan Listening.
   - Pengguna mengerjakan **Module 1** terlebih dahulu.
   - Jika akurasi jawaban benar di Module 1 >= 65%, sistem memuat **Module 2 (Upper)** (rentang skor hingga `6.0`).
   - Jika akurasi < 65%, sistem memuat **Module 2 (Lower)** (plafon skor maksimal `4.0`).
   - Pengguna tidak dapat kembali ke Module 1 setelah memasuki Module 2.
3. **Aturan Ketat Modul Reading:**
   - Komponen `CompleteTheWords`: Render setiap huruf yang hilang (`{{...}}`) menjadi kotak input satu karakter terpisah. Otomatis memindahkan fokus kursor ke kotak berikutnya saat mengetik dan mundur saat menekan `Backspace`.
   - Komponen `AcademicPassage` & `DailyLife`: Tampilan *split-screen* (teks bacaan di panel kiri dengan *scroll* independen, soal di panel kanan). Tombol *Next* dan *Back* aktif di dalam satu modul yang sama.
4. **Aturan Ketat Modul Listening:**
   - **Play-Once Audio:** Audio otomatis diputar saat soal muncul. Tidak ada tombol *pause*, *rewind*, atau *progress bar* yang bisa digeser. Soal pilihan ganda baru muncul/dapat diklik setelah audio selesai diputar.
   - **Navigasi Satu Arah:** Tombol *Back* dinonaktifkan sepenuhnya.

### B. Practice / Drill Mode
- Pengguna dapat memfilter latihan berdasarkan bagian (Reading/Listening), paket tes (`pt1`–`pt2`, `t1`–`t5`), atau tipe soal spesifik.
- Tanpa batas waktu global, audio dapat diputar ulang kapan saja, dan tersedia tombol **"Check Answer & Transcript"** langsung di bawah soal.

## 5. Sistem Penilaian (Skala 1.0 – 6.0)
- **Skor per Bagian:** Dihitung berdasarkan persentase jawaban benar dan bobot kesulitan modul (Upper vs Lower), dikonversi ke skala **1.0 – 6.0** dengan kelipatan **0.5**.
- **Skor Keseluruhan:** Rata-rata dari skor Reading dan Listening (dibulatkan ke `0.5` terdekat).
- **Konversi Tambahan di Laporan Hasil:**
  - Estimasi skor skala tradisional (**0 – 30** per bagian).
  - Pemetaan tingkat **CEFR** (`6.0` = C2, `5.0–5.5` = C1, `4.0–4.5` = B2, `3.0–3.5` = B1, `< 3.0` = A2).

## 6. Rencana Eksekusi Bertahap (Phased Implementation)
- **Fase 1 (Setup & Data Pipeline):**
  1. Inisialisasi proyek Next.js (App Router, TypeScript, Tailwind CSS) di direktori utama.
  2. Periksa isi folder `_raw_ets/`, ekstrak arsip ZIP audio jika ada, lalu tulis dan jalankan `scripts/build-ets-dataset.py` untuk mengekstrak seluruh soal Reading & Listening beserta kunci jawaban dan transkrip dari 7 PDF ETS ke `src/data/reading-2026.json` dan `src/data/listening-2026.json`.
  3. Salin dan rapikan seluruh file audio Listening ke `public/audio/listening/` agar cocok dengan `audio_url` di JSON.
  4. Jalankan skrip validasi untuk memastikan 0 broken audio link dan 0 kunci jawaban kosong. (Biarkan folder `_raw_ets/` tetap ada sampai pengguna mengonfirmasi hasil ekstraksi sudah akurat).
- **Fase 2 (Komponen UI & Practice Mode):** Bangun seluruh komponen soal Reading (`CompleteTheWords`, `SplitScreenPassage`) dan Listening (`StrictAudioPlayer`), lalu hubungkan ke halaman `/practice`.
- **Fase 3 (Mesin Simulasi Adaptif & Score Report):** Bangun state machine `/simulation` dengan timer per bagian, logika percabangan MST (`Module 1` -> `Module 2`), penyimpanan riwayat ke `localStorage`, serta halaman `/review/[id]`.