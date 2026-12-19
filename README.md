# Lumicentia

Website event Lumicentia menggunakan HTML, CSS, JavaScript, Firebase, dan endpoint PHP.

## Login dan registrasi

- Jalankan situs melalui HTTP/HTTPS, bukan dengan membuka file HTML langsung. Untuk uji lokal, gunakan `http://localhost:8765`; halaman login dan registrasi otomatis mengalihkan `127.0.0.1` atau `::1` ke `localhost`.
- Di Firebase Console, aktifkan **Email/Password** dan **Google** pada Authentication > Sign-in method.
- Tambahkan domain yang dipakai (termasuk domain hosting dan domain lokal) di Authentication > Settings > Authorized domains. `localhost` dan `127.0.0.1` dihitung sebagai domain berbeda.
- Pastikan Firestore sudah dibuat dan `firestore.rules` sudah dipublikasikan untuk penyimpanan tiket dan scanner.

Aktivasi provider dan daftar domain adalah pengaturan Firebase Console; perubahan kode saja tidak dapat mengaktifkannya.

## Form kontak

Endpoint `api/send-contact.php` meneruskan pesan ke `lumicentia.event@gmail.com`. Agar pengiriman aktif:

- Deploy situs ke hosting yang menjalankan PHP 7 atau lebih baru; GitHub Pages tidak menjalankan PHP.
- Atur `LUMICENTIA_MAIL_FROM` di konfigurasi server ke alamat pengirim yang valid.
- Pastikan server memiliki layanan email keluar yang dikonfigurasi (misalnya SMTP melalui hosting).

Kredensial email tidak disimpan di browser atau repository. Respons sukses berarti server menerima pesan untuk diteruskan; penerimaan akhir tetap bergantung pada konfigurasi email dan kebijakan Gmail.
