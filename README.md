# Pudan's Coffee POS - Point of Sale & Cafe Management System

> Aplikasi Sistem Kasir (Point of Sale) modern, responsif, dan lengkap yang dirancang khusus untuk operasional coffee shop, kafe, dan kuliner harian.  
> **Dikembangkan oleh: Rio Project X**

---

## 🖼️ Preview Tampilan Aplikasi

### 1. Dashboard Monitor & Analitik Penjualan
Pantau omzet harian, mingguan, bulanan, tren penjualan dengan scroll seluruh hari, serta kontribusi per kategori secara real-time.

![Preview Dashboard Monitor Pudan's Coffee POS](./docs/previews/dashboard.jpg)

### 2. Mesin Kasir (POS) & Multi-Kategori
Navigasi cepat antar kategori (**Kopi**, **Non-Kopi**, **Makanan**, **Cemilan**, **Rokok**, **Games**), keranjang pesanan responsif, pembayaran Tunai/QRIS, serta cetak struk & antrean dapur.

![Preview Kasir POS Pudan's Coffee POS](./docs/previews/pos.jpg)

### 3. Mesin Pengeluaran & Perhitungan Omzet Bersih
Catat pengeluaran **Belanja** (rincian per barang), **Gaji Karyawan** (multi-karyawan), **Token**, **WiFi**, dan **PDAM**, cek pengeluaran belanja harian lintas tanggal, serta hitung omzet bersih bulanan secara otomatis.

![Preview Mesin Pengeluaran Pudan's Coffee POS](./docs/previews/expense-machine.jpg)

---

## ☕ Tentang Aplikasi

**Pudan's Coffee POS** adalah sistem kasir terpadu yang memadukan antarmuka visual estetis bertema *artisan coffee shop* dengan keandalan operasional kasir real-time. Aplikasi ini memudahkan kasir dan pemilik usaha dalam mencatat transaksi, mengelola pesanan berjalan (*pending orders*), mencetak struk antrean dapur (*kitchen ticket*), memantau stok produk, mengontrol pengeluaran operasional, menganalisis performa omzet harian, serta mencetak struk fisik langsung ke printer termal via Bluetooth dengan pembukaan cash drawer otomatis.

Instagram Resmi: [@pudanscoffee](https://instagram.com/pudanscoffee)

---

## ✨ Fitur Utama

### 1. 🛒 Kasir POS Interaktif & Cepat
- **Katalog Menu Cepat**: Navigasi kategori lengkap (**Kopi**, **Non-Kopi**, **Makanan**, **Cemilan**, **Rokok**, dan **Games**) dengan pencarian menu instan.
- **Kalkulasi Otomatis**: Subtotal, diskon promo, dan hitungan nominal kembalian yang akurat.
- **Multi-Metode Pembayaran**:
  - **Tunai (Cash)**: Dilengkapi tombol nominal cepat (uang pas, Rp 50.000, Rp 100.000, dll.).
  - **QRIS Dinamis**: Tampilan kode QR pembayaran serta pratinjau verifikasi bukti bayar.
- **Status Pembayaran Fleksibel**: Mendukung pelunasan langsung (*Lunas*) maupun simpan pesanan terlebih dahulu (*Bayar Nanti / Pending*).

### 2. 🖨️ Integrasi Printer Termal Bluetooth & Cash Drawer RJ11
- **Koneksi Langsung Tanpa Aplikasi Tambahan**: Terhubung langsung ke printer termal Bluetooth (seperti **Iware RPP02N**, ZJ-58, Panda, MPT-II, POS-58) melalui browser via **Web Bluetooth API**.
- **Auto Open Cash Drawer (RJ11)**: Otomatis mengirim sinyal ESC/POS (`ESC p`) untuk membuka laci uang (*cash drawer*) saat mencetak struk tagihan/bill (tidak memicu pembukaan laci saat mencetak struk antrean dapur).
- **Filter Layanan ESC/POS Cerdas**: Mendukung UUID layanan ESC/POS standar (`0x18F0`, `0xFFE0`, ISSC) dan mode pencarian luas.
- **Format Struk 58mm / 32 Kolom Presisi**: Struk terformat rapi dengan header toko, kontak Instagram (`IG: @pudanscoffee`), rincian pesanan, total, hingga pesan penutup.
- **Proteksi Buffer Transmisi**: Pengiriman data berbasis paket (*chunked writing*) untuk mencegah buffer overflow pada printer mini BLE.
- **Lembar Uji & Pengirim Teks Kustom**: Fasilitas cetak lembar tes diagnostik dan pengiriman teks format bebas ke printer.
- **Cadangan Cetak Browser**: Opsi cetak via dialog browser / PDF tetap tersedia kapan saja.

### 3. 📋 Manajemen Pesanan Berjalan & Struk Dapur (Kitchen Ticket)
- Mengelola antrean pesanan meja atau pelanggan yang belum melakukan pembayaran langsung.
- **Cetak Struk Antrean Dapur**: Mencetak tiket pesanan khusus ke dapur agar barista dan tim dapur mudah menyiapkan order tanpa mencantumkan rincian harga.
- Edit dan sesuaikan kuantiti atau menu pesanan yang sedang diproses.
- Konfirmasi pelunasan dengan verifikasi kasir dan otomatis membuka dialog struk siap cetak.

### 4. 📊 Dashboard Analitik & Monitor Penjualan
- **Metrik Utama**: Total omzet hari ini, 7 hari terakhir, bulan ini, jumlah transaksi, dan filter rincian harian.
- **Grafik Tren Penjualan Interaktif**: Visualisasi grafik garis dengan filter periode **7 Hari**, **30 Hari**, dan **Semua Hari** lengkap dengan horizontal scroll untuk meninjau hari-hari sebelumnya.
- **Kontribusi Kategori & Menu Terlaris**: Pemantauan performa penjualan berdasarkan kategori (Kopi, Non-Kopi, Makanan, Cemilan, Rokok, Games) serta peringkat produk favorit.

### 5. 💼 Mesin Pengeluaran & Omzet Bersih (Terproteksi Kata Sandi)
- Akses khusus pemilik/pengelola dengan otorisasi kata sandi untuk menjaga privasi data pengeluaran dan laba bersih agar tidak tampil di layar Monitor utama.
- **5 Kategori Pengeluaran**:
  - **Belanja**: Input daftar belanjaan per item (nama barang, qty/satuan, nominal dengan pemisah titik ribuan otomatis).
  - **Gaji Karyawan**: Input gaji multi-karyawan sekaligus (nama karyawan, posisi/shift, nominal gaji).
  - **Token**, **WiFi**, dan **PDAM**.
- **Pelacak Belanja Harian**: Kartu ringkasan belanja hari ini yang dapat diklik untuk memeriksa rincian item belanja dan melompat ke tanggal-tanggal sebelumnya.
- **Kalkulasi Omzet Bersih Bulanan**: Menghitung otomatis `Omzet Kasir POS - Total Pengeluaran` per bulan.

### 6. 📦 Katalog Menu & Manajemen Stok
- Pengelolaan daftar menu lengkap dengan kategori, harga, stok, dan status ketersediaan.
- Pemotongan stok otomatis saat transaksi dinyatakan lunas dengan indikator peringatan stok menipis dan habis.

### 7. 🧾 Riwayat Transaksi & Fitur Backfill
- Pencarian dan filter riwayat transaksi berdasarkan tanggal dan metode pembayaran, serta cetak ulang struk fisik kapan saja.
- Fitur **Backfill Transaksi** untuk pencatatan manual transaksi lampau dan pembatalan/pengembalian status dengan perlindungan kode verifikasi.

### 8. 📱 Optimalisasi Tampilan Tablet & Anti-Zoom Layar Sentuh
- Tata letak header dan navigasi responsif penuh untuk tampilan **Tablet**, **Mobile**, maupun **Desktop** tanpa terpotong.
- Penguncian zoom (*anti-pinch & anti-double-tap zoom*) agar pengoperasian kasir di layar sentuh tetap presisi tanpa ketidaksengajaan memperbesar halaman.

---

## 🛠️ Teknologi yang Digunakan

- **Frontend Framework**: React 19 & TypeScript
- **Styling**: Tailwind CSS (Desain kustom bertema warm coffee)
- **Build Tool**: Vite
- **Database Realtime**: Cloud Firestore
- **Hardware Communication**: Web Bluetooth API (ESC/POS Thermal Protocol & RJ11 Cash Drawer Kick)
- **Icons & UI Assets**: Lucide React

---

## 🚀 Panduan Menjalankan Aplikasi Secara Lokal

### Prasyarat
- **Node.js** (versi 18 ke atas disarankan)
- **NPM** atau **Yarn**
- Browser berbasis Chromium (Google Chrome / Microsoft Edge / Chrome Android) untuk memanfaatkan fitur Web Bluetooth.

### Langkah Instalasi

1. **Clone atau buka direktori proyek**:
   ```bash
   cd pudans-coffee-pos
   ```

2. **Pasang seluruh dependensi**:
   ```bash
   npm install
   ```

3. **Jalankan server pengembangan (Development Server)**:
   ```bash
   npm run dev
   ```
   Aplikasi akan berjalan secara lokal di `http://localhost:3000`.

4. **Build untuk Produksi**:
   ```bash
   npm run build
   ```

---

## 👨‍💻 Profil Pengembang

- **Pengembang**: **Rio Project X** (*RioProjectX*)
- **Proyek**: Pudan's Coffee POS Cashier System
- **Versi**: 1.0.0
- **Hak Cipta**: © 2026 Rio Project X. Seluruh hak cipta dilindungi undang-undang.
