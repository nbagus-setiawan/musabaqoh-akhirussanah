import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
  convertMillimetersToTwip
} from 'docx';
import JSZip from 'jszip';
import { CABANG_LOMBA_LIST, isSameCabang } from '../data/competitions';

let cachedKopBytes = null;

async function getKopBytes() {
  if (cachedKopBytes) return cachedKopBytes;
  try {
    const res = await fetch('/kop-resmi.jpg');
    if (!res.ok) return null;
    cachedKopBytes = new Uint8Array(await res.arrayBuffer());
    return cachedKopBytes;
  } catch {
    return null;
  }
}

export function formatTingkatLabel(selectedTingkat) {
  if (!selectedTingkat || selectedTingkat === 'ALL') return 'Semua Tingkat';
  const s = String(selectedTingkat).trim();
  if (/^tingkat\s+/i.test(s)) return s;
  return `Tingkat ${s}`;
}

export function buildCabangTingkatLine(selectedCabang, selectedTingkat) {
  const cab = (!selectedCabang || selectedCabang === 'ALL') ? 'Semua Cabang' : String(selectedCabang).trim();
  const tkt = formatTingkatLabel(selectedTingkat);
  return `${cab} | ${tkt}`;
}

export function sanitizeFilePart(name = '') {
  return String(name || '')
    .replace(/\s*\/\s*/g, ' - ')
    .replace(/[\\:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSantriPutriEntry(item) {
  const jk = String(item?.Jenis_Kelamin || '').toUpperCase().trim();
  if (jk === 'P' || jk === 'PEREMPUAN' || jk === 'PUTRI') return true;
  if (jk === 'L' || jk === 'LAKI-LAKI' || jk === 'PUTRA') return false;
  const k = String(item?.Kelas_Kategori || item?.Tingkat || '').toLowerCase();
  return k.includes('putri') || k.includes(' pi');
}

/**
 * Menyusun urutan peserta (beregu 1 baris/tim, duet 1 baris/pasangan, selang-seling Putri-Putra,
 * serta pengelompokan per kelas bila mode Semua Cabang).
 */
export function prepareOrderedEntries(targetSantri, selectedCabang = 'ALL') {
  const isBereguCabang = (cabangStr = '') => {
    const c = String(cabangStr || '').toLowerCase().trim();
    return (
      c === 'ccm' ||
      c.includes('cerdas cermat') ||
      c.includes('syarhil') ||
      c.includes('kreasi nadzom') ||
      c.includes('kreasi_nadzom') ||
      c.includes('regu')
    );
  };

  const getTingkatRank = (tingkatStr = '') => {
    const s = String(tingkatStr || '').toLowerCase();
    if (s.includes('ula')) return 1;
    if (s.includes('wustho')) return 2;
    if (s === 'mi' || s.includes('tingkat mi')) return 3;
    if (s.includes('ulya')) return 4;
    if (s.includes('mhq')) return 5;
    return 6;
  };

  const groupMap = new Map();
  targetSantri.forEach(item => {
    const key = `${item.Cabang_Lomba || 'Semua Cabang'}___${item.Tingkat || 'Semua Tingkat'}`;
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key).push({ ...item });
  });

  const sortedGroupKeys = Array.from(groupMap.keys()).sort((a, b) => {
    const [cabangA, tingkatA] = a.split('___');
    const [cabangB, tingkatB] = b.split('___');
    if (cabangA !== cabangB) return cabangA.localeCompare(cabangB);
    return getTingkatRank(tingkatA) - getTingkatRank(tingkatB);
  });

  const finalOrderedEntries = [];

  sortedGroupKeys.forEach(groupKey => {
    const itemsInGroup = groupMap.get(groupKey) || [];
    if (itemsInGroup.length === 0) return;
    const groupStartLen = finalOrderedEntries.length;

    const sampleCabang = itemsInGroup[0].Cabang_Lomba || '';
    const isRegu = isBereguCabang(sampleCabang);

    if (isRegu) {
      const teamMap = new Map();
      itemsInGroup.forEach(it => {
        const noUrut = it.Nomor_Urut ? String(it.Nomor_Urut).trim() : '';
        const kelas = (it.Kelas_Kategori || it.Kelas_Diniyah || it.Tingkat || '-').trim();
        const reguMatch = (it.Catatan || it.detailCabang || it.kategoriDetail || it.label || '').match(/regu\s*\d+/i);
        const reguTag = reguMatch ? reguMatch[0].toLowerCase() : '';
        const isKreasi = /kreasi/i.test(it.Cabang_Lomba || '');

        let teamKey;
        if (noUrut && noUrut !== '-') teamKey = `${kelas}___no_${noUrut}`;
        else if (reguTag) teamKey = `${kelas}___${reguTag}`;
        else if (isKreasi) teamKey = `${kelas}___kreasi`;
        else teamKey = `${kelas}___${it.Timestamp || 'regu'}`;

        if (!teamMap.has(teamKey)) {
          teamMap.set(teamKey, {
            isRegu: true,
            Nomor_Urut: noUrut || '-',
            Kelas: kelas,
            Tingkat: it.Tingkat || '-',
            Cabang_Lomba: it.Cabang_Lomba || sampleCabang,
            Jenis_Kelamin: it.Jenis_Kelamin || (isSantriPutriEntry(it) ? 'P' : 'L'),
            members: []
          });
        }
        teamMap.get(teamKey).members.push(it);
      });

      const putriTeams = [];
      const putraTeams = [];
      teamMap.forEach(team => {
        if (team.Jenis_Kelamin === 'P') putriTeams.push(team);
        else putraTeams.push(team);
      });

      const byNomorUrutTeam = (a, b) => {
        const na = parseInt(a.Nomor_Urut, 10);
        const nb = parseInt(b.Nomor_Urut, 10);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        if (!isNaN(na)) return -1;
        if (!isNaN(nb)) return 1;
        return String(a.Kelas).localeCompare(String(b.Kelas));
      };

      putriTeams.sort(byNomorUrutTeam);
      putraTeams.sort(byNomorUrutTeam);

      if (putriTeams.length > 0 && putraTeams.length > 0) {
        const maxLen = Math.max(putriTeams.length, putraTeams.length);
        for (let i = 0; i < maxLen; i++) {
          if (i < putriTeams.length) finalOrderedEntries.push(putriTeams[i]);
          if (i < putraTeams.length) finalOrderedEntries.push(putraTeams[i]);
        }
      } else {
        finalOrderedEntries.push(...putriTeams, ...putraTeams);
      }
    } else {
      const processedEntries = [];
      const duetMap = new Map();
      const duetSeqMap = new Map();

      itemsInGroup.forEach(it => {
        const isDuet = /duet/i.test(it.Catatan || it.kategoriDetail || it.detailCabang || '');
        if (isDuet) {
          const noUrut = it.Nomor_Urut ? String(it.Nomor_Urut).trim() : '';
          const kelas = (it.Kelas_Kategori || it.Kelas_Diniyah || it.Tingkat || '-').trim();
          const bahasaMatch = (it.Catatan || it.kategoriDetail || it.detailCabang || '').match(/bahasa\s*[a-z]+/i);
          const bahasaKey = bahasaMatch ? bahasaMatch[0].toLowerCase() : '';
          const duetBaseKey = `${kelas}___${bahasaKey}___${it.Timestamp || 'duet'}`;
          let duetSeq = duetSeqMap.get(duetBaseKey) || 0;
          let duetKey = `${duetBaseKey}___${duetSeq}`;
          if (duetMap.has(duetKey) && duetMap.get(duetKey).members.length >= 2) {
            duetSeq += 1;
            duetSeqMap.set(duetBaseKey, duetSeq);
            duetKey = `${duetBaseKey}___${duetSeq}`;
          }

          if (!duetMap.has(duetKey)) {
            duetMap.set(duetKey, {
              isRegu: true,
              isDuet: true,
              Nomor_Urut: noUrut || '-',
              Kelas: kelas,
              Tingkat: it.Tingkat || '-',
              Cabang_Lomba: it.Cabang_Lomba || sampleCabang,
              Jenis_Kelamin: it.Jenis_Kelamin || (isSantriPutriEntry(it) ? 'P' : 'L'),
              members: []
            });
          }
          duetMap.get(duetKey).members.push(it);
        } else {
          processedEntries.push(it);
        }
      });

      duetMap.forEach(team => processedEntries.push(team));

      const putriList = [];
      const putraList = [];
      processedEntries.forEach(it => {
        if (it.Jenis_Kelamin === 'P' || (!it.Jenis_Kelamin && isSantriPutriEntry(it))) {
          putriList.push(it);
        } else {
          putraList.push(it);
        }
      });

      const byNomorUrutIndiv = (a, b) => {
        const na = parseInt(a.Nomor_Urut, 10);
        const nb = parseInt(b.Nomor_Urut, 10);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        if (!isNaN(na)) return -1;
        if (!isNaN(nb)) return 1;
        return String(a.Nama_Lengkap || '').localeCompare(String(b.Nama_Lengkap || ''));
      };

      putriList.sort(byNomorUrutIndiv);
      putraList.sort(byNomorUrutIndiv);

      if (putriList.length > 0 && putraList.length > 0) {
        const maxLen = Math.max(putriList.length, putraList.length);
        for (let i = 0; i < maxLen; i++) {
          if (i < putriList.length) finalOrderedEntries.push(putriList[i]);
          if (i < putraList.length) finalOrderedEntries.push(putraList[i]);
        }
      } else {
        finalOrderedEntries.push(...putriList, ...putraList);
      }
    }

    for (let gi = groupStartLen; gi < finalOrderedEntries.length; gi++) {
      finalOrderedEntries[gi].__group = groupKey;
    }
  });

  const perKelas = !selectedCabang || selectedCabang === 'ALL';
  const kelasOf = (e) => String(
    (e.isRegu ? e.Kelas : (e.Kelas_Kategori || e.Tingkat)) || e.Kelas_Kategori || e.Tingkat || 'Tanpa Kelas'
  ).trim();
  const numOf = (e) => {
    const n = parseInt(String(e.Nomor_Urut || '').replace(/\D/g, ''), 10);
    return Number.isNaN(n) ? Infinity : n;
  };
  if (perKelas) {
    finalOrderedEntries.forEach(e => { e.__group = kelasOf(e); });
    finalOrderedEntries.sort((a, b) => {
      const ka = kelasOf(a), kb = kelasOf(b);
      if (ka !== kb) return ka.localeCompare(kb, 'id', { numeric: true });
      const ca = String(a.Cabang_Lomba || ''), cb = String(b.Cabang_Lomba || '');
      if (ca !== cb) return ca.localeCompare(cb, 'id');
      return numOf(a) - numOf(b);
    });
  }

  return { finalOrderedEntries, perKelas };
}

function formatEntryRow(entry, no, perKelas) {
  if (entry.isRegu) {
    const memberListText = entry.members.map((m, mIdx) => {
      const cleanName = (m.Nama_Lengkap || '').trim();
      let roleSuffix = '';
      if (/syarhil/i.test(entry.Cabang_Lomba)) {
        const cat = String(m.Catatan || m.label || '');
        if (/pensyarah/i.test(cat)) roleSuffix = ' (Pensyarah)';
        else if (/tilawah/i.test(cat)) roleSuffix = ' (Tilawah)';
        else if (/terjemah/i.test(cat)) roleSuffix = ' (Terjemah)';
      } else if (entry.isDuet || /duet/i.test(m.Catatan || m.kategoriDetail || '')) {
        const cat = String(m.Catatan || m.label || '');
        const s1 = /santri\s*1/i.test(cat);
        const s2 = /santri\s*2/i.test(cat);
        roleSuffix = s1 ? ' (Duet 1)' : s2 ? ' (Duet 2)' : ' (Duet)';
      }
      return `${mIdx + 1}. ${cleanName}${roleSuffix}`;
    }).join('\n');

    return [
      String(no),
      entry.Nomor_Urut ? String(entry.Nomor_Urut) : '-',
      perKelas ? (entry.Cabang_Lomba || '-') : (entry.Kelas || '-'),
      memberListText || '-'
    ];
  }

  let displayName = entry.Nama_Lengkap || '-';
  if (/pidato|mc/i.test(entry.Cabang_Lomba || '') && /(\s*&\s*|\s+DAN\s+)/i.test(displayName)) {
    const parts = displayName.split(/\s*(?:&|\bDAN\b)\s*/i).map(p => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      displayName = `1. ${parts[0]} (Duet 1)\n2. ${parts[1]} (Duet 2)`;
    }
  }

  return [
    String(no),
    entry.Nomor_Urut ? String(entry.Nomor_Urut) : '-',
    perKelas ? (entry.Cabang_Lomba || '-') : (entry.Kelas_Kategori || entry.Tingkat || '-'),
    displayName
  ];
}

/**
 * Membuat file Word (.docx) Daftar Peserta lengkap dengan KOP resmi, tabel, dan TTD.
 */
export async function buildPesertaDocxBlob({ targetSantri, selectedTingkat = 'ALL', selectedCabang = 'ALL', todayStr }) {
  const { finalOrderedEntries, perKelas } = prepareOrderedEntries(targetSantri, selectedCabang);
  const kopBytes = await getKopBytes();
  const subtitleLine = buildCabangTingkatLine(selectedCabang, selectedTingkat);

  const dateLabel = todayStr || new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const groupCounts = {};
  finalOrderedEntries.forEach(e => {
    groupCounts[e.__group] = (groupCounts[e.__group] || 0) + 1;
  });
  const showSections = Object.keys(groupCounts).length > 1;

  // Lebar total halaman A4 (210mm) - margin kiri kanan 14.5mm*2 = 181mm = ~10263 twips
  const colWidths = [
    convertMillimetersToTwip(14),
    convertMillimetersToTwip(32),
    convertMillimetersToTwip(48),
    convertMillimetersToTwip(87)
  ];

  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
  const cellBorders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
  const cellMargins = { top: 85, bottom: 85, left: 110, right: 110 };

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: ['NO.', 'NO. PESERTA', perKelas ? 'CABANG LOMBA' : 'KELAS', 'NAMA SANTRI'].map((text, idx) =>
      new TableCell({
        width: { size: colWidths[idx], type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, fill: '075B45' },
        borders: cellBorders,
        margins: { top: 100, bottom: 100, left: 110, right: 110 },
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 19, font: 'Calibri' })]
          })
        ]
      })
    )
  });

  const rows = [headerRow];
  let lastGroup = null;
  let sectionNo = 0;

  finalOrderedEntries.forEach(entry => {
    if (entry.__group !== lastGroup) {
      lastGroup = entry.__group;
      sectionNo = 0;
      if (showSections) {
        const [cab, tkt] = String(entry.__group || '').split('___');
        const secText = perKelas
          ? `${entry.__group}  (${groupCounts[entry.__group]} peserta)`
          : `${cab || '-'} - ${tkt || '-'}  (${groupCounts[entry.__group]} peserta)`;
        rows.push(
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                columnSpan: 4,
                shading: { type: ShadingType.CLEAR, fill: 'EBEBEB' },
                borders: cellBorders,
                margins: cellMargins,
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: secText, bold: true, size: 19, font: 'Calibri', color: '000000' })]
                  })
                ]
              })
            ]
          })
        );
      }
    }

    sectionNo++;
    const cols = formatEntryRow(entry, sectionNo, perKelas);
    rows.push(
      new TableRow({
        cantSplit: true,
        children: cols.map((val, cIdx) => {
          const lines = String(val || '-').split('\n');
          const align = (cIdx === 0 || cIdx === 1) ? AlignmentType.CENTER : AlignmentType.LEFT;
          const isBold = cIdx === 1 || cIdx === 3;
          const size = cIdx === 1 ? 21 : 19;
          return new TableCell({
            width: { size: colWidths[cIdx], type: WidthType.DXA },
            borders: cellBorders,
            margins: cellMargins,
            verticalAlign: VerticalAlign.CENTER,
            children: lines.map(line =>
              new Paragraph({
                alignment: align,
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: line, bold: isBold, size, font: 'Calibri', color: '000000' })]
              })
            )
          });
        })
      })
    );
  });

  const children = [];

  if (kopBytes) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 120 },
        children: [
          new ImageRun({
            data: kopBytes,
            transformation: { width: 684, height: 130 },
            type: 'jpg'
          })
        ]
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 20 },
      children: [
        new TextRun({
          text: 'DAFTAR PESERTA MUSABAQOH AKHIRUSSANAH',
          bold: true,
          size: 25,
          font: 'Calibri',
          color: '000000'
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: 'Tahun 1447 H / 2026 M',
          size: 19,
          font: 'Calibri',
          color: '475569'
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 180 },
      children: [
        new TextRun({
          text: subtitleLine,
          bold: true,
          size: 21,
          font: 'Calibri',
          color: '054736'
        })
      ]
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows
    }),
    // Blok Tanda Tangan (rata kanan lewat tabel 2 kolom tanpa garis)
    new Paragraph({ spacing: { before: 240, after: 0 }, children: [] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE }
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 58, type: WidthType.PERCENTAGE },
              borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
              children: [new Paragraph({ children: [] })]
            }),
            new TableCell({
              width: { size: 42, type: WidthType.PERCENTAGE },
              borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 40 },
                  children: [new TextRun({ text: `Putak, ${dateLabel}`, size: 20, font: 'Calibri' })]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 900 },
                  children: [new TextRun({ text: 'Ketua Panitia Musabaqoh,', size: 20, font: 'Calibri' })]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: 'Ust. Danil Ali Sabila',
                      bold: true,
                      size: 20,
                      font: 'Calibri',
                      underline: { type: UnderlineType.SINGLE }
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297)
            },
            margin: {
              top: convertMillimetersToTwip(10),
              bottom: convertMillimetersToTwip(15),
              left: convertMillimetersToTwip(14.5),
              right: convertMillimetersToTwip(14.5)
            }
          }
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `Panitia Musabaqoh Akhirussanah 1447 H / 2026 M  |  Dicetak: ${dateLabel}  |  Halaman `,
                    size: 16,
                    color: '64748B',
                    font: 'Calibri'
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B', font: 'Calibri' }),
                  new TextRun({ text: ' dari ', size: 16, color: '64748B', font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B', font: 'Calibri' })
                ]
              })
            ]
          })
        },
        children
      }
    ]
  });

  return Packer.toBlob(doc);
}

/**
 * Mengemas file Word terpisah per (Tingkat x Cabang) dalam 1 file ZIP.
 * Struktur: `{Nama Tingkat}/01. Peserta {Nama Cabang}.docx`
 */
export async function buildAllPesertaZipBlob({ registrations, selectedTingkat = 'ALL', matchTingkatFilter, todayStr }) {
  const verified = registrations.filter(item => item.Status === 'Terverifikasi');

  const TINGKAT_BUCKETS = [
    'Tingkat Ula',
    'Tingkat Wustho',
    'Tingkat MI (Kelas 1 & 2)',
    'Tingkat MI (Kelas 3 & 4)',
    'Tingkat MI (Kelas 5 & 6)',
    'Tingkat MHQ'
  ];

  const targetBuckets = (!selectedTingkat || selectedTingkat === 'ALL')
    ? TINGKAT_BUCKETS
    : selectedTingkat === 'Tingkat MI'
    ? ['Tingkat MI (Kelas 1 & 2)', 'Tingkat MI (Kelas 3 & 4)', 'Tingkat MI (Kelas 5 & 6)']
    : [selectedTingkat];

  const cabangOrder = Array.from(new Set(CABANG_LOMBA_LIST.map(c => c.name)));
  const zip = new JSZip();
  let totalFiles = 0;

  for (const bucketLabel of targetBuckets) {
    const bucketItems = verified.filter(item => matchTingkatFilter(item, bucketLabel));
    if (bucketItems.length === 0) continue;

    // Kumpulkan cabang unik di tingkat ini sesuai urutan resmi CABANG_LOMBA_LIST
    const presentCabangs = [];
    cabangOrder.forEach(cName => {
      if (bucketItems.some(it => isSameCabang(it.Cabang_Lomba, cName))) {
        presentCabangs.push(cName);
      }
    });
    bucketItems.forEach(it => {
      const cRaw = String(it.Cabang_Lomba || '').trim();
      if (cRaw && !presentCabangs.some(pc => isSameCabang(pc, cRaw))) {
        presentCabangs.push(cRaw);
      }
    });

    const folderName = sanitizeFilePart(bucketLabel);
    const folder = zip.folder(folderName);

    for (let i = 0; i < presentCabangs.length; i++) {
      const cabangName = presentCabangs[i];
      const cabangItems = bucketItems.filter(it => isSameCabang(it.Cabang_Lomba, cabangName));
      if (cabangItems.length === 0) continue;

      const prefix = String(i + 1).padStart(2, '0');
      const fileName = `${prefix}. Peserta ${sanitizeFilePart(cabangName)}.docx`;
      const blob = await buildPesertaDocxBlob({
        targetSantri: cabangItems,
        selectedTingkat: bucketLabel,
        selectedCabang: cabangName,
        todayStr
      });
      folder.file(fileName, blob);
      totalFiles++;
    }
  }

  if (totalFiles === 0) {
    return { zipBlob: null, totalFiles: 0 };
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { zipBlob, totalFiles };
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
