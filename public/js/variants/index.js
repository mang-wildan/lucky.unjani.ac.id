export const VARIANTS = [
  {
    id: '1',
    key: 'bola',
    name: 'Kocok Bola',
    description: 'Drum kaca hijau dengan sembilan bola gading; satu bola emas jatuh ke nampan kuningan.',
    cta: 'Kocok',
    readyText: 'Tekan Kocok untuk mengundi.',
    busyText: 'Bola sedang dikocok…',
    revealText: 'Mengambil bola pemenang…',
    stageTitle: 'Mesin kocok bola undian',
    anticipateMs: 3000,
    revealMs: 1000
  },
  {
    id: '2',
    key: 'papan',
    name: 'Papan Putar',
    description: 'Papan split-flap hijau tua memutar huruf, lalu mengunci Unit Kerja dan hadiah.',
    cta: 'Jalankan',
    readyText: 'Tekan Jalankan untuk memutar papan.',
    busyText: 'Papan sedang berputar…',
    revealText: 'Mengunci hasil undian…',
    stageTitle: 'Papan split-flap undian',
    anticipateMs: 2300,
    revealMs: 1200
  },
  {
    id: '3',
    key: 'amplop',
    name: 'Amplop Bersegel',
    description: 'Sembilan amplop bersegel emas dikocok, satu terpilih, segelnya pecah, lalu surat hasil terbuka.',
    cta: 'Buka Amplop',
    readyText: 'Tekan Buka Amplop untuk memilih amplop.',
    busyText: 'Amplop sedang diacak…',
    revealText: 'Memecah segel dan membuka surat…',
    stageTitle: 'Amplop bersegel undian',
    anticipateMs: 2900,
    revealMs: 1600
  },
  {
    id: '4',
    key: 'kartu',
    name: 'Kartu Terpilih',
    description: 'Sembilan kartu hijau menumpuk, melebar, lalu dikocok lima lintasan dengan ayunan dan busur lebih lambat, berterbangan ke segala arah, dan satu kartu terpilih kembali ke tengah. Total sekitar 10 detik dengan tombol Jeda animasi.',
    cta: 'Tarik Kartu',
    readyText: 'Tekan Tarik Kartu untuk membuka dek.',
    busyText: 'Kartu melebar, dikocok lima lintasan, lalu berterbangan…',
    revealText: 'Kartu pilihan kembali dan terbuka…',
    stageTitle: 'Dek kartu undian',
    anticipateMs: 8700,
    revealMs: 1300,
    sound: true,
    pauseControl: true
  },
  {
    id: '5',
    key: 'marmer',
    name: 'Papan Marmer',
    description: 'Marmer emas meluncur di papan pegas, meninggalkan jejak menuju nampan kuningan.',
    cta: 'Jatuhkan',
    readyText: 'Tekan Jatuhkan untuk melepas marmer.',
    busyText: 'Marmer sedang meluncur…',
    revealText: 'Menandai jalur pemenang…',
    stageTitle: 'Papan marmer undian',
    anticipateMs: 2700,
    revealMs: 700
  },
  {
    id: '6',
    key: 'brankas',
    name: 'Brankas',
    description: 'Tiga dial berputar, pintu brankas terbuka, lalu plakat hasil muncul.',
    cta: 'Buka Brankas',
    readyText: 'Tekan Buka Brankas untuk mengundi.',
    busyText: 'Kombinasi sedang diputar…',
    revealText: 'Membuka pintu brankas…',
    stageTitle: 'Brankas kombinasi undian',
    anticipateMs: 2600,
    revealMs: 1200
  },
  {
    id: '7',
    key: 'tirai',
    name: 'Tirai Seremoni',
    description: 'Tirai beludru hijau membuka panggung dan menampilkan kartu hasil.',
    cta: 'Buka Tirai',
    readyText: 'Tekan Buka Tirai untuk mengundi.',
    busyText: 'Menunggu tirai dibuka…',
    revealText: 'Membuka tirai…',
    stageTitle: 'Tirai seremoni undian',
    anticipateMs: 2400,
    revealMs: 1400
  },
  {
    id: '8',
    key: 'nota',
    name: 'Nota Undian',
    description: 'Printer nota mencetak sertifikat krem, lalu menurunkan cap emas.',
    cta: 'Cetak',
    readyText: 'Tekan Cetak untuk memulai undian.',
    busyText: 'Kertas sedang dicetak…',
    revealText: 'Menurunkan cap…',
    stageTitle: 'Pencetak nota undian',
    anticipateMs: 2800,
    revealMs: 1200
  },
  {
    id: '9',
    key: 'tipografi',
    name: 'Tipografi Kinetik',
    description: 'Poster tiga kata UNDIAN, FAKULTAS, MOBIL; huruf menari lalu nama pemenang tersusun.',
    cta: 'Undi',
    readyText: 'Tekan Undi untuk memulai pertunjukan huruf.',
    busyText: 'Huruf-huruf sedang menari…',
    revealText: 'Mengunci nama pemenang…',
    stageTitle: 'Tipografi kinetik undian',
    anticipateMs: 2600,
    revealMs: 1500
  },
  {
    id: '10',
    key: 'domino',
    name: 'Domino',
    description: 'Sembilan domino hijau jatuh berantai dan membuka papan hasil berbingkai kuningan.',
    cta: 'Jatuhkan',
    readyText: 'Tekan Jatuhkan untuk memulai undian.',
    busyText: 'Domino sedang berjatuhan…',
    revealText: 'Membuka papan hasil…',
    stageTitle: 'Runtuhan domino undian',
    anticipateMs: 2500,
    revealMs: 1000
  },
  {
    id: '11',
    key: 'roda',
    name: 'Roda Undian',
    description: 'Roda emas-hijau satu layar: lampu marquee menyala, roda mengencang lalu berputar, penunjuk mengunci, dan plakat hasil naik.',
    cta: 'Putar',
    readyText: 'Tekan Putar untuk memutar roda.',
    busyText: 'Roda sedang berputar dan melambat…',
    revealText: 'Penunjuk mengunci hasil…',
    stageTitle: 'Roda undian kendaraan dinas',
    anticipateMs: 3600,
    revealMs: 1400,
    sound: true
  },
  {
    id: '12',
    key: 'roda-lambat',
    name: 'Roda Undian Lambat',
    description: 'Roda emas-hijau yang sama, tetapi berputar lebih lama sekitar 35 detik, makin melambat, lalu berhenti di penunjuk. Ada tombol Jeda untuk menghentikan sementara putaran.',
    cta: 'Putar',
    readyText: 'Tekan Putar untuk memutar roda lambat.',
    busyText: 'Roda berputar lambat dan makin melambat…',
    revealText: 'Penunjuk mengunci hasil…',
    stageTitle: 'Roda undian kendaraan dinas lambat',
    anticipateMs: 35000,
    revealMs: 1400,
    sound: true,
    pauseControl: true
  }
];

export const DEFAULT_VARIANT_ID = '1';
export const DEFAULT_VARIANT_KEY = 'bola';

export function findVariant(rawValue) {
  const value = String(rawValue ?? '').trim().toLowerCase();
  return VARIANTS.find((variant) => variant.id === value || variant.key === value) || null;
}

export function resolveVariant(rawValue) {
  return findVariant(rawValue) || VARIANTS.find((variant) => variant.id === DEFAULT_VARIANT_ID);
}
