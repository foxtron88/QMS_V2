# Quality Management System (QMS) Portal

Repositori ini memuat aplikasi portal Quality Management System (QMS) yang mengimplementasikan sistem *Closed-Loop* untuk monitoring kualitas, inspeksi lapangan, pengumpulan data keluhan, dan manajemen tindak lanjut (Follow Up) operasional.

## Konsep Bisnis

Sistem ini memastikan bahwa setiap temuan inspeksi lapangan yang tidak memenuhi standar (under perform) akan dibuatkan tiket secara otomatis, yang dilacak melalui **Service Level Agreement (SLA)**. Apabila perbaikan tidak dilakukan dalam waktu yang ditentukan, tiket akan diekskalasikan secara otomatis mengikuti hierarki perusahaan:
**Supervisor → General Manager (GM) → CEO Region → CX Head Office**

## Fitur Utama

- **Role-based Authentication (Simulasi):** Antarmuka dinamis berdasarkan 5 peran pengguna.
- **Konfigurasi Inspeksi:** Administrator dapat merancang checklist untuk kategori *People, Process, dan Product*, serta menerbitkan QR Code Lokasi.
- **Eksekusi Lapangan (Officer):** Mendukung form dinamis, fitur Stop-watch Timer dengan fungsi Lap untuk mengukur proses layanan, serta simulasi kompresi gambar berbasis Base64.
- **Ticketing & SLA Engine:** Tiket otomatis untuk temuan *under-perform*, lengkap dengan *countdown timer* SLA yang berdetak secara *real-time*.
- **Manajemen Eskalasi (Closed-Loop):** Alur verifikasi dari penginputan komentar, pengunggahan foto bukti perbaikan lapangan, hingga penutupan tiket atau ekskalasi.

## Struktur Direktori

- `index.html`: Berkas antarmuka pengguna utama.
- `css/style.css`: Sistem desain visual dengan efek *glassmorphism* modern.
- `js/app.js`: Inti logika simulasi client-side, sistem database (menggunakan localStorage), dan *event handlers*.

## Panduan Penggunaan (Simulasi)

Karena aplikasi didesain untuk simulasi demonstrasi (tanpa backend):
1. Buka berkas `index.html` menggunakan peramban modern.
2. Gunakan *dropdown* **Logged-In Peran** di sidebar kiri untuk beralih identitas simulasi.
3. Anda dapat menekan tombol **Reset Simulasi** di pojok kanan atas apabila ingin mengembalikan data ke format semula.
4. **Percepatan SLA:** Pada setiap baris tiket aktif, terdapat tombol *Acc 30s* untuk mempercepat hitungan mundur SLA (berguna untuk mendemonstrasikan proses eskalasi otomatis tanpa harus menunggu waktu habis).

---
*Aplikasi ini awalnya diprototipe dalam lingkup desain interaktif oleh tim pengembang sebagai pedoman proses bisnis operasional.*
