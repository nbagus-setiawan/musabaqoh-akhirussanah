// Konfigurasi Master Data Lomba Akhirusanah Pondok Pesantren Al-Falah Putak

export const STARTING_QUEUE_NUMBER = 50; // Nomor Urut Pemanggilan dimulai dari 050

export const TINGKAT_LIST = [
  { id: 'ula', name: 'Tingkat Ula', desc: 'Santri Tingkat Ula (Sifir & Jurumiyah)' },
  { id: 'wustho', name: 'Tingkat Wustho', desc: 'Santri Tingkat Wustho (Imrithi & Alfiyah)' },
  { id: 'mi', name: 'Tingkat MI', desc: 'Santri Madrasah Ibtidaiyah (Kelas 1 - 6)' },
  { id: 'mhq_juz', name: 'Tingkat MHQ', desc: 'Khusus Cabang MHQ Berdasarkan Juz' }
];

export const SUB_KELAS_BY_TINGKAT = {
  ula: [
    'Sifir A Putra',
    'Sifir A Putri',
    'Sifir B Putra',
    'Sifir B Putri',
    'Matan Jurumiyah A Putra',
    'Matan Jurumiyah A Putri',
    'Matan Jurumiyah B Putra',
    'Matan Jurumiyah B Putri',
    'Matan Jurumiyah C Putra',
    'Matan Jurumiyah C Putri',
    'Jurumiyah A Putra',
    'Jurumiyah A Putri',
    'Jurumiyah B Putra',
    'Jurumiyah B Putri',
    'Jurumiyah C Putra',
    'Jurumiyah C Putri'
  ],
  wustho: [
    'Imrithi A Putra',
    'Imrithi A Putri',
    'Imrithi B Putra',
    'Imrithi B Putri',
    'Alfiyah Awwal Putra',
    'Alfiyah Awwal Putri',
    'Alfiyah Tsani Putra',
    'Alfiyah Tsani Putri'
  ],
  mi: [
    'Kelas 1 MI',
    'Kelas 2 MI',
    'Kelas 3 MI',
    'Kelas 4 MI',
    'Kelas 5 MI',
    'Kelas 6 MI'
  ],
  mhq_juz: [
    '5 Juz',
    '10 Juz',
    '15 Juz',
    '20 Juz',
    '25 Juz',
    '30 Juz'
  ]
};

// Skema Bobot Poin Juara Umum Kelas (Skema: 5 - 3 - 1)
export const SKEMA_POIN_JUARA = {
  1: { poin: 5, label: 'Juara 1', rank: 1, title: 'Juara I' },
  2: { poin: 3, label: 'Juara 2', rank: 2, title: 'Juara II' },
  3: { poin: 1, label: 'Juara 3', rank: 3, title: 'Juara III' }
};

// Helper Deteksi Gender Kelas ('L' untuk Putra, 'P' untuk Putri)
export const getGenderFromKelas = (namaKelas) => {
  if (!namaKelas || typeof namaKelas !== 'string') return null;
  const lower = namaKelas.toLowerCase();
  if (lower.includes('putri') || lower.includes(' pi') || lower.endsWith('pi')) {
    return 'P';
  }
  if (lower.includes('putra') || lower.includes(' pa') || lower.endsWith('pa')) {
    return 'L';
  }
  return null;
};

export const PILIHAN_BAHASA = [
  'Bahasa Indonesia',
  'Bahasa Arab',
  'Bahasa Inggris'
];

export const PILIHAN_JUZ_MHQ = [
  '5 Juz',
  '10 Juz',
  '15 Juz',
  '20 Juz',
  '25 Juz',
  '30 Juz'
];

export const PILIHAN_JUZ_TAHFIDZ_MI = [
  'Juz 30',
  'Juz 1',
  'Juz 2',
  'Juz 3'
];

export const getMiKelasNumber = (kelasName = '') => {
  const m = String(kelasName || '').match(/kelas\s*([1-6])/i);
  return m ? parseInt(m[1], 10) : null;
};

// 11 Cabang Perlombaan Resmi Al-Falah Putak (Urutan Sesuai Alur Pendaftaran)
export const CABANG_LOMBA_LIST = [
  {
    id: 'mqk',
    name: 'MQK',
    fullName: 'MQK (Musabaqoh Qiro\'atil Kutub)',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba membaca, memahami, dan menerangkan kitab kuning (Maksimal 3 Santri).',
    type: 'individual',
    maxSantri: 3,
    tatibUrl: '/tatib-mqk-2026.pdf'
  },
  {
    id: 'mhn',
    name: 'MHN',
    fullName: 'MHN (Musabaqoh Hifdzil Nadzom)',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba hafalan bait nadhom fan tauhid, shorof, dan nahwu sesuai kelas diniyah (Maksimal 3 Santri).',
    type: 'individual',
    maxSantri: 3,
    tatibUrl: '/tatib-hifdil-nadhom-2026.pdf'
  },
  {
    id: 'pidato',
    name: 'PIDATO',
    fullName: 'PIDATO (3 Bahasa: Indonesia, Arab, Inggris)',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba orasi dakwah Islamiyah (Pilihan Perorangan atau Duet dalam Bahasa Indonesia, Arab, atau Inggris).',
    type: 'language',
    maxSantri: 3,
    tatibUrl: '/tatib-khitobah-2026.pdf'
  },
  {
    id: 'mc',
    name: 'MC',
    fullName: 'MC (Master of Ceremony / Pembawa Acara 3 Bahasa)',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba pembawa acara (Pilihan Perorangan atau Duet dalam Bahasa Indonesia, Arab, atau Inggris).',
    type: 'language',
    maxSantri: 3,
    tatibUrl: '/tatib-mc-2026.pdf'
  },
  {
    id: 'syarhil',
    name: 'Syarhil Qur\'an',
    fullName: 'Syarhil Qur\'an',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba beregu pensyarah, tilawah, dan penterjemah Al-Qur\'an (Maksimal 3 Regu - Tersedia tombol Tambah Regu).',
    type: 'regu',
    membersPerRegu: 3,
    tatibUrl: '/tatib-syarhil-quran-2026.pdf'
  },
  {
    id: 'tilawah',
    name: 'Tilawah',
    fullName: 'Tilawah Al-Qur\'an',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba seni membaca Al-Qur\'an dengan lagu dan tajwid (Maksimal 3 Santri).',
    type: 'individual',
    maxSantri: 3,
    tatibUrl: '/tatib-tilawah-2026.pdf'
  },
  {
    id: 'kaligrafi',
    name: 'Khot/Kaligrafi',
    fullName: 'Khot / Kaligrafi',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba seni penulisan mushaf dan hiasan dekorasi kaligrafi (Maksimal 3 Santri).',
    type: 'individual',
    maxSantri: 3,
    tatibUrl: '/tatib-kaligrafi-2026.pdf'
  },
  {
    id: 'mhq',
    name: 'MHQ',
    fullName: 'MHQ',
    tingkatAllowed: ['ula', 'wustho', 'mhq_juz'],
    isMHQ: true,
    juzCategories: PILIHAN_JUZ_MHQ,
    description: 'Lomba hafalan Al-Qur\'an pilihan 5, 10, 15, 20, 25, dan 30 Juz (Jumlah Peserta Bebas).',
    type: 'mhq',
    maxSantri: null,
    tatibUrl: '/tatib-mhq-2026.pdf'
  },
  {
    id: 'adzan',
    name: 'Adzan',
    fullName: 'Adzan',
    tingkatAllowed: ['ula', 'wustho'],
    genderExclusive: 'L',
    description: 'Lomba lantunan adzan subuh dan umum (Khusus santri putra - Maksimal 3 Santri).',
    type: 'individual',
    maxSantri: 3,
    tatibUrl: '/tatib-adzan-2026.pdf'
  },
  {
    id: 'ccm',
    name: 'CCM',
    fullName: 'CCM (Cerdas Cermat Musabaqoh)',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba cerdas cermat keagamaan & wawasan kepesantrenan beregu (Maksimal 3 Regu - Tersedia tombol Tambah Regu).',
    type: 'regu',
    membersPerRegu: 3,
    tatibUrl: '/tatib-cerdas-cermat-2026.pdf'
  },
  {
    id: 'kreasi_nadzom',
    name: 'Kreasi Nadzom',
    fullName: 'Kreasi Nadzom',
    tingkatAllowed: ['ula', 'wustho'],
    description: 'Lomba aransemen & kreasi nadzom pesantren beregu (Format Ketua Tim & Jumlah Anggota).',
    type: 'kreasi_nadzom',
    tatibUrl: '/tatib-kreasi-nadhom-2026.pdf'
  },
  // Cabang Lomba Khusus Tingkat MI (Kelas 1 - 6)
  {
    id: 'mi_fasholatan',
    name: 'Lomba Fasholatan',
    fullName: 'Lomba Fasholatan',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [1, 2, 3, 4],
    description: 'Lomba praktik bacaan dan tata cara sholat (Khusus MI Kelas 1 - 4, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_pidato',
    name: 'Pidato',
    fullName: 'Pidato',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [3, 4, 5, 6],
    description: 'Lomba pidato Solo / Duet dengan pilihan Bahasa Indonesia, Arab, atau Inggris (Khusus MI Kelas 3 - 6, Jumlah Peserta Bebas).',
    type: 'mi_pidato',
    hasLanguage: true,
    allowDuet: true,
    maxSantri: null
  },
  {
    id: 'mi_tahfidz_surah_pendek',
    name: 'Tahfidz Surah Pendek (Al-Balad - An-Nas)',
    fullName: 'Tahfidz Surah Pendek (Al-Balad - An-Nas)',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [3, 4],
    description: 'Lomba hafalan surah pendek dari Al-Balad sampai An-Nas (Khusus MI Kelas 3 - 4, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_tahfidz_juz',
    name: 'Tahfidz Juz 30 dan Juz 1-3',
    fullName: 'Tahfidz Juz 30 dan Juz 1-3',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [5, 6],
    juzCategories: PILIHAN_JUZ_TAHFIDZ_MI,
    description: 'Lomba hafalan pilihan kategori Juz 30, Juz 1, Juz 2, atau Juz 3 (Khusus MI Kelas 5 - 6, Jumlah Peserta Bebas).',
    type: 'mi_tahfidz_juz',
    maxSantri: null
  },
  {
    id: 'mi_baca_kitab',
    name: 'Baca Kitab (Santri Mukim)',
    fullName: 'Baca Kitab (Santri Mukim)',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [5, 6],
    description: 'Lomba baca kitab khusus santri mukim (Khusus MI Kelas 5 - 6, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_doa_harian',
    name: 'Do\'a Harian',
    fullName: 'Do\'a Harian',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [1, 2, 3, 4],
    description: 'Lomba hafalan do\'a sehari-hari (Khusus MI Kelas 1 - 4, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_mewarnai_kaligrafi',
    name: 'Mewarnai Kaligrafi',
    fullName: 'Mewarnai Kaligrafi',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [1, 2],
    description: 'Lomba mewarnai kaligrafi (Khusus MI Kelas 1 - 2, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_adzan',
    name: 'Adzan',
    fullName: 'Adzan',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [1, 2, 3, 4, 5, 6],
    genderExclusive: 'L',
    description: 'Lomba lantunan adzan khusus santri laki-laki MI (Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_surat_pendek',
    name: 'Surat Pendek At-Takatsur - An-Nas',
    fullName: 'Surat Pendek At-Takatsur - An-Nas',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [1, 2],
    description: 'Lomba hafalan surat pendek At-Takatsur sampai An-Nas (Khusus MI Kelas 1 - 2, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  },
  {
    id: 'mi_ghorib',
    name: 'Lomba Ghorib',
    fullName: 'Lomba Ghorib',
    tingkatAllowed: ['mi'],
    miKelasAllowed: [5, 6],
    description: 'Lomba bacaan ghoribul Qur\'an (Khusus MI Kelas 5 - 6, Jumlah Peserta Bebas).',
    type: 'mi_individual',
    maxSantri: null
  }
];

// Daftar Awal Wali Kelas (Sebagai fallback inisialisasi awal ke sheet Ustadz)
export const MASTER_WALI_KELAS = [
  { id: "ust-01", nama: "UST. TRI ESNANDI,S.Pd", tingkat: "ula", kelas: "Sifir A Putra", kontak: "" },
  { id: "ust-02", nama: "USTZH. SOFIANA NUR JANAH,S.Pd", tingkat: "ula", kelas: "Sifir A Putri", kontak: "" },
  { id: "ust-03", nama: "UST. ALDO FERDIANSYAH", tingkat: "ula", kelas: "Sifir B Putra", kontak: "" },
  { id: "ust-04", nama: "USTZH. SITI ROWIYAH", tingkat: "ula", kelas: "Sifir B Putri", kontak: "" },
  { id: "ust-05", nama: "UST. IRHAM SYAROF", tingkat: "ula", kelas: "Matan Jurumiyah A Putra", kontak: "" },
  { id: "ust-06", nama: "USTZH. ANISATUL KHOLISOH", tingkat: "ula", kelas: "Matan Jurumiyah A Putri", kontak: "" },
  { id: "ust-07", nama: "UST. SAMSUL ARIFIN,S.Pd", tingkat: "ula", kelas: "Matan Jurumiyah B Putra", kontak: "" },
  { id: "ust-08", nama: "USTZH. NIA ANISA DELA", tingkat: "ula", kelas: "Matan Jurumiyah B Putri", kontak: "" },
  { id: "ust-09", nama: "UST. MUHAMMAD SENDI", tingkat: "ula", kelas: "Matan Jurumiyah C Putra", kontak: "" },
  { id: "ust-10", nama: "USTZH. FEBRI NUR AINI", tingkat: "ula", kelas: "Matan Jurumiyah C Putri", kontak: "" },
  { id: "ust-11", nama: "UST. RABIL AFRAJA", tingkat: "ula", kelas: "Jurumiyah A Putra", kontak: "" },
  { id: "ust-12", nama: "USTZH. LESTARI", tingkat: "ula", kelas: "Jurumiyah A Putri", kontak: "" },
  { id: "ust-13", nama: "UST. DANIL ALI SABILA", tingkat: "ula", kelas: "Jurumiyah B Putra", kontak: "" },
  { id: "ust-14", nama: "USTZH. LILIS ASRIYANI", tingkat: "ula", kelas: "Jurumiyah B Putri", kontak: "" },
  { id: "ust-15", nama: "UST. ROBUL INSAN", tingkat: "ula", kelas: "Jurumiyah C Putra", kontak: "" },
  { id: "ust-16", nama: "USTZH. NUHA MAULA AFIFAH", tingkat: "ula", kelas: "Jurumiyah C Putri", kontak: "" },
  { id: "ust-17", nama: "UST. MUHAMMAD MAJID", tingkat: "wustho", kelas: "Imrithi A Putra", kontak: "" },
  { id: "ust-18", nama: "UST. AGUNG PERMADI,S.Pd", tingkat: "wustho", kelas: "Imrithi A Putri", kontak: "" },
  { id: "ust-19", nama: "UST. MASRURO,S.Pd", tingkat: "wustho", kelas: "Imrithi B Putra", kontak: "" },
  { id: "ust-20", nama: "USTZH. LINA LAFIFATUL 'ALIYAH", tingkat: "wustho", kelas: "Imrithi B Putri", kontak: "" },
  { id: "ust-21", nama: "UST. NURUL FALAH", tingkat: "wustho", kelas: "Alfiyah Awwal Putra", kontak: "" },
  { id: "ust-22", nama: "UST. AGUS MANSYUR AL-HAMID", tingkat: "wustho", kelas: "Alfiyah Awwal Putri", kontak: "" },
  { id: "ust-23", nama: "UST. IMAM QURTHUBI,S.Pd", tingkat: "wustho", kelas: "Alfiyah Tsani Putra", kontak: "" },
  { id: "ust-24", nama: "UST. IMAM QUSYAIRI", tingkat: "wustho", kelas: "Alfiyah Tsani Putri", kontak: "" },
  { id: "ust-25", nama: "Faiz Nihayatul Mungtaufiqoh", tingkat: "mi", kelas: "Kelas 1 MI", kontak: "" },
  { id: "ust-26", nama: "Imro'atul Umamah", tingkat: "mi", kelas: "Kelas 2 MI", kontak: "" },
  { id: "ust-27", nama: "Agestory Biosa Haikel", tingkat: "mi", kelas: "Kelas 3 MI", kontak: "" },
  { id: "ust-28", nama: "Maya Mutmainnah", tingkat: "mi", kelas: "Kelas 4 MI", kontak: "" },
  { id: "ust-29", nama: "Nabila Zazkia Suardy", tingkat: "mi", kelas: "Kelas 5 MI", kontak: "" },
  { id: "ust-30", nama: "Nila Nur Hikmah", tingkat: "mi", kelas: "Kelas 6 MI", kontak: "" }
];

// Daftar Berkas Tata Tertib Resmi Musabaqah Akhirussanah 1447 H / 2026 M (Akses Langsung Tanpa Unduh)
export const DAFTAR_TATA_TERTIB_RESMI = [
  {
    id: 'tatib-mqk',
    judul: 'Tata Tertib MQK (Musabaqoh Qiro\'atil Kutub) 2026',
    kategori: 'Individu • Ula & Wustho',
    deskripsi: 'Ketentuan materi fan fiqih (Safinah, Sulam Munajat, Taqrib, Fathul Qorib, Fathul Mu\'in), durasi 8 menit, dan teknis maqro\'.',
    url: '/tatib-mqk-2026.pdf',
    fileName: 'tatib-mqk-2026.pdf'
  },
  {
    id: 'tatib-mhn',
    judul: 'Tata Tertib Hifdzil Nadhom 2026',
    kategori: 'Individu • Ula & Wustho',
    deskripsi: 'Ketentuan materi nadhom (Aqidatul Awam, Tasrif Tsulasi Mujarrod, Matan Jurumiyyah, Imrithi, Alfiyyah Ibnu Malik), dan durasi 8 menit.',
    url: '/tatib-hifdil-nadhom-2026.pdf',
    fileName: 'tatib-hifdil-nadhom-2026.pdf'
  },
  {
    id: 'tatib-ccm',
    judul: 'Tata Tertib Cerdas Cermat Musabaqoh (CCM) 2026',
    kategori: 'Regu (3 Santri) • Sistem Gugur',
    deskripsi: 'Ketentuan babak penyisihan (10 soal wajib, 30 detik) dan babak rebutan (10 soal, benar +100, salah -50 poin).',
    url: '/tatib-cerdas-cermat-2026.pdf',
    fileName: 'tatib-cerdas-cermat-2026.pdf'
  },
  {
    id: 'tatib-kaligrafi',
    judul: 'Tata Tertib Lomba Khot / Kaligrafi 2026',
    kategori: 'Individu • Maks. 3 Delegasi/Kelas',
    deskripsi: 'Khot naskah bebas (Naskhi, Diwani, Tsuluts, Riq\'ah, Diwani Jali, Farisi, Kufi) dengan durasi pengerjaan maksimal 5 jam.',
    url: '/tatib-kaligrafi-2026.pdf',
    fileName: 'tatib-kaligrafi-2026.pdf'
  },
  {
    id: 'tatib-khitobah',
    judul: 'Tata Tertib Pidato / Khitobah 3 Bahasa 2026',
    kategori: 'Individu • Indonesia, Arab, Inggris',
    deskripsi: 'Ketentuan materi pidato dakwah Islamiyah bebas, durasi maksimal 10 menit dengan isyarat lampu penanda waktu.',
    url: '/tatib-khitobah-2026.pdf',
    fileName: 'tatib-khitobah-2026.pdf'
  },
  {
    id: 'tatib-kreasi-nadhom',
    judul: 'Tata Tertib Kreasi Nadhom Beregu 2026',
    kategori: 'Beregu (1 Tim per Kelas Diniyah)',
    deskripsi: 'Aransemen bernuansa islami materi Alala, Aqidatul Awam, Imrithi, atau Alfiyyah dengan kriteria vokal, penampilan, dan adab.',
    url: '/tatib-kreasi-nadhom-2026.pdf',
    fileName: 'tatib-kreasi-nadhom-2026.pdf'
  },
  {
    id: 'tatib-mc',
    judul: 'Tata Tertib MC (Pembawa Acara 3 Bahasa) 2026',
    kategori: 'Individu/Kelompok • Durasi 7 Menit',
    deskripsi: 'Membawakan susunan acara formal & non-formal keagamaan dengan durasi maksimal 7 menit.',
    url: '/tatib-mc-2026.pdf',
    fileName: 'tatib-mc-2026.pdf'
  },
  {
    id: 'tatib-syarhil-quran',
    judul: 'Tata Tertib Syarhil Qur\'an (MSQ) 2026',
    kategori: 'Beregu (Pensyarah, Tilawah, Terjemah)',
    deskripsi: 'Ketentuan penyampaian pensyarahan Al-Qur\'an beregu dengan durasi maksimal 10 menit.',
    url: '/tatib-syarhil-quran-2026.pdf',
    fileName: 'tatib-syarhil-quran-2026.pdf'
  },
  {
    id: 'tatib-tilawah',
    judul: 'Tata Tertib Tilawah Al-Qur\'an 2026',
    kategori: 'Individu • Bin-Nadzor',
    deskripsi: 'Seni tilawatil Qur\'an maqro bebas dengan durasi maksimal 7 menit bertempat di panggung utama musabaqah.',
    url: '/tatib-tilawah-2026.pdf',
    fileName: 'tatib-tilawah-2026.pdf'
  },
  {
    id: 'tatib-adzan',
    judul: 'Tata Tertib Lomba Adzan 2026',
    kategori: 'Individu • Khusus Putra (Maks. 3 Santri)',
    deskripsi: 'Ketentuan materi lafadz adzan lengkap dengan lagu bebas, bertempat di panggung utama musabaqah dengan durasi maksimal 5 menit.',
    url: '/tatib-adzan-2026.pdf',
    fileName: 'tatib-adzan-2026.pdf'
  },
  {
    id: 'tatib-mhq',
    judul: 'Tata Tertib MHQ 2026',
    kategori: 'Individu • 6 Kategori Juz',
    deskripsi: 'Ketentuan 6 kategori hafalan (5, 10, 15, 20, 25, dan 30 Juz) dengan kriteria penilaian tahfidz, fashohah, dan adab.',
    url: '/tatib-mhq-2026.pdf',
    fileName: 'tatib-mhq-2026.pdf'
  }
];


/**
 * Mendapatkan Maqro' / Materi Resmi Lomba MQK Berdasarkan Kelas Diniyah
 */
export const getMqkMaqroByKelas = (kelasStr = '') => {
  const k = String(kelasStr || '').toLowerCase();
  if (k.includes('sifir')) {
    return {
      kitab: 'Kitab Safinatun Najah',
      bab: "Bab Awal s.d. Sholat Jama'ah"
    };
  }
  if (k.includes('matan jurumiyah')) {
    return {
      kitab: 'Kitab Sullamul Munajat',
      bab: 'Bab Awal s.d. Arkanush Sholat'
    };
  }
  if (k.includes('jurumiyah')) {
    return {
      kitab: 'Kitab Matan Taqrib',
      bab: "Bab Awal s.d. Arkanush Sholat"
    };
  }
  if (k.includes('imrithi') || k.includes('imriti') || k.includes('mrithi')) {
    return {
      kitab: 'Kitab Fathul Qorib',
      bab: 'Bab Kitabush Sholat s.d. Jenazah'
    };
  }
  if (k.includes('alfiyah awwal') || k.includes('alfiyah 1') || k.includes('alfiyah i')) {
    return {
      kitab: 'Kitab Fathul Qorib',
      bab: 'Bab Zakat s.d. Syirkah'
    };
  }
  if (k.includes('alfiyah tsani') || k.includes('alfiyah 2') || k.includes('alfiyah ii')) {
    return {
      kitab: "Kitab Fathul Mu'in",
      bab: 'Bab Awal s.d. Adzan dan Iqomah'
    };
  }
  return {
    kitab: 'Kitab Kuning Fiqih',
    bab: 'Materi Fan Fiqih Sesuai Kelas Diniyah'
  };
};


/**
 * Mendapatkan Maqro' / Materi Resmi Lomba MHN Berdasarkan Kelas Diniyah
 */
export const getMhnMaqroByKelas = (kelasStr = '') => {
  const k = String(kelasStr || '').toLowerCase();
  if (k.includes('sifir')) {
    return {
      kitab: 'Nadzom Aqidatul Awam',
      bab: 'Bait Awal s.d. 25 Nadzom'
    };
  }
  if (k.includes('matan jurumiyah')) {
    return {
      kitab: "Qowa'idush Shorof",
      bab: 'Tashrif Tsulatsi Mujarrad'
    };
  }
  if (k.includes('jurumiyah')) {
    return {
      kitab: 'Matan Jurumiyah',
      bab: 'Bab Awal s.d. Akhir'
    };
  }
  if (k.includes('imrithi') || k.includes('imriti') || k.includes('mrithi')) {
    return {
      kitab: 'Nadzom Imrithi',
      bab: "Bait Awal s.d. Bab Mubtada'"
    };
  }
  if (k.includes('alfiyah awwal') || k.includes('alfiyah 1') || k.includes('alfiyah i')) {
    return {
      kitab: 'Nadzom Alfiyah Ibnu Malik',
      bab: 'Bait Awal s.d. Bab Inna'
    };
  }
  if (k.includes('alfiyah tsani') || k.includes('alfiyah 2') || k.includes('alfiyah ii')) {
    return {
      kitab: 'Nadzom Alfiyah Ibnu Malik',
      bab: "Bab La Linafyil Jinsi s.d. Bab Af'alut Tafdhil"
    };
  }
  return {
    kitab: 'Kitab Nadzom Sesuai Kelas',
    bab: 'Materi Hafalan Fan Terkait'
  };
};

/**
 * Mencocokkan dua nama cabang lomba secara toleran terhadap spasi garis miring & keterangan dalam kurung
 */
export const isSameCabang = (cabangA = '', cabangB = '') => {
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/\s*\/\s*/g, '/')
      .replace(/\s+/g, ' ')
      .trim();

  const a = norm(cabangA);
  const b = norm(cabangB);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;

  const matchedA = CABANG_LOMBA_LIST.find(c => {
    const cn = norm(c.name);
    const cf = norm(c.fullName);
    return a === cn || a === cf || a.startsWith(`${cn} (`) || a.startsWith(`${cn} -`) || (c.id === 'kaligrafi' && (a.includes('kaligrafi') || a.includes('khot')));
  });
  const matchedB = CABANG_LOMBA_LIST.find(c => {
    const cn = norm(c.name);
    const cf = norm(c.fullName);
    return b === cn || b === cf || b.startsWith(`${cn} (`) || b.startsWith(`${cn} -`) || (c.id === 'kaligrafi' && (b.includes('kaligrafi') || b.includes('khot')));
  });

  return Boolean(matchedA && matchedB && matchedA.id === matchedB.id);
};
