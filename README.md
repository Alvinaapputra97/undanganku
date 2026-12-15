# Satu Moment

Platform undangan pernikahan digital bertema budaya Nusantara.

## Persyaratan

- Node.js 20.9 atau lebih baru
- pnpm 12
- Database PostgreSQL (direkomendasikan Neon)

## Setup

1. Instal dependensi:

   ```bash
   pnpm install
   ```

2. Salin environment (PowerShell):

   ```bash
   Copy-Item .env.example .env
   ```

3. Isi `DATABASE_URL` dengan connection string Neon/PostgreSQL. Untuk Neon,
   gunakan connection string dengan SSL (biasanya `?sslmode=require`).
   Isi juga `ADMIN_SESSION_SECRET` dengan nilai acak minimal 32 byte serta email
   dan password admin. Provider email dan DOKU dapat diatur
   setelah login di `/admin/pengaturan`; environment variable lama tetap
   digunakan sebagai fallback. Login pelanggan menggunakan email/password;
   pendaftaran wajib diverifikasi dengan OTP email dan nomor telepon/WhatsApp
   Indonesia berformat valid (dinormalisasi ke `+62`, tanpa verifikasi SMS).
   Login OTP dan reset password
   dapat dikirim melalui SMTP atau Brevo API.
   Penyimpanan media default memakai folder lokal `.local-media` untuk
   development. Pustaka musik bawaan kosong; admin dapat menambahkan track
   berlisensi atau pemilik undangan mengunggah musik sendiri.

   Asisten publik menggunakan Google Gemini dan hanya menerima pesan serta
   katalog tema/paket publik. Untuk mengaktifkannya, buat API key di Google AI
   Studio lalu simpan melalui **Admin → Pengaturan integrasi → Gemini AI**.
   Key disimpan terenkripsi. Alternatifnya, `GEMINI_API_KEY` dan `GEMINI_MODEL`
   dapat diatur sebagai environment variable server-side; model default
   `gemini-3.1-flash-lite`. Jangan gunakan key di variabel `NEXT_PUBLIC_*`,
   commit, atau bagikan melalui chat. Percakapan tidak disimpan oleh aplikasi
   dan request Gemini memakai `store: false`; tinjau kebijakan penggunaan data
   Google sesuai tier akun, terutama untuk tier gratis. Atur batas penggunaan
   pada project Google AI Studio.

   Untuk PostgreSQL lokal dengan Docker, `.env.example` sudah memakai URL
   development yang sesuai dengan konfigurasi Compose. Kredensial default
   tersebut hanya untuk development lokal; jangan gunakan di production.

4. Jalankan database lokal (lewati jika memakai Neon):

   ```bash
   
   docker compose up -d db mailpit
   ```

   Mailpit adalah server email open-source untuk development: SMTP tersedia di
   `localhost:1025` dan kotak masuk uji di `http://localhost:8025`. Email hanya
   ditangkap untuk pengujian dan tidak dikirim ke alamat eksternal.

   Untuk produksi, Anda dapat memasukkan provider email (SMTP atau Brevo) dan DOKU Checkout dari menu admin
   `/admin/pengaturan`. Kredensial disimpan terenkripsi di database.
   `ADMIN_SESSION_SECRET` wajib stabil dan minimal 32 byte karena menjadi kunci
   enkripsi; menggantinya akan membuat kredensial database yang sudah tersimpan
   tidak dapat didekripsi. Environment variable integrasi tetap menjadi fallback
   untuk konfigurasi lama atau saat database belum diatur. Jangan memakai
   Mailpit untuk pengiriman produksi.

   Di Vercel, gunakan Vercel Blob untuk media: buat Blob store dengan akses
   `Public`, lalu hubungkan store ke project dan environment aplikasi. Aplikasi
   menggunakan OIDC dan unggahan presigned; koneksi Blob menyediakan
   `BLOB_STORE_ID`, `VERCEL_OIDC_TOKEN`, dan `BLOB_WEBHOOK_PUBLIC_KEY` secara
   otomatis. Pilih **Vercel Blob** di `/admin/pengaturan`; Read-Write Token tidak
   diperlukan untuk OIDC. Untuk fallback non-OIDC, masukkan Read-Write Token di
   `/admin/pengaturan` atau set `BLOB_READ_WRITE_TOKEN` di environment. Token
   yang dimasukkan di admin disimpan terenkripsi. Untuk development lokal,
   sertakan environment **Development** pada koneksi store lalu jalankan
   `vercel env pull`. Untuk Cloudflare R2/AWS S3,
   pilih **S3-compatible**, isi endpoint, bucket, region, URL publik, dan access key.
   Bucket harus dapat dibaca publik serta mengizinkan CORS `POST` dari domain
   aplikasi. Penyimpanan Local hanya untuk development atau server dengan disk
   persisten; file Local tidak ikut terbawa ke deployment Vercel.
   Kredensial storage yang disimpan dari admin dienkripsi menggunakan
   `ADMIN_SESSION_SECRET`.
   Di server sendiri, `LOCAL_MEDIA_DIR` dapat diarahkan ke volume persisten.
   Mengganti provider tidak memindahkan media yang sudah tersimpan.

   Untuk memakai Brevo API melalui environment, verifikasi sender di akun Brevo
   lalu gunakan konfigurasi berikut di `.env.local` (lokal) atau environment
   deployment (production):

   ```env
   AUTH_EMAIL_PROVIDER="brevo"
   BREVO_API_KEY="YOUR_BREVO_API_KEY"
   BREVO_SENDER_EMAIL="noreply@your-verified-domain"
   BREVO_SENDER_NAME="Satu Moment"
   ```

   Atau pilih **Brevo API** di `/admin/pengaturan`, lalu isi API key, email sender
   terverifikasi, dan nama pengirim. API key yang disimpan di admin dienkripsi.
   Jangan masukkan API key asli ke `.env.example`, README, Git, atau chat.

5. Untuk PostgreSQL lokal baru, terapkan baseline Drizzle dan isi data awal:

   ```bash
   pnpm db:migrate
   pnpm db:seed
   pnpm db:seed:templates
   pnpm db:seed:adat-themes
   ```

   Database yang sudah berisi data dari Prisma jangan langsung menjalankan
   `pnpm db:migrate`: migration baseline Drizzle membuat seluruh tabel dan
   tidak boleh dijalankan ulang pada database tersebut. Verifikasi struktur
   database terhadap `src/lib/db/schema.ts`, lalu tandai baseline sebagai sudah
   diterapkan di tabel riwayat migration Drizzle sebelum memakai perintah migrate.
   Migration Prisma lama tetap tersimpan sebagai arsip, tetapi tidak lagi
   dijalankan aplikasi.

   Perintah `pnpm db:seed:templates` menambahkan 12 preset starter sebagai
   kategori terpisah tanpa mengubah tema atau paket yang sudah ada.
   Perintah `pnpm db:seed:adat-themes` menambahkan atau menyinkronkan 17 tema
   adat Nusantara ke database. Perintah ini aman dijalankan ulang dan tidak
   mengubah status aktif tema yang sudah diatur admin. Cover PNG-nya disimpan
   di `public/images/cover-adat/` dan URL cover ikut disinkronkan ke tema.

6. Buat akun administrator dari nilai `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di `.env`:

   ```bash
   pnpm db:admin
   ```

7. Jalankan aplikasi:

   ```bash
   pnpm dev
   ```

Buka `http://localhost:3000`.

Masuk ke `/admin/login` untuk mengelola tema, buku tamu, paket, dan integrasi.
Pengaturan email (Brevo API atau SMTP), DOKU Checkout, dan media tersedia di `/admin/pengaturan`.
Tema baru disimpan di PostgreSQL dan gambar mengikuti provider media yang
dipilih admin. Pada halaman buku tamu, buat
data undangan, daftarkan tamu, lalu buka QR personal untuk dibagikan atau
dipindai. Tautan QR mencatat check-in maksimal satu kali per tamu dan jumlah
kehadiran dapat mencakup pendamping sesuai batas yang ditetapkan.

Pelanggan mendaftar dengan email, kata sandi, dan OTP verifikasi di `/daftar`,
lalu masuk dengan email/password atau OTP di `/login`. Provider email harus
tersedia untuk pendaftaran, login OTP, dan reset password. Setelah masuk,
pelanggan memilih paket tamu
bulanan/tahunan setelah harga diatur admin di `/admin/plans`, lalu membayar
melalui DOKU Checkout. Simpan Client ID dan Secret Key DOKU di
`/admin/pengaturan` (ambil dari [DOKU Dashboard → Integrations → API Keys](https://developers.doku.com/get-started-with-doku-api/retrieve-payment-credential))
atau isi `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, dan
`DOKU_IS_PRODUCTION="false"` untuk sandbox. Production memerlukan kredensial
production, mode production aktif, dan `NEXT_PUBLIC_APP_URL` HTTPS. Daftarkan
URL notifikasi `https://<domain-aplikasi>/api/payments/doku` dan aktifkan
Expired Notification di DOKU Dashboard.
Status pembayaran hanya diaktifkan setelah notifikasi DOKU terverifikasi;
redirect pelanggan ke aplikasi tidak dianggap bukti pembayaran. Endpoint
Midtrans lama tetap tersedia untuk menyelesaikan notifikasi transaksi lama.
Pelanggan membuat dan mengatur undangan dari `/akun`.
Undangan publik tersedia di `/undangan/[slug]` hanya setelah diterbitkan;
halaman undangan itu read-only bagi tamu selain formulir RSVP. RSVP meminta
nama pilihan (termasuk nama samaran), status hadir/tidak hadir, dan ucapan/doa
opsional; ucapan tampil di bagian **Ucapan & Doa**. Tidak ada halaman Daftar RSVP
terpisah. Pemilik dapat membagikan QR buku tamu
umum dari menu tamu; tamu mengisi nama dan alamat di `/buku-tamu/[slug]`, lalu
entri hanya terlihat oleh pemilik dan admin. QR check-in per tamu tetap menjadi
tautan terpisah.
Setiap tema aktif juga memiliki tautan preview demo dari dashboard pelanggan.
Profil perusahaan tersedia di `/tentang-kami`. Admin dapat mencari pelanggan
dan memfilter paket aktif, menunggu pembayaran, atau tidak aktif di
`/admin/pelanggan`; status tersebut menunjukkan langganan, bukan aktivitas login.
Pelanggan yang dipindahkan ke trash tetap menyimpan riwayat undangan dan transaksi,
serta dapat dipulihkan dari filter Trash. Email pelanggan di Trash dapat digunakan
lagi untuk mendaftar; pemulihan akun lama tidak tersedia selama email tersebut
dipakai akun aktif lain.
Dashboard admin ada di `/admin`, dengan menu pelanggan, langganan, pembayaran,
undangan, tema, paket/harga, buku tamu, dan pengaturan integrasi. Harga paket dapat diberi diskon
persentase atau potongan nominal dengan jadwal mulai/akhir; total diskon
diterapkan otomatis saat membuat transaksi DOKU.

Untuk perubahan skema selanjutnya, ubah `src/lib/db/schema.ts`, buat migration
dengan `pnpm db:generate`, lalu terapkan dengan `pnpm db:migrate` (lokal) atau
`pnpm db:deploy` (production). `pnpm db:setup` hanya untuk PostgreSQL lokal baru.

## Editor dan preview undangan

1. Pilih tema di halaman utama, lalu klik **Lihat preview undangan**.
2. Dari halaman preview, klik **Isi data undangan**.
   Demo dapat beralih antara Original dan Premium. Tipe desain pada paket aktif
   menentukan tampilan editor dan undangan publik; admin mengaturnya di `/admin/plans`.
3. Isi data pasangan, acara, alamat dan URL Google Maps, kata pengantar sebelum
   undangan dibuka, URL musik audio, story of journey, beberapa rekening hadiah,
   foto cover, mempelai, prewedding, galeri, dan lainnya, serta pengaturan RSVP
   dan ucapan.
4. Preview editor berubah langsung saat isian diperbarui. Media tersimpan setelah
   unggahan berhasil; pengaturan undangan disimpan melalui tombol simpan, dan
   RSVP serta buku tamu publik dicatat ke database. Foto di sampul awal dan foto
   pasangan pada isi undangan dapat digeser dengan posisi tersimpan terpisah.
   Background cover dan prewedding dapat dihapus otomatis di browser sebelum
   hasilnya diunggah; foto sumber tidak dikirim ke layanan pemrosesan.

Preview tema dan undangan publik memakai renderer yang sama. Preset desain dan
palet starter ada di `src/lib/starter-templates.ts`; tema adat dari database
menyimpan kunci adat pada konfigurasi tema dan memakai motif serta palet dari
`src/app/adat-themes.css`.

## Perintah

- `pnpm dev` - menjalankan development server
- `pnpm build` - membuat production build
- `pnpm start` - menjalankan production build
- `pnpm lint` - menjalankan ESLint
- `pnpm db:generate` - membuat migration Drizzle dari schema
- `pnpm db:migrate` - menerapkan migration Drizzle
- `pnpm db:deploy` - menerapkan migration Drizzle di production
- `pnpm db:seed` - memasukkan kategori dan tema Nusantara awal
- `pnpm db:seed:adat-themes` - memasukkan atau menyinkronkan 17 tema adat
- `pnpm db:admin` - membuat atau memperbarui akun admin dari environment

`pnpm db:setup` menerapkan baseline dan mengisi tema awal untuk database lokal
baru. Database Prisma yang sudah ada harus di-baseline-kan terlebih dahulu;
jangan jalankan baseline pada database berisi data.
