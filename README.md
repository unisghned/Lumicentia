# Lumicentia

Website event Lumicentia. Frontend memakai HTML, CSS, JavaScript, dan GitHub Pages; Firebase hanya untuk autentikasi. Data pesanan, tiket, serta check-in disimpan di Google Spreadsheet melalui Google Apps Script. Midtrans menangani pembayaran.

## Login dan registrasi

- Jalankan situs melalui HTTP/HTTPS, bukan dengan membuka file HTML langsung.
- Di Firebase Console, aktifkan **Email/Password** dan **Google** pada Authentication > Sign-in method.
- Tambahkan domain hosting dan domain lokal di Authentication > Settings > Authorized domains.
- Firebase API key pada `js/firebase-config.js` adalah konfigurasi web publik. Jangan memasukkan service-account key atau secret ke file frontend.
- Jika Firestore rules lama pernah dipublikasikan, publikasikan `firestore.rules` yang terbaru agar koleksi tiket demo lama tidak dapat dibaca/ditulis lagi.

## Menyiapkan backend tiket

Backend belum bisa aktif sampai Spreadsheet, Apps Script, dan akun Midtrans dikonfigurasi oleh panitia. Jangan membuat Spreadsheet dapat diakses publik atau memberi akses edit kepada pembeli tiket; batasi akses edit hanya untuk pengelola tepercaya.

1. Buat project di [Google Apps Script](https://script.google.com/). Tambahkan isi `apps-script/Code.gs`, file HTML bernama `Bridge` dari `apps-script/Bridge.html`, dan isi manifest dari `apps-script/appsscript.json`. Bridge harus memakai versi terbaru dari repository agar komunikasi iframe dengan website berfungsi.
2. Pada **Project Settings**, aktifkan tampilan `appsscript.json`. Di **Script Properties**, isi:
   - `SPREADSHEET_ID`: ID pada tautan Spreadsheet yang kamu kirimkan. Simpan sebagai Script Property, jangan menaruhnya di JavaScript/frontend atau mengubah akses file menjadi publik.
   - `FIREBASE_WEB_API_KEY`: nilai `apiKey` dari `js/firebase-config.js`.
   - `TICKET_PRICE_IDR`: harga resmi tiket dalam rupiah, bilangan bulat tanpa pemisah.
   - `MIDTRANS_SERVER_KEY`: server key Midtrans, simpan hanya sebagai Script Property.
   - `MIDTRANS_CLIENT_KEY`: client key dari environment Midtrans yang sama.
   - `MIDTRANS_MODE`: `sandbox` untuk uji coba; ubah ke `production` hanya saat siap live.
   - `PANITIA_EMAILS`: Gmail panitia yang boleh memindai tiket, pisahkan dengan koma.
   - `WEB_ORIGINS`: origin website yang diizinkan, dipisahkan koma. Contoh: `https://unisghned.github.io,http://localhost:8765,http://127.0.0.1:8765`.
3. Jalankan `setupLumicentiaSheet()` sekali dari editor Apps Script dan setujui izin yang diminta. Fungsi ini menyiapkan tab `Tickets` beserta header; data lama tidak ditimpa jika header tidak sesuai.
4. Deploy sebagai **Web app**, pilih **Execute as: Me** dan akses **Anyone** agar halaman publik dapat menghubungi bridge serta Midtrans dapat mengirim notifikasi. Jika sudah pernah deploy, pilih **Deploy > Manage deployments > Edit > New version > Deploy** setelah mengubah file. Spreadsheet tetap privat; seluruh operasi memverifikasi token Firebase di server.
5. Salin URL deployment `/exec` dan isi `SCRIPT_URL` pada `js/ticket-api.js`. URL deployment bukan secret; jangan pernah menaruh `MIDTRANS_SERVER_KEY` di JavaScript.
6. Di dashboard Midtrans, setel URL notifikasi pembayaran ke URL web app `/exec`. Uji checkout dan callback dengan akun Sandbox sebelum mengubah `MIDTRANS_MODE` ke `production`.

Pembelian membuat pesanan `PENDING`. Tiket dan QR hanya diterbitkan setelah status pembayaran diverifikasi ke Midtrans. Email berisi QR dikirim oleh Apps Script; bila pengiriman gagal, pemilik tiket dapat meminta kirim ulang dari halaman Ticket atau Profil. Scanner di `scanner/index.html` memeriksa daftar email panitia di server dan menandai tiket sebagai `USED` secara terkunci agar QR tidak dapat dipakai dua kali.

Jika akses Google Workspace tidak mengizinkan Web app untuk **Anyone**, admin Workspace perlu mengubah kebijakan deployment. Jangan mengatasi pembatasan dengan membagikan Spreadsheet secara publik.

## Form kontak

Endpoint `api/send-contact.php` meneruskan pesan ke `lumicentia.event@gmail.com`. Agar pengiriman aktif:

- Deploy situs ke hosting yang menjalankan PHP 7 atau lebih baru; GitHub Pages tidak menjalankan PHP.
- Atur `LUMICENTIA_MAIL_FROM` di konfigurasi server ke alamat pengirim yang valid.
- Pastikan server memiliki layanan email keluar yang dikonfigurasi.

Kredensial email tidak disimpan di browser atau repository. Respons sukses berarti server menerima pesan untuk diteruskan; penerimaan akhir bergantung pada konfigurasi email dan kebijakan Gmail.
