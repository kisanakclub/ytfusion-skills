# YtFusion Skills

Skill opsional untuk agen AI yang mengoperasikan YtFusion. Paket ini terpisah
dari aplikasi dan dapat diperbarui sendiri.

The workflow instructions use the Agent Skills format. The agent should answer
in the user's language and use the tools available in its own environment.

Untuk pemeliharaan source/panduan, ikuti
[peta sinkronisasi skill](skills/ytfusion-operations/references/skill-maintenance.md).
Perubahan fitur yang relevan diperiksa bersama panduan dan gambar acuannya;
update repo, skill terpasang, dan penerapan executor/dashboard dicatat terpisah.

## YtFusion Operations

Menyiapkan instalasi baru dan menjalankan tugas upload video final dari Drive,
Regular Studio, serta Live dengan API atau tanpa API. Agen membaca alur aplikasi
yang sesuai tugasnya dan menyimpan penugasan pribadi tiap instance agar setup
dasar tidak diulang. Lihat [instruksi skill](skills/ytfusion-operations/SKILL.md)
dan [setup serta profil penugasan](skills/ytfusion-operations/references/setup.md).
Setup mencakup bukti bahwa perangkat bisa update sendiri dari sesi baru.
Untuk update Mac/Ubuntu/Debian dan perbaikan akses GitHub, gunakan
[panduan maintenance](skills/ytfusion-operations/references/maintenance.md)
dalam skill Operations yang sama. Akses SSH ke VPS dan akses repo dari VPS
diperiksa terpisah; pengiriman bundle saja belum membuktikan update mandiri.
Instalasi kosong mengikuti [panduan tambah channel dan koneksi Drive](skills/ytfusion-operations/references/accounts.md),
termasuk pemilihan metode login, impor koneksi, serta pemeriksaan hasilnya.
Untuk memeriksa akses Google per akun, mengunduh client OAuth atau memindahkan koneksi tersimpan, gunakan native
**Connections & backups** dan [panduan Connections](skills/ytfusion-operations/references/connections.md).
Di Muse, **Check now** memeriksa sesi YtFusion pada VM. Peta koneksi hanya
merangkum hasil cek Google yang masih baru. Pilih baris akun di Connections
untuk memeriksa akses secara langsung.
Jika perlu project sendiri, ikuti [panduan GCP, branding, dan publish](skills/ytfusion-operations/references/google-project.md).
Agen menyiapkan project/API, halaman publik, client, dan pemasangannya sesuai
tugas. Untuk halaman branding Muse baru, pilihan utama adalah **Firebase Hosting
Spark**, mengikuti pilot. Website yang sudah ditugaskan tetap dipakai; hosting
lain menjadi cadangan bila Firebase tidak memenuhi kebutuhan nyata. Hasil
publikasi Audience, branding dan verifikasi dicatat terpisah dari hosting.

Untuk Muse baru, wajib gunakan [mesin YtFusion native dengan UI Space](skills/ytfusion-operations/references/native-space.md).
Native memiliki koneksi, cache, antrean/jadwal, upload/receipt/cleanup serta
Analytics. Space menjadi UI pemberi tugas dan penampil hasil lewat penghubung
host privat yang didukung; tombol rutin tidak wajib melalui chat AI. Buktikan
sambungan native sebelum membangun UI, tanpa membuat sumber status kedua.
Setelah koneksi tersedia, buktikan juga satu operasi Google terbatas dari aksi
Space ke mesin native. Cache/terminal agen yang bekerja belum membuktikan
Refresh dari Space; penolakan host menjadi blocker yang perlu diselesaikan
sebelum membangun UI lengkap atau memilih mode lain.
Ikuti [kontrak arsitektur Muse baru](skills/ytfusion-operations/references/muse-contract.md#required-architecture-for-a-new-muse).
Agen tidak boleh membuat uploader, collector, store antrean atau status kedua.
Kendala host ditangani pada bridge/transport yang didukung; bila belum teratasi,
laporkan blocker tanpa mengganti arsitektur. Dokumen executor lama hanya untuk
menjaga instance lama sampai migrasi ditugaskan, bukan pilihan setup baru. Baca
[onboarding Muse](skills/ytfusion-operations/references/muse-onboarding.md) dan
[kontrak upload lengkap](skills/ytfusion-operations/references/upload-workflow.md).
Untuk setup atau perubahan executor/dashboard Muse, ikuti
[kontrak implementasi dan bukti penyelesaian](skills/ytfusion-operations/references/muse-contract.md).
Konektor dan binding host boleh disesuaikan; alur, default, status, batas request
dan struktur UI mengikuti source native. Hasil terpasang dan teruji dicatat
terpisah dari repo atau skill yang baru diperbarui.

## YtFusion Channel Analytics

Membaca channel yang sudah terhubung dan menyiapkan dashboard privat di Muse,
mengikuti **channel-stats**: tab Statistics dan Publishing, tabel, filter,
grafik, earnings/RPM serta riwayat/jadwal publikasi yang dapat dibaca.
Repo menyertakan [screenshot UI anonim dan peta source](skills/ytfusion-channel-analytics/references/ui-reference.md)
agar pengguna tidak perlu menyiapkan screenshot manual. CSS/tema diambil dari
checkout YtFusion yang ditugaskan sebagai input build; screenshot memeriksa
hasilnya. Repo skill tidak memelihara salinan CSS terpisah. Dashboard disimpan di
**Library** agar mudah dibuka lagi, dengan kartu UI di main chat. Side chat khusus
bisa digunakan bila diminta pengguna.
Memakai koneksi instance yang ada; tidak perlu mengulang setup
GCP atau menyalakan Mac untuk executor VM yang sudah terhubung.
Lihat [instruksi skill](skills/ytfusion-channel-analytics/SKILL.md).

```text
Pasang skill skills/ytfusion-channel-analytics dari repo ini dan verifikasi
discovery. Pakai skill itu untuk membuat dashboard privat Analytics channel
yang ditugaskan pada instance ini, mirip UI channel-stats. Simpan di Library
dan tampilkan kartu UI-nya di main chat agar mudah kubuka lagi. Pakai data nyata dan
koneksi yang ada, tunjukkan periode/cakupan dan waktu update, serta uji refresh.
Jangan mempublikasikan datanya atau membuat jadwal berulang.
```

Skill mencakup views, watch time, subscriber dan pendapatan yang memang dapat
diakses. Statistik total, data harian, data realtime dan angka yang belum tersedia
dibedakan. Ini panduan membangun dashboard dengan kemampuan host; memasang skill
saja belum berarti artifact dan refresh API-nya sudah berjalan.

## YtFusion Upload Workspace

Untuk melihat video di Drive dan menyiapkan antrean secara visual, pasang
[Upload Workspace](skills/ytfusion-upload-workspace/SKILL.md). Satu Space privat
berurutan **Upload Queues → Drive Inbox → History**, memakai source native
serta [screenshot anonim bawaan](skills/ytfusion-upload-workspace/references/ui-reference.md).
Operations tetap mengatur akun dan kontrak upload/finishing/receipt/cleanup.
Workspace memakai CSS/template native dari checkout yang sama, dengan kelas
komponen yang sesuai dan pemeriksaan visual; sumber CSS tetap di YtFusion.
Struktur renderer native terbaru juga menjadi acuan. Draft tampil **Prepared**,
sedangkan **Queued** memerlukan penerimaan executor. Untuk antrean operasional,
adapter harus memakai store yang sama, memeriksa sumber/receipt terbaru sebelum
eksekusi, dan mengembalikan progress/hasil; dry-run saja adalah tahap persiapan.

```text
Pasang skills/ytfusion-upload-workspace dan verifikasi discovery. Gunakan untuk
membuat atau memperbarui satu Space privat YT Upload di Library dengan urutan
Upload Queues → Drive Inbox → History. Baca
skills/ytfusion-operations/references/muse-contract.md; sesuaikan konektor/binding
host dengan tetap mempertahankan alur, default, status dan batas request native.
Buka gambar rujukan skill dan baca source native terbaru. Pakai
koneksi/penugasan yang sudah ada; tampilkan metadata dan riwayat nyata. Buktikan
antrean channel dan pilihan banyak video mengikuti alur native, dengan review
pola hari/jam serta preview tanggal sekali untuk satu antrean. Metadata dan
default dari paket dipakai ulang; editor per video untuk perubahan bila perlu.
Target terverifikasi, pengaturan dan jadwal sesuai mode tersimpan, bertahan
setelah reload, dan dibaca executor lewat dry-run tanpa mengeksekusi job.
Untuk refresh Inbox yang ditugaskan, buktikan klik → collector → commit data
Inbox/History → viewer yang tetap terbuka; acknowledgment atau task done saja
bukan bukti data baru. Untuk tugas visual saja gunakan cache/fixture dan tandai
pengambilan data asli belum diuji. Simpan bukti penyelesaian sesuai kontrak.
Pertahankan pilot private yang ada tanpa menjadikannya default tugas produksi.
Sediakan tindak lanjut
melalui Muse yang benar-benar didukung; pisahkan status draft dari hasil dan
waktu validasi. Jangan upload,
mengubah Drive, membuat jadwal berulang, menyalakan native, atau mengubah izin
eksekusi sebagai bagian pembuatan UI ini. Tampilkan kartu Space di chat ini.
```

UI persisten, sambungan worker dan upload nyata adalah tiga bukti terpisah.
Skill berisi panduan, capture helper dan [adapter acuan native Space](skills/ytfusion-operations/assets/native-space-reference/README.md), bukan server/executor siap produksi.
Tombol operasional mengikuti kemampuan yang benar-benar dipasang pada instance;
draft dan pengaturan tanggal tidak otomatis mengizinkan upload.

## Mulai di Muse

Di YtFusion Private, buka **Extra Features → Agent Setup → Muse**.
Pilih **New setup** untuk instalasi pertama atau **Existing Muse** untuk
mengelola instalasi yang sudah ada tanpa mengisi ulang data channel.

| Kebutuhan | Tempat dan tindakan |
| --- | --- |
| Cek koneksi saat ini | Di akun Muse tujuan, buka **Quick Actions → System Status → Sign-in & session → Check now**. Halaman lokal YtFusion hanya menampilkan panduan dan contoh. |
| Login ulang | Saat muncul **Sign in required**, pilih **Sign in again**. Jika tombol tidak tersedia, gunakan **Copy sign-in request** dan ikuti [panduan login ulang](skills/ytfusion-operations/references/muse-relogin.md). |
| Tetap masuk tanpa jadwal | Di **Sign-in & session**, tinjau **Renew on use** saat sesi masih valid. Setelah aktif, **Trust this Muse** dapat memulihkan sesi yang habis pada instalasi yang sama. Kedua izin perlu persetujuan terpisah dan berakhir bersamaan, maksimal 90 hari sejak persetujuan awal. |
| Cek layanan dan sesi YtFusion di VM setiap hari | Di **Sign-in & session → Advanced settings**, lihat [Daily check](skills/ytfusion-operations/assets/native-space-reference/health/README.md#enable-or-cancel-one-daily-run). Muse menawarkan **00:00 WIB** (Asia/Jakarta) jika jadwal dipastikan kosong dan kamu belum memilih jam lain. Jika statusnya **Not verified**, periksa **Scheduled tasks** di Muse dulu. |
| Mengelola akun atau aplikasi | Buka **Existing Muse**. Pilih **Add channel**, **Reconnect Google**, **Update YtFusion & skills** atau **Troubleshooting**. Gunakan Muse Desktop di Mac untuk perubahan akun Google. |

Jika persetujuan langsung belum tersedia, gunakan **Copy session request**
di Muse atau **Existing Muse → Sign-in & session → Renewal**
di YtFusion. Tempel permintaan di chat privat Muse pada akun yang sama.
Menyalin permintaan tidak mengirim pesan atau memberikan izin. Setelah
persetujuan, periksa **Renew on use** dan **Permission until** di Muse.
**Last renewal** menunjukkan perpanjangan yang benar-benar berhasil.
Jangan kirim kata sandi melalui chat.

Untuk meninjau jadwal, gunakan **Existing Muse → Sign-in & session → Daily check
→ Copy schedule request**. **Daily check** bisa memakai kuota Muse dan hanya
bisa memperpanjang sesi yang masih berlaku. Lihat hasil dan waktu eksekusi di
Muse untuk memastikan tugas berjalan. Untuk menghemat kuota, pilih **Renew
on use** tanpa tugas harian.

**Telegram di Muse Private bersifat opsional.** Ikuti
[panduan koneksi dan notifikasi](skills/ytfusion-operations/references/muse-telegram.md).
Di Space **YT Upload** privat, pemilik bisa menekan ikon pesawat kertas
untuk [melihat status notifikasi dan ringkasan pengiriman](skills/ytfusion-operations/references/muse-telegram.md#read-status-in-the-yt-upload-space).
Tampilan ini hanya untuk membaca. Pengaturan tetap di aplikasi Private.
Gunakan koneksi yang sudah tersimpan. Untuk VM kosong yang disetujui, gunakan
kredensial host atau paket terenkripsi khusus VM tersebut. Pemasangan awal
mengaktifkan **Startup**. Untuk menerima notifikasi upload, tentukan VM,
cakupan channel serta pilihan **Uploaded** dan **Scheduled**. Pesan dikirim
setelah YouTube menerima video dan ID-nya tercatat. Pengingat **Publish Mode**
mengikuti waktu mulai upload, sedangkan **Schedule Mode** mengikuti jadwal
tayang. Periksa pilihan berbagi IP publik secara terpisah. Tetap verifikasi
riwayat Drive untuk paket yang diunggah. Cek penayangan bila diminta.

Copas perintah berikut ke chat **Muse Desktop** pada akun yang akan disetup. Ganti tugas awal bila instance ditujukan
untuk Regular/Live. Akun, project, channel, sumber dan jadwal ditentukan dari
penugasan instance itu; tidak ada data pilot yang perlu disalin.

Di **New setup**, periksa persyaratan, isi akun dan pilih preferensi lalu
salin instruksi ke Muse Desktop. Setup awal, tambah channel, koneksi ulang Drive
dan pengaturan GCP/Firebase memakai Muse Desktop pada akun yang sama, dengan
Computer Control dan transfer file perangkat siap. Pengguna menjalankan perintah
Terminal ketika diminta. Analytics dan YT Upload harian bisa lewat browser.
Pengguna menyiapkan akses repository dan akun Google;
Muse menuntun login/persetujuan serta menjalankan langkah teknisnya. Tidak perlu
agent pendamping atau screenshot manual. Bila belum membuka aplikasi, gunakan:

```text
Siapkan instance Muse ini melalui Muse Desktop pada akun yang sama. Periksa
perangkat Mac online, Computer Control dan transfer file privat sebelum login
Google. Jika belum siap, simpan checkpoint/task yang sama dan beri petunjuk
membuka Muse Desktop. Pengguna menjalankan receiver di Terminal ketika diminta.
Ambil atau gunakan checkout
https://github.com/kisanakclub/ytfusion-skills dan baca
skills/ytfusion-operations/SKILL.md lalu references/muse-onboarding.md sebagai
runbook utama. Ikuti tahap dan bukti penyelesaiannya, termasuk pre-clone access
di references/setup.md sebelum mengambil source privat
https://github.com/kisanakclub/Yt_FusionX. Periksa transport sebelum membuat key
atau memilih login; siapkan akses privat yang didukung dan jelaskan scope-nya.
Jangan meminta token/password/kode OAuth di chat atau mengandalkan agent lain.
Setelah nama perangkat tersimpan, ikuti references/muse-telegram.md bila
Telegram Private ditugaskan. Pakai koneksi tersimpan. Aktifkan hanya pilihan
yang diminta untuk VM ini, termasuk Startup atau notifikasi YT Upload saat
video diterima. Periksa cakupan channel dan isi pesan sebelum mengaktifkannya.
Pertahankan pilihan lain. Laporkan koneksi, sakelar dan pengiriman secara
terpisah. Lewati langkah ini bila tidak ditugaskan. Jangan kirim pesan contoh.

Periksa instalasi sebelum menyiapkan akun. Jika instalasi sudah ada tanpa
tugas setup yang sedang dilanjutkan, cukup tinjau bukti dan laporkan hasilnya.
Pada setup baru, setelah layanan dan login terverifikasi, pasang Quick Actions
dan tampilkan progres di System Status → Setup Assistant. Siapkan Drive,
channel YouTube, upload video final dan Channel Analytics bersama,
dengan execution_mode native_app dan tiga Space privat lain memakai kit/aset native:
YT Upload, Channel Analytics, Connections. Connections memakai halaman native
/connections untuk unduh client JSON/cadangan melalui transport privat yang diuji
dengan file sintetis. Channel baru memakai muse_channel.py di VM, receiver
callback Mac dan pengiriman privat sesuai runbook. Jika perangkat atau transfer
belum siap, lanjutkan task yang sama dari Muse Desktop setelah koneksinya pulih.
Di Quick Actions, siapkan command receiver resmi siap salin untuk Terminal Mac,
kolom alamat receiver pada task yang sama, lalu lanjutkan consent Google.
Ikuti references/muse-relogin.md dan assets/native-space-reference/health/README.md
untuk pemeriksaan Mac dan status YtFusion di keempat Space. Pertahankan
pengaturan yang ada. Sesudah login tawarkan Renew on use tanpa jadwal dan
jelaskan Trust this Muse dengan persetujuan terpisah. Jika jadwal dipastikan
kosong dan pemilik belum memilih waktu lain, tawarkan Daily check layanan dan
sesi YtFusion di VM setiap hari pukul 00:00 WIB (Asia/Jakarta) sebagai alternatif.
Minta persetujuan khusus untuk jam, zona waktu, kuota Muse dan izin 90 hari
untuk memperpanjang sesi yang masih berlaku. Semua opsi boleh dilewati. Jangan
membuat jadwal jika statusnya belum diketahui. Bedakan jadwal yang tersimpan
dari hasil pemeriksaan yang sudah berjalan.
Pasang skill terkait dan verifikasi discovery. Kumpulkan sekali data yang belum
ada: akses GitHub, pemilik GCP/profil browser, channel, Drive/sumber dan branding.
Akun boleh berbeda; jangan menebak akun atau memakai data pilot. Buat project
baru kecuali ditugaskan yang sudah ada. Ikuti runbook API, Firebase branding,
publication dan combined consent termasuk monetary, serta aturan login/izin host.

Preferensi job nanti: satu upload bersamaan, private, Asia/Jakarta, tanpa jadwal.
Setelah finishing/receipt Drive terverifikasi, hapus hanya staging milik job di
VM; pertahankan video/metadata/thumbnail Drive. Jangan jalankan cleanup sekarang.
Simpan assignment dan bukti secara privat. Periksa memory/checkpoint yang sudah
ada; bedakan panduan, pilihan user, fakta host dan coaching dari chat. Instance
berbantuan bukan bukti setup bersih. Jangan mengedit/push source atau repo skill.

Laporkan progres di main chat sejak mulai, setiap fase selesai, saat menunggu
user dan setelah dilanjutkan. Ikuti empat fase runbook: Source dan skill,
Fondasi native, Google dan tiga Space, QC operator. Setiap fase yang benar-benar
selesai bernilai 25%, sehingga progres setup terverifikasi 0/25/50/75/100%.
Sebut fase aktif, hasil terakhir, langkah berikutnya dan tindakan user bila
diperlukan beserta kartu/tautan yang tepat. Jika tidak perlu aksi user, lanjutkan
tanpa menunggu pesan lanjut. Simpan checkpoint; angka 100% hanya untuk lingkup
setup yang lolos QC, dengan batas uji live dicatat terpisah.

Lanjutkan setup yang diizinkan; bila terblokir jelaskan tahap dan tindakan user
terkecil. Uji kontrol ketiga Space sampai hasil native dan viewer, tanpa backend
atau status kedua. Laporkan tahap yang belum terbukti. Jangan upload, publish,
Live, generate/render, hapus data, aktifkan billing atau jadwal berulang sebelum
penugasan tersendiri.
```

Repo aplikasi Private memerlukan akses GitHub yang sesuai; skill tidak memberikan
akses akun atau repo tersebut. Login/2FA dilakukan melalui UI yang didukung.
Untuk instance yang sudah disiapkan cukup beri tugas, misalnya:

```text
Lanjutkan sesuai profil instance ini. Ambil paket yang kutugaskan dari Drive,
upload ke channel tujuan sebagai Private tanpa jadwal, dan selesaikan seluruh
workflow termasuk riwayat Drive serta cleanup lokal yang sudah disepakati.
```

Untuk penugasan lain:

```text
Instance ini khusus Live tanpa API dari video final di Drive. Gunakan profil
yang sudah ada, baca referensi Live, dan siapkan sumber/encoder. Jangan mulai
siaran sebelum kutugaskan. Tanyakan hanya informasi yang belum tersedia.
```

Menyalin skill bukan pelatihan model dan clone saja tidak mengaktifkan discovery.
Gunakan dukungan skill/memori host, simpan assignment privat, serta verifikasi
hasil pada instance yang sebenarnya. Pemasangan seluruh aplikasi, Regular Studio,
render dan Live belum dibuktikan hanya oleh pilot upload.

## HDS Home Production

Membantu membuat Master baru, menyiapkan channel dan stok, mengkurasi referensi,
membagi koleksi, serta menjalankan atau melanjutkan produksi melalui HDS.
Lihat [kemampuan dan contoh perintah](skills/hds-home-production/references/capabilities.md).

## Motion Loop

[Motion Loop](skills/motion-loop/SKILL.md) membuat animasi MP4 dari gambar lokal.
Pilih durasi, tempo, gerakan tokoh, kedipan, napas dan apakah titik akhir harus
menyambung ke awal. Untuk gambar baru, gerak wajah memerlukan penandaan sesuai
posisi mata dan tubuh. Agen dapat menyiapkannya dari gambar yang diberikan.
Simpan gambar dan penandaan pribadi di luar repo.

    Pakai $motion-loop untuk gambar ini. Buat loop 20 detik, gerak 0.7×,
    napas halus dan kedip otomatis jika mata terbuka. Buat juga contoh
    2 menit dengan enam pengulangan tanpa encode ulang.

Skill opsional ini membutuhkan Python 3.9+, compiler C++17 dan FFmpeg dengan
libx264 serta ffprobe. MP4 tanpa audio cocok untuk visual terpisah di Regular
atau Live dengan API. Lihat [panduan pengulangan](skills/motion-loop/references/stream-copy.md)
untuk mengecek sambungan, audio dan durasi. Render lokal tidak menjalankan
upload atau siaran.

## YtFusion Domain and VPS

Memeriksa domain dan koneksi VPS, memasang HTTPS, serta memindahkan alamat
dashboard melalui **YouTube API Setup** dan **Server Transfer** di instalasi
YtFusion. Lihat [instruksi skill](skills/ytfusion-domain-vps/SKILL.md).

    Pakai $ytfusion-domain-vps untuk cek HTTPS dan koneksi Server Transfer VPS saya.
    Cek status saja.

## Pasang

Untuk Codex yang menyediakan skill-installer, gunakan permintaan:

    Gunakan skill-installer untuk memasang skill dari
    https://github.com/kisanakclub/ytfusion-skills/tree/main/skills/hds-home-production

    Gunakan skill-installer untuk memasang skill dari
    https://github.com/kisanakclub/ytfusion-skills/tree/main/skills/ytfusion-domain-vps

    Gunakan skill-installer untuk memasang skill dari
    https://github.com/kisanakclub/ytfusion-skills/tree/main/skills/ytfusion-operations

    Gunakan skill-installer untuk memasang skill dari
    https://github.com/kisanakclub/ytfusion-skills/tree/main/skills/ytfusion-channel-analytics

    Gunakan skill-installer untuk memasang skill dari
    https://github.com/kisanakclub/ytfusion-skills/tree/main/skills/motion-loop

Untuk agen lain yang mendukung Agent Skills, pasang folder
skill yang ingin dipakai pada lokasi yang didukung agen tersebut.
Cara pemasangan dan akses alat mengikuti dokumentasi agen masing-masing.
Menyalin folder sumber ke lokasi biasa belum membuatnya otomatis aktif.

Paket ini berisi instruksi, alat bantu dan aset sesuai fungsi tiap skill. Mengambil paket ini
saja tidak memasang YtFusion. Perintah **Mulai di Muse** meminta agen melakukan
penyiapan sesuai jalur eksekusi yang dipilih. Paket skill tidak membuat koneksi agen ke
komputer dan tidak menambahkan provider ke edisi yang tidak menyediakannya.

## Mulai

    Pakai HDS Home Production. Jelaskan kemampuan yang tersedia pada device ini.

Atau langsung beri tugas:

    Buat Master baru untuk 12 channel berbahasa Spanyol, masing-masing 50 judul.
    Siapkan sampai setup saja. Gunakan referensi yang cocok jika tersedia.

    Lanjutkan koleksi yang saya pilih sampai gambar dan thumbnail selesai.
    Pertahankan hasil yang sudah valid.

Agen memerlukan akses yang sesuai ke instalasi HDS dan koleksi yang dikerjakan.
HDS Master tidak wajib tersedia pada device pelaksana: koleksi produksi yang
mandiri dapat dikerjakan tanpa membawa seluruh bank Master.

## Private dan Shared

Prosedur skill dapat dipakai dengan kedua edisi, sesuai fitur yang tersedia.
Provider, preset dan target produksi mengikuti instalasi serta pilihan pengguna.
Skill tidak membawa engine Private dan tidak mengganti provider diam-diam.

## Data pengguna

Master pribadi, stok judul, gambar referensi, Batch, hasil produksi, profil
penugasan instance, catatan channel/Drive, dan kredensial disimpan terpisah dari
repo ini. Master starter dapat menjadi paket pendamping opsional; versi awal ini
tidak menyertakan starter atau media pihak ketiga.

## Verifikasi pengembangan

    python3 -m unittest discover -s tests -v

Tes menggunakan pustaka standar Python 3.9 atau lebih baru. Tes render Motion Loop
memerlukan compiler dan FFmpeg seperti di atas. Pemeriksaan
diagnostik tidak membuktikan readiness native atau kualitas hasil produksi.
Pengujian lintas agen, lintas edisi dan antar-device dicatat terpisah di
[catatan kompatibilitas](skills/hds-home-production/references/compatibility.md).
