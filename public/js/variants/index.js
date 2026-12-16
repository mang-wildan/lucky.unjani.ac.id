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
    description: 'Kipas amplop gading bersegel emas; satu amplop terbuka dan menarik keluar kartu hasil.',
    cta: 'Buka Amplop',
    readyText: 'Tekan Buka Amplop untuk mengundi.',
    busyText: 'Amplop sedang diacak…',
    revealText: 'Membuka segel…',
    stageTitle: 'Amplop bersegel undian',
    anticipateMs: 2500,
    revealMs: 1300
  },
  {
    id: '4',
    key: 'kartu',
    name: 'Kartu Terpilih',
    description: 'Dek kartu hijau berbalik 3D untuk memperlihatkan kartu Unit Kerja dan hadiah.',
    cta: 'Tarik Kartu',
    readyText: 'Tekan Tarik Kartu untuk mengundi.',
    busyText: 'Kartu sedang dikocok…',
    revealText: 'Membalik kartu…',
    stageTitle: 'Dek kartu undian',
    anticipateMs: 2200,
    revealMs: 1000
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
    description: 'Kata MOBIL raksasa bergerak, lalu nama fakultas tampil sebagai tipografi.',
    cta: 'Undi',
    readyText: 'Tekan Undi untuk memulai.',
    busyText: 'Kata-kata sedang bergerak…',
    revealText: 'Mengunci nama pemenang…',
    stageTitle: 'Tipografi kinetik undian',
    anticipateMs: 2200,
    revealMs: 900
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
    description: 'Roda undian klasik dengan segmen MOBIL, penunjuk emas, dan putaran yang melambat mulus.',
    cta: 'Putar',
    readyText: 'Tekan Putar untuk memutar roda.',
    busyText: 'Roda sedang berputar…',
    revealText: 'Mengunci hasil undian…',
    stageTitle: 'Roda undian hadiah',
    anticipateMs: 4300,
    revealMs: 1100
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
