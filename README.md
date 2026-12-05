# FSM Simulator

Aplikasi web simulator Finite State Machine (DFA, NFA, ε-NFA) untuk tugas mata kuliah
**Teori Bahasa dan Otomata**. Terinspirasi dari [FSM Simulator](https://ivanzuzak.info/noam/webapps/fsm_simulator/) karya Ivan Zuzak.
Kode ditulis dengan HTML, CSS, dan JavaScript murni tanpa library eksternal.

## Fitur
- Input definisi mesin berbasis teks (state, state awal, final state, alfabet, transisi)
- Deteksi jenis mesin: DFA, DFA parsial, NFA, ε-NFA
- Diagram state SVG yang state-nya bisa diseret, serta tabel transisi
- Simulasi: Start/Reset, Step Forward, Step Backward, Run All
- Highlight state dan transisi aktif, riwayat langkah, status ACCEPTED/REJECTED
- Pesan kesalahan jika definisi atau string input tidak valid

## Menjalankan
Buka `index.html` di browser. Pengujian logika: `node test.js`.

## Format definisi

```
#states
q0
q1
q2
#initial
q0
#accepting
q2
#alphabet
a
b
#transitions
q0:a>q0,q1
q0:b>q0
q1:b>q2
```

Epsilon ditulis `$` atau `ε`.

## Struktur file
| File | Isi |
|---|---|
| `index.html`, `style.css` | Tampilan |
| `fsm.js` | Parser, ε-closure, dan simulasi |
| `diagram.js` | Penggambaran diagram state |
| `app.js` | Interaksi antarmuka |
| `test.js` | Pengujian otomatis |

## Cara kerja
Simulator menyimpan **himpunan state aktif**. Awalnya berisi ε-closure(state awal).
Untuk setiap simbol, himpunan baru = ε-closure(gabungan δ(q, simbol) untuk semua q aktif).
String diterima jika himpunan terakhir memuat minimal satu final state.

## Deploy ke GitHub Pages
1. Buat repository baru di GitHub, lalu unggah semua file ini (`index.html` di folder utama).
2. Buka **Settings → Pages**.
3. Pada **Source** pilih *Deploy from a branch*, branch `main`, folder `/ (root)`, lalu **Save**.
4. Tunggu beberapa menit. Alamatnya: `https://<username>.github.io/<nama-repo>/`
