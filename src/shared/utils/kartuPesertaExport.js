import { jsPDF } from 'jspdf';
import { getBase64Image } from './pdfKop';
import { isSameCabang } from '../data/competitions';

const BRAND_GREEN = [7, 91, 69]; // #075B45
const TEXT_DARK = [15, 23, 42]; // #0F172A
const CUT_GUIDE = [148, 163, 184]; // #94A3B8

export function formatTingkatSingkat(tingkat = '') {
  const s = String(tingkat || '').trim();
  if (!s) return '-';
  return s.replace(/^tingkat\s+/i, '').trim() || s;
}

export function formatCabangKartu(cabang = '') {
  const c = String(cabang || '').trim();
  if (!c) return '-';
  if (/^mhq\b/i.test(c)) return 'MHQ';
  return c;
}

function matchTingkatFilter(itemTingkat = '', filterTingkat = 'ALL') {
  if (!filterTingkat || filterTingkat === 'ALL') return true;
  const t = String(itemTingkat || '').toLowerCase();
  const f = String(filterTingkat || '').toLowerCase();
  if (f.includes('ula')) return t.includes('ula');
  if (f.includes('wustho')) return t.includes('wustho');
  if (f.includes('ulya')) return t.includes('ulya');
  if (f.includes('mhq')) return t.includes('mhq');
  if (f === 'mi' || f.includes('tingkat mi')) return t === 'mi' || t.includes('tingkat mi');
  return t === f;
}

/**
 * Menyusun daftar kartu peserta (1 kartu per santri; untuk Duet / Syarhil / CCM
 * tiap anggota mendapat 1 kartu dengan nomor peserta yang sama).
 */
export function buildKartuPesertaList(registrations = [], { filterTingkat = 'ALL', filterCabang = 'ALL', filterKelas = 'ALL' } = {}) {
  const cards = [];

  (registrations || []).forEach((r) => {
    if (String(r.Status || '').trim() !== 'Terverifikasi') return;
    const noPeserta = String(r.Nomor_Urut || '').trim();
    if (!noPeserta || isNaN(Number(noPeserta)) || Number(noPeserta) <= 0) return;

    const rawTingkat = r.Tingkat || '';
    const rawCabang = r.Cabang_Lomba || '';
    const rawKelas = String(r.Kelas_Diniyah || r.Kelas_Kategori || rawTingkat || '-').trim();

    if (!matchTingkatFilter(rawTingkat, filterTingkat)) return;
    if (filterCabang !== 'ALL' && !isSameCabang(rawCabang, filterCabang)) return;
    if (filterKelas !== 'ALL' && rawKelas !== filterKelas) return;

    const rawNama = String(r.Nama_Santri || r.Nama_Lengkap || '-').trim().toUpperCase();
    // Jika masih ada data lama berbentuk "NAMA A & NAMA B" pada MC/Pidato, pecah jadi 1 kartu per anak
    if (/pidato|mc/i.test(rawCabang) && /(\s*&\s*|\s+DAN\s+)/i.test(rawNama)) {
      const parts = rawNama.split(/\s*(?:&|\bDAN\b)\s*/i).map((p) => p.trim()).filter(Boolean);
      if (parts.length > 1) {
        parts.forEach((p) => {
          cards.push({
            id: `${r.ID_Pendaftaran || noPeserta}-${p}`,
            nama: p,
            cabang: formatCabangKartu(rawCabang),
            kelas: rawKelas,
            tingkat: formatTingkatSingkat(rawTingkat),
            noPeserta,
          });
        });
        return;
      }
    }

    cards.push({
      id: r.ID_Pendaftaran || `${noPeserta}-${rawNama}`,
      nama: rawNama,
      cabang: formatCabangKartu(rawCabang),
      kelas: rawKelas,
      tingkat: formatTingkatSingkat(rawTingkat),
      noPeserta,
    });
  });

  cards.sort((a, b) => {
    const kc = a.kelas.localeCompare(b.kelas, 'id');
    if (kc !== 0) return kc;
    const cc = a.cabang.localeCompare(b.cabang, 'id');
    if (cc !== 0) return cc;
    const na = parseInt(a.noPeserta, 10);
    const nb = parseInt(b.noPeserta, 10);
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
    return a.nama.localeCompare(b.nama, 'id');
  });

  return cards;
}

/**
 * Menggambar satu Kartu Tanda Peserta horizontal (86 x 54 mm) pada posisi (x, y) di jsPDF.
 */
function drawSingleCard(doc, card, x, y, kopBase64) {
  const W = 86;
  const H = 54;

  // Garis potong tipis di luar kartu (crop mark)
  doc.setDrawColor(...CUT_GUIDE);
  doc.setLineWidth(0.15);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.rect(x - 0.6, y - 0.6, W + 1.2, H + 1.2);
  doc.setLineDashPattern([], 0);

  // Latar putih & border utama #075B45
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BRAND_GREEN);
  doc.setLineWidth(0.35);
  doc.rect(x, y, W, H, 'FD');

  // KOP Resmi
  const kopPadX = 1.2;
  const kopW = W - kopPadX * 2;
  const kopH = kopW * (427 / 2249); // ~15.87 mm
  const kopY = y + 0.9;
  if (kopBase64) {
    try {
      doc.addImage(kopBase64, 'JPEG', x + kopPadX, kopY, kopW, kopH);
    } catch {
      // Abaikan jika gagal render gambar
    }
  }

  // Garis pemisah di bawah KOP
  const divY = kopY + kopH + 0.7;
  doc.setDrawColor(...BRAND_GREEN);
  doc.setLineWidth(0.28);
  doc.line(x + 1.4, divY, x + W - 1.4, divY);

  // Bar Judul: KARTU TANDA PESERTA
  const barY = divY + 0.7;
  const barH = 4.0;
  doc.setFillColor(...BRAND_GREEN);
  doc.rect(x + 1.4, barY, W - 2.8, barH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('KARTU TANDA PESERTA', x + W / 2, barY + 2.85, { align: 'center' });

  // Footer
  const footH = 4.1;
  const footY = y + H - footH;
  doc.setFillColor(...BRAND_GREEN);
  doc.rect(x, footY, W, footH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('MUSABAQOH AKHIRUSSANAH 1447 H / 2026 M  •  YPPS AL-FALAH PUTAK', x + W / 2, footY + 2.75, { align: 'center' });

  // Area Body
  const bodyY = barY + barH + 1.2;
  const bodyH = (footY - 1.2) - bodyY; // ~24.8 mm

  // Kotak NO. PESERTA di kanan
  const boxW = 23.2;
  const boxX = x + W - 1.8 - boxW;
  const boxHdrH = 3.9;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BRAND_GREEN);
  doc.setLineWidth(0.3);
  doc.rect(boxX, bodyY, boxW, bodyH, 'FD');

  doc.setFillColor(...BRAND_GREEN);
  doc.rect(boxX, bodyY, boxW, boxHdrH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('NO. PESERTA', boxX + boxW / 2, bodyY + 2.75, { align: 'center' });

  // Angka Nomor Peserta besar
  const numStr = String(card.noPeserta || '-');
  const numFontSize = numStr.length <= 4 ? 22 : numStr.length === 5 ? 18 : 15;
  doc.setTextColor(...BRAND_GREEN);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(numFontSize);
  const remTop = bodyY + boxHdrH;
  const remH = bodyH - boxHdrH;
  doc.text(numStr, boxX + boxW / 2, remTop + remH / 2 + numFontSize * 0.13, { align: 'center' });

  // Biodata Titik Dua di kiri (tanpa tabel/garis)
  const xLbl = x + 2.3;
  const xColon = x + 15.6;
  const xVal = x + 17.6;
  const maxValW = boxX - 1.6 - xVal;

  const rows = [
    { label: 'NAMA', value: card.nama || '-', isName: true },
    { label: 'CABANG', value: card.cabang || '-', isName: false },
    { label: 'KELAS', value: card.kelas || '-', isName: false },
    { label: 'TINGKAT', value: card.tingkat || '-', isName: false },
  ];

  const rowStep = bodyH / rows.length;
  rows.forEach((row, idx) => {
    const rowCenterY = bodyY + idx * rowStep + rowStep / 2 + 1.05;
    doc.setTextColor(...BRAND_GREEN);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(row.label, xLbl, rowCenterY);
    doc.text(':', xColon, rowCenterY);

    doc.setTextColor(...TEXT_DARK);
    doc.setFont('helvetica', 'bold');

    // Auto-sesuaikan ukuran font nilai agar tidak bertabrakan dengan kotak NO. PESERTA
    let valFont = row.isName ? 8.6 : 7.9;
    doc.setFontSize(valFont);
    while (valFont > 5.6 && doc.getTextWidth(row.value) > maxValW) {
      valFont -= 0.4;
      doc.setFontSize(valFont);
    }

    let displayVal = row.value;
    if (doc.getTextWidth(displayVal) > maxValW) {
      // Potong rapi dengan elipsis jika masih melebihi batas pada font minimum
      while (displayVal.length > 3 && doc.getTextWidth(`${displayVal}...`) > maxValW) {
        displayVal = displayVal.slice(0, -1);
      }
      displayVal = `${displayVal}...`;
    }
    doc.text(displayVal, xVal, rowCenterY);
  });
}

/**
 * Menghasilkan dan mengunduh PDF A4 siap cetak berisi 8 Kartu ID Horizontal (86 x 54 mm) per halaman.
 */
export async function generateKartuPesertaPdf(cards = [], { fileName = 'Kartu_Peserta_Musabaqoh_2026.pdf' } = {}) {
  if (!cards.length) {
    throw new Error('Tidak ada peserta bernomor yang cocok dengan filter.');
  }

  const kopBase64 = await getBase64Image('/kop-resmi.jpg');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Grid 2 kolom x 4 baris = 8 kartu (86 x 54 mm) per halaman A4 (210 x 297 mm)
  const cardW = 86;
  const cardH = 54;
  const gapX = 10;
  const gapY = 8;
  const marginX = (210 - (cardW * 2 + gapX)) / 2; // 14 mm
  const marginY = (297 - (cardH * 4 + gapY * 3)) / 2; // 28.5 mm

  cards.forEach((card, index) => {
    const posInPage = index % 8;
    if (index > 0 && posInPage === 0) {
      doc.addPage();
    }
    const col = posInPage % 2;
    const row = Math.floor(posInPage / 2);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);
    drawSingleCard(doc, card, x, y, kopBase64);
  });

  doc.save(fileName);
}
