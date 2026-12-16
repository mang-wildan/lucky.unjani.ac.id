export const VARIANTS = [
  {
    id: '1',
    key: 'bola',
    name: 'Kocok Bola',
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
    cta: 'Jatuhkan',
    readyText: 'Tekan Jatuhkan untuk memulai undian.',
    busyText: 'Domino sedang berjatuhan…',
    revealText: 'Membuka papan hasil…',
    stageTitle: 'Runtuhan domino undian',
    anticipateMs: 2500,
    revealMs: 1000
  }
];

export const DEFAULT_VARIANT_ID = '1';

export function resolveVariant(rawValue) {
  const value = String(rawValue ?? '').trim().toLowerCase();
  return (
    VARIANTS.find((variant) => variant.id === value || variant.key === value) ||
    VARIANTS.find((variant) => variant.id === DEFAULT_VARIANT_ID)
  );
}
