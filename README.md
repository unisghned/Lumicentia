# Lumicentia

Website event Lumicentia menggunakan HTML, CSS, JavaScript, Firebase, dan endpoint PHP.

## Form kontak

Endpoint `api/send-contact.php` meneruskan pesan ke `lumicentia.event@gmail.com`. Agar pengiriman aktif:

- Deploy situs ke hosting yang menjalankan PHP 7 atau lebih baru; GitHub Pages tidak menjalankan PHP.
- Atur `LUMICENTIA_MAIL_FROM` di konfigurasi server ke alamat pengirim yang valid.
- Pastikan server memiliki layanan email keluar yang dikonfigurasi (misalnya SMTP melalui hosting).

Kredensial email tidak disimpan di browser atau repository. Respons sukses berarti server menerima pesan untuk diteruskan; penerimaan akhir tetap bergantung pada konfigurasi email dan kebijakan Gmail.
