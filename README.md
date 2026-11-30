# Nusantara Wedding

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
   Isi juga `ADMIN_SESSION_SECRET` dengan nilai acak minimal 32 byte, email dan
   password admin, kredensial Cloudinary (`CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), konfigurasi SMTP, dan
   Midtrans (`MIDTRANS_SERVER_KEY`). Login pelanggan menggunakan email/password;
   pendaftaran wajib diverifikasi dengan OTP email. Login OTP dan reset password
   juga dikirim lewat SMTP.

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

   Untuk produksi, isi `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
   `SMTP_PASSWORD`, dan `AUTH_EMAIL_FROM` dengan kredensial server SMTP yang
   dapat mengirim email internet. Anda dapat memakai SMTP open-source yang
   di-host sendiri seperti Postal pada VPS, tetapi perlu menyiapkan domain,
   SPF, DKIM, DMARC, dan reputasi IP agar OTP dapat diterima dengan baik.
   Jangan memakai Mailpit untuk pengiriman produksi.

   Untuk Resend SMTP, verifikasi domain terlebih dahulu dan gunakan konfigurasi
   berikut di `.env.local` (lokal) atau environment deployment (production):

   ```env
   SMTP_HOST="smtp.resend.com"
   SMTP_PORT="465"
   SMTP_SECURE="true"
   SMTP_USER="resend"
   SMTP_PASSWORD="YOUR_RESEND_API_KEY"
   AUTH_EMAIL_FROM="Nusantara Wedding <noreply@your-verified-domain>"
   ```

   Jangan masukkan API key asli ke `.env.example`, README, Git, atau chat.

5. Untuk PostgreSQL lokal baru, terapkan migration dan isi tema awal:

   ```bash
   pnpm db:setup
   ```

   Untuk Neon, terapkan migration yang sudah ada dan isi tema awal:

   ```bash
   pnpm db:deploy
   pnpm db:seed
   ```

6. Buat akun administrator dari nilai `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di `.env`:

   ```bash
   pnpm db:admin
   ```

7. Jalankan aplikasi:

   ```bash
   pnpm dev
   ```

Buka `http://localhost:3000`.

Masuk ke `/admin/login` untuk mengelola tema dan buku tamu. Tema baru disimpan
di PostgreSQL dan gambar diunggah ke Cloudinary. Pada halaman buku tamu, buat
data undangan, daftarkan tamu, lalu buka QR personal untuk dibagikan atau
dipindai. Tautan QR mencatat check-in maksimal satu kali per tamu dan jumlah
kehadiran dapat mencakup pendamping sesuai batas yang ditetapkan.

Pelanggan mendaftar dengan email, kata sandi, dan OTP verifikasi di `/daftar`,
lalu masuk dengan email/password atau OTP di `/login`. SMTP harus tersedia untuk
pendaftaran, login OTP, dan reset password. Setelah masuk,
pelanggan memilih paket tamu
bulanan/tahunan setelah harga diatur admin di `/admin/plans`, lalu membayar
melalui Midtrans Snap. Untuk Sandbox gunakan Server Key Sandbox dan
`MIDTRANS_IS_PRODUCTION="false"`; production memerlukan kredensial production
serta `NEXT_PUBLIC_APP_URL` HTTPS. Atur URL notifikasi Midtrans ke
`/api/payments/midtrans`. Pelanggan membuat dan mengatur undangan dari `/akun`.
Undangan publik tersedia di `/undangan/[slug]` hanya setelah diterbitkan;
halaman itu read-only bagi tamu. QR check-in admin adalah tautan terpisah.
Setiap tema aktif juga memiliki tautan preview demo dari dashboard pelanggan.
Profil perusahaan tersedia di `/tentang-kami`. Admin dapat mencari pelanggan
dan memfilter paket aktif, menunggu pembayaran, atau tidak aktif di
`/admin/pelanggan`; status tersebut menunjukkan langganan, bukan aktivitas login.
Dashboard admin ada di `/admin`, dengan menu pelanggan, langganan, pembayaran,
undangan, tema, paket/harga dan buku tamu. Harga paket dapat diberi diskon
persentase atau potongan nominal dengan jadwal mulai/akhir; total diskon
diterapkan otomatis saat membuat transaksi Midtrans.

Untuk perubahan skema selanjutnya, tambahkan migration lalu gunakan
`pnpm db:deploy` pada Neon. `pnpm db:setup` ditujukan untuk database lokal
development.

## Editor dan preview undangan

1. Pilih tema di halaman utama, lalu klik **Lihat preview undangan**.
2. Dari halaman preview, klik **Isi data undangan**.
3. Isi data pasangan, acara, alamat dan URL Google Maps, kata pengantar sebelum
   undangan dibuka, URL musik audio, story of journey, beberapa rekening hadiah,
   foto cover/galeri, serta pengaturan RSVP dan ucapan.
4. Preview editor berubah langsung saat isian diperbarui. Unggahan gambar saat
   ini hanya tampil lokal di browser; form dan RSVP belum disimpan ke database.

## Perintah

- `pnpm dev` - menjalankan development server
- `pnpm build` - membuat production build
- `pnpm start` - menjalankan production build
- `pnpm lint` - menjalankan ESLint
- `pnpm db:generate` - membuat Prisma Client
- `pnpm db:migrate` - membuat dan menjalankan migration development
- `pnpm db:deploy` - menjalankan migration yang sudah dibuat
- `pnpm db:seed` - memasukkan kategori dan tema Nusantara awal
- `pnpm db:admin` - membuat atau memperbarui akun admin dari environment

`pnpm db:setup` menerapkan migration development dan mengisi tema awal. Untuk
database baru/produksi, gunakan `pnpm db:deploy` lalu `pnpm db:seed`.
