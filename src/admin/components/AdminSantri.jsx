import React, { useState, useEffect, useMemo } from 'react';
import Swal from 'sweetalert2';
import confetti from 'canvas-confetti';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Users, 
  Dices, 
  Search, 
  Eye, 
  X,
  RotateCcw,
  FileText,
  Layers,
  Trophy,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  RefreshCw,
  UserCheck,
  UserPlus,
  CreditCard
} from 'lucide-react';
import { 
  updateStatus, 
  batchUpdateStatus,
  generateRandomQueueNumbers,
  getWaliKelasList,
  saveRegistration,
  updateRegistration,
  deleteRegistration,
  getSubKelasByTingkat,
  isSantriPutri
} from '../../shared/services/api';
import { CABANG_LOMBA_LIST, isSameCabang } from '../../shared/data/competitions';
import WhatsAppIcon from '../../shared/components/WhatsAppIcon';
import { drawOfficialKop } from '../../shared/utils/pdfKop';
import {
  buildCabangTingkatLine,
  buildPesertaDocxBlob,
  buildAllPesertaZipBlob,
  sanitizeFilePart,
  triggerBlobDownload
} from '../../shared/utils/pesertaExport';
import {
  buildKartuPesertaList,
  generateKartuPesertaPdf
} from '../../shared/utils/kartuPesertaExport';
import { buildWaUrl, normalizePhoneLocal08 } from '../../shared/utils/phone';
import { escapeHtml } from '../../shared/utils/sanitize';
import BulkWhatsAppDialog from './BulkWhatsAppDialog';

export default function AdminSantri({ 
  registrations = [], 
  onRefresh, 
  searchTerm: parentSearch = '',
  setSearchTerm
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [filterTingkat, setFilterTingkat] = useState('ALL');
  const [filterWaliKelas, setFilterWaliKelas] = useState('ALL');
  const [statusTab, setStatusTab] = useState('ALL');
  const [filterGender, setFilterGender] = useState('ALL');
  const [filterLottery, setFilterLottery] = useState('ALL'); // 'ALL' | 'ASSIGNED' | 'UNASSIGNED'

  // Pagination State (Default 25 Data Per Halaman untuk kenyamanan operasional panitia)
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [statusProcessingId, setStatusProcessingId] = useState(null);

  // Modal Detail Santri
  const [selectedSantri, setSelectedSantri] = useState(null);

  // Modal Unduh PDF Modern
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadTingkat, setDownloadTingkat] = useState('ALL');
  const [downloadCabang, setDownloadCabang] = useState('ALL');
  const [downloadWali, setDownloadWali] = useState('ALL');
  const [isDownloading, setIsDownloading] = useState(false);

  // Modal Cetak Kartu ID Peserta (Horizontal 86 x 54 mm)
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cardTingkat, setCardTingkat] = useState('ALL');
  const [cardCabang, setCardCabang] = useState('ALL');
  const [cardKelas, setCardKelas] = useState('ALL');
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);

  const cardPreviewList = useMemo(() => {
    return buildKartuPesertaList(registrations, {
      filterTingkat: cardTingkat,
      filterCabang: cardCabang,
      filterKelas: cardKelas
    });
  }, [registrations, cardTingkat, cardCabang, cardKelas]);

  const cardAvailableKelas = useMemo(() => {
    const setKls = new Set();
    (registrations || []).forEach((r) => {
      if (String(r.Status || '').trim() !== 'Terverifikasi') return;
      const no = String(r.Nomor_Urut || '').trim();
      if (!no || isNaN(Number(no)) || Number(no) <= 0) return;
      if (cardTingkat !== 'ALL') {
        const t = String(r.Tingkat || '').toLowerCase();
        const f = cardTingkat.toLowerCase();
        if (f.includes('ula') && !t.includes('ula')) return;
        if (f.includes('wustho') && !t.includes('wustho')) return;
        if (f.includes('ulya') && !t.includes('ulya')) return;
        if (f.includes('mhq') && !t.includes('mhq')) return;
        if ((f === 'mi' || f.includes('tingkat mi')) && !(t === 'mi' || t.includes('tingkat mi'))) return;
      }
      const kls = String(r.Kelas_Diniyah || r.Kelas_Kategori || '').trim();
      if (kls) setKls.add(kls);
    });
    return Array.from(setKls).sort((a, b) => a.localeCompare(b, 'id'));
  }, [registrations, cardTingkat]);

  const handleDownloadKartuPdf = async () => {
    if (!cardPreviewList.length) {
      Swal.fire({
        icon: 'warning',
        title: 'Tidak Ada Kartu',
        text: 'Tidak ada peserta Terverifikasi yang sudah memiliki nomor peserta pada filter ini.',
        confirmButtonColor: '#065f46'
      });
      return;
    }
    try {
      setIsGeneratingCards(true);
      const tPart = cardTingkat === 'ALL' ? 'Semua_Tingkat' : sanitizeFilePart(cardTingkat);
      const cPart = cardCabang === 'ALL' ? 'Semua_Cabang' : sanitizeFilePart(cardCabang);
      const kPart = cardKelas === 'ALL' ? '' : `_${sanitizeFilePart(cardKelas)}`;
      await generateKartuPesertaPdf(cardPreviewList, {
        fileName: `Kartu_Peserta_${tPart}_${cPart}${kPart}.pdf`
      });
      Swal.fire({
        icon: 'success',
        title: 'Kartu ID Siap Cetak!',
        text: `${cardPreviewList.length} kartu peserta (${Math.ceil(cardPreviewList.length / 8)} halaman A4) berhasil diunduh.`,
        timer: 2500,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Gagal Membuat Kartu PDF',
        text: err?.message || 'Terjadi kesalahan saat menyusun PDF kartu peserta.',
        confirmButtonColor: '#065f46'
      });
    } finally {
      setIsGeneratingCards(false);
    }
  };

  // Modal Kirim WhatsApp Massal
  const [isBulkWaOpen, setIsBulkWaOpen] = useState(false);

  // Modal Edit Santri State
  const [editingSantri, setEditingSantri] = useState(null);
  const [editForm, setEditForm] = useState({
    Nama_Lengkap: '',
    Jenis_Kelamin: 'L',
    Tingkat: 'Ula',
    Kelas_Kategori: '',
    Cabang_Lomba: '',
    Wali_Kelas: '',
    Nomor_WA: '',
    Nomor_Urut: '',
    Status: 'Pending',
    Catatan: ''
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Modal Tambah Pendaftar Baru State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    Nama_Lengkap: '',
    Jenis_Kelamin: 'L',
    Tingkat: 'Tingkat Ula',
    Kelas_Kategori: '',
    Cabang_Lomba: 'MQK',
    Detail_Cabang: '',
    Wali_Kelas: '',
    Nomor_WA: '',
    Status: 'Terverifikasi',
    Catatan: ''
  });
  const [isSavingAdd, setIsSavingAdd] = useState(false);
  const [addError, setAddError] = useState('');

  const subKelasData = useMemo(() => {
    try {
      return getSubKelasByTingkat();
    } catch (e) {
      return {};
    }
  }, []);

  const handleOpenEdit = (item) => {
    setEditingSantri(item);
    setEditForm({
      Nama_Lengkap: item.Nama_Lengkap || '',
      Jenis_Kelamin: item.Jenis_Kelamin || 'L',
      Tingkat: item.Tingkat || 'Ula',
      Kelas_Kategori: item.Kelas_Kategori || '',
      Cabang_Lomba: item.Cabang_Lomba || '',
      Detail_Cabang: item.Detail_Cabang || '',
      Wali_Kelas: item.Wali_Kelas || '',
      Nomor_WA: normalizePhoneLocal08(item.Nomor_WA || ''),
      Nomor_Urut: item.Nomor_Urut || '',
      Status: item.Status || 'Pending',
      Catatan: item.Catatan || ''
    });
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm.Nama_Lengkap.trim()) {
      setEditError('Nama lengkap santri tidak boleh kosong.');
      return;
    }
    try {
      setIsSavingEdit(true);
      setEditError('');
      const cleanForm = {
        ...editForm,
        Nama_Lengkap: editForm.Nama_Lengkap.trim().toUpperCase(),
        Nama_Santri: editForm.Nama_Lengkap.trim().toUpperCase(),
        Kelas_Diniyah: editForm.Kelas_Kategori,
        Nomor_WA: normalizePhoneLocal08(editForm.Nomor_WA || '')
      };
      await updateRegistration(editingSantri.ID_Pendaftaran, cleanForm, {
        rowIndex: editingSantri.rowIndex,
        Nama_Santri: editingSantri.Nama_Lengkap || editingSantri.Nama_Santri,
        Cabang_Lomba: editingSantri.Cabang_Lomba
      });
      Swal.fire({
        icon: 'success',
        title: 'Berhasil Disimpan!',
        text: `Data ${cleanForm.Nama_Lengkap} (${editingSantri.ID_Pendaftaran}) telah diperbarui di website & Google Sheets.`,
        timer: 2000,
        showConfirmButton: false
      });
      setEditingSantri(null);
      if (onRefresh) onRefresh();
    } catch (err) {
      setEditError('Gagal menyimpan perubahan: ' + err.message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const resolveWaliAndWa = (kelasName) => {
    const target = String(kelasName || '').trim();
    const masterWali = (getWaliKelasList() || []).find(w => w.kelas === target);
    const regWithWa = (registrations || []).find(
      r => String(r.Kelas_Diniyah || r.Kelas_Kategori || '').trim() === target && String(r.Nomor_WA || '').trim()
    );
    const regAny = regWithWa || (registrations || []).find(
      r => String(r.Kelas_Diniyah || r.Kelas_Kategori || '').trim() === target
    );
    const wali = masterWali?.nama || regAny?.Wali_Kelas || '';
    const rawWa = regWithWa?.Nomor_WA || masterWali?.kontak || masterWali?.wa || '';
    return {
      wali,
      wa: rawWa ? normalizePhoneLocal08(rawWa) : ''
    };
  };

  const handleOpenAddModal = () => {
    const defaultTingkat = 'Tingkat Ula';
    const defaultClasses = subKelasData.ula || [];
    const defaultKelas = defaultClasses[0] || '';
    const { wali, wa } = resolveWaliAndWa(defaultKelas);
    setAddForm({
      Nama_Lengkap: '',
      Jenis_Kelamin: defaultKelas.toLowerCase().includes('putri') ? 'P' : 'L',
      Tingkat: defaultTingkat,
      Kelas_Kategori: defaultKelas,
      Cabang_Lomba: 'MQK',
      Detail_Cabang: '',
      Wali_Kelas: wali,
      Nomor_WA: wa,
      Status: 'Terverifikasi',
      Catatan: ''
    });
    setAddError('');
    setIsAddModalOpen(true);
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    const namaClean = addForm.Nama_Lengkap.trim().toUpperCase();
    if (!namaClean) {
      setAddError('Nama lengkap santri tidak boleh kosong.');
      return;
    }
    if (!addForm.Kelas_Kategori.trim()) {
      setAddError('Kelas Diniyah / MI wajib dipilih.');
      return;
    }
    if (!addForm.Cabang_Lomba.trim()) {
      setAddError('Cabang Lomba wajib dipilih.');
      return;
    }
    try {
      setIsSavingAdd(true);
      setAddError('');
      const saved = await saveRegistration({
        namaSantri: namaClean,
        jenisKelamin: addForm.Jenis_Kelamin || 'L',
        tingkat: addForm.Tingkat,
        kelasKategori: addForm.Kelas_Kategori.trim(),
        cabangLomba: addForm.Cabang_Lomba.trim(),
        detailCabang: addForm.Detail_Cabang.trim(),
        waliKelas: addForm.Wali_Kelas.trim(),
        nomorWA: normalizePhoneLocal08(addForm.Nomor_WA || ''),
        status: addForm.Status || 'Terverifikasi',
        catatan: addForm.Catatan.trim()
      });

      if (saved?.skipped) {
        Swal.fire({
          icon: 'info',
          title: 'Santri Sudah Terdaftar',
          text: `${namaClean} pada cabang ${addForm.Cabang_Lomba} (${addForm.Kelas_Kategori}) sudah ada dengan ID ${saved.ID_Pendaftaran}.`,
          confirmButtonColor: '#065f46'
        });
        setIsAddModalOpen(false);
        return;
      }

      if (addForm.Status === 'Terverifikasi' && saved?.ID_Pendaftaran) {
        await updateStatus(saved.ID_Pendaftaran, 'Terverifikasi', {
          Nama_Santri: namaClean,
          Cabang_Lomba: addForm.Cabang_Lomba.trim()
        });
      }

      Swal.fire({
        icon: 'success',
        title: 'Pendaftar Ditambahkan!',
        text: `${namaClean} (${saved?.ID_Pendaftaran || 'Baru'}) berhasil ditambahkan ke database.`,
        timer: 2000,
        showConfirmButton: false
      });
      setIsAddModalOpen(false);
      if (onRefresh) onRefresh();
    } catch (err) {
      setAddError('Gagal menambahkan pendaftar: ' + (err?.message || 'Terjadi kesalahan.'));
    } finally {
      setIsSavingAdd(false);
    }
  };

  const handleDeleteSantri = async (item) => {
    const result = await Swal.fire({
      title: 'Hapus Santri?',
      html: `Apakah Anda yakin ingin menghapus santri <strong>${escapeHtml(item.Nama_Lengkap)}</strong> (${escapeHtml(item.ID_Pendaftaran)})?<br/><span class="text-xs text-rose-600">Data juga akan terhapus dari Google Sheets.</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Hapus Data',
      cancelButtonText: 'Batal'
    });

    if (result.isConfirmed) {
      try {
        await deleteRegistration(item.ID_Pendaftaran, {
          rowIndex: item.rowIndex,
          Nama_Santri: item.Nama_Lengkap || item.Nama_Santri
        });
        Swal.fire({
          icon: 'success',
          title: 'Terhapus!',
          text: `Data ${item.Nama_Lengkap} telah dihapus.`,
          timer: 1800,
          showConfirmButton: false
        });
        if (onRefresh) onRefresh();
      } catch (err) {
        Swal.fire('Gagal!', err.message, 'error');
      }
    }
  };

  const effectiveSearch = localSearch || parentSearch;

  // Daftar Semua Wali Kelas (Master + Data Registrasi)
  const allWaliKelas = useMemo(() => {
    let list = [];
    try {
      const fromApi = getWaliKelasList() || [];
      list = fromApi.map(item => (typeof item === 'string' ? item : item.nama)).filter(Boolean);
    } catch (e) {
      console.error(e);
    }
    const fromRegs = registrations.map(r => r.Wali_Kelas).filter(Boolean);
    return Array.from(new Set([...list, ...fromRegs])).sort((a, b) => a.localeCompare(b, 'id'));
  }, [registrations]);

  // Helper pencocokan tingkat (mendukung pengelompokan MI Kelas 1&2, 3&4, 5&6)
  const matchTingkatFilter = (item, selectedTingkat) => {
    if (!selectedTingkat || selectedTingkat === 'ALL') return true;
    const t = String(item?.Tingkat || '').toLowerCase();
    const k = String(item?.Kelas_Kategori || '').toLowerCase();
    const s = selectedTingkat.toLowerCase();
    const isMi = t === 'mi' || t.includes('tingkat mi');
    if (s === 'tingkat mi (kelas 1 & 2)') return isMi && /kelas\s*[12]\b/.test(k);
    if (s === 'tingkat mi (kelas 3 & 4)') return isMi && /kelas\s*[34]\b/.test(k);
    if (s === 'tingkat mi (kelas 5 & 6)') return isMi && /kelas\s*[56]\b/.test(k);
    if (s === 'tingkat mi') return isMi;
    return t.includes(s) || s.includes(t);
  };

  // Daftar Opsi Wali Kelas yang relevan dengan Tingkat yang dipilih
  const filteredWaliOptions = useMemo(() => {
    if (filterTingkat === 'ALL') return allWaliKelas;
    const tLower = filterTingkat.toLowerCase();

    const master = getWaliKelasList() || [];
    const matchingMaster = master
      .filter(w => {
        if (tLower.startsWith('tingkat mi')) {
          const k = String(w.kelas || '').toLowerCase();
          if (w.tingkat !== 'mi') return false;
          if (tLower.includes('1 & 2')) return /kelas\s*[12]\b/.test(k);
          if (tLower.includes('3 & 4')) return /kelas\s*[34]\b/.test(k);
          if (tLower.includes('5 & 6')) return /kelas\s*[56]\b/.test(k);
          return true;
        }
        return (w.tingkat || '').toLowerCase().includes(tLower) || tLower.includes((w.tingkat || '').toLowerCase());
      })
      .map(w => w.nama);

    const matchingRegs = registrations
      .filter(r => matchTingkatFilter(r, filterTingkat))
      .map(r => r.Wali_Kelas);

    const combined = Array.from(new Set([...matchingMaster, ...matchingRegs])).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));
    return combined.length > 0 ? combined : allWaliKelas;
  }, [filterTingkat, allWaliKelas, registrations]);

  // Handler Ganti Tingkat: reset Wali Kelas jika tidak ada dalam opsi relevan
  const handleTingkatChange = (newTingkat) => {
    setFilterTingkat(newTingkat);
    if (filterWaliKelas !== 'ALL' && newTingkat !== 'ALL') {
      const tLower = newTingkat.toLowerCase();
      const master = getWaliKelasList() || [];
      const isRelevant = master.some(w => {
        if (w.nama !== filterWaliKelas) return false;
        if (tLower.startsWith('tingkat mi')) {
          const k = String(w.kelas || '').toLowerCase();
          if (w.tingkat !== 'mi') return false;
          if (tLower.includes('1 & 2')) return /kelas\s*[12]\b/.test(k);
          if (tLower.includes('3 & 4')) return /kelas\s*[34]\b/.test(k);
          if (tLower.includes('5 & 6')) return /kelas\s*[56]\b/.test(k);
          return true;
        }
        return (w.tingkat || '').toLowerCase().includes(tLower) || tLower.includes((w.tingkat || '').toLowerCase());
      });
      if (!isRelevant) {
        setFilterWaliKelas('ALL');
      }
    }
  };

  // Status apakah ada filter aktif
  const isFilterActive = filterTingkat !== 'ALL' || filterWaliKelas !== 'ALL' || filterGender !== 'ALL' || filterLottery !== 'ALL' || localSearch.trim() !== '' || parentSearch.trim() !== '' || statusTab !== 'ALL';

  const handleResetFilters = () => {
    setLocalSearch('');
    if (setSearchTerm) setSearchTerm('');
    setFilterTingkat('ALL');
    setFilterWaliKelas('ALL');
    setFilterGender('ALL');
    setFilterLottery('ALL');
    setStatusTab('ALL');
    setSelectedIds(new Set());
  };

  // Filter Data
  const filteredData = registrations.filter(item => {
    if (effectiveSearch) {
      const q = effectiveSearch.toLowerCase();
      const matchText = (
        (item.Nama_Lengkap || '').toLowerCase().includes(q) ||
        (item.Wali_Kelas || '').toLowerCase().includes(q) ||
        (item.ID_Pendaftaran || '').toLowerCase().includes(q) ||
        (item.Nomor_Urut || '').includes(q) ||
        (item.Cabang_Lomba || '').toLowerCase().includes(q) ||
        (item.Kelas_Kategori || '').toLowerCase().includes(q) ||
        (item.Tingkat || '').toLowerCase().includes(q) ||
        normalizePhoneLocal08(item.Nomor_WA || '').includes(q)
      );
      if (!matchText) return false;
    }

    if (!matchTingkatFilter(item, filterTingkat)) return false;

    if (filterWaliKelas !== 'ALL') {
      if ((item.Wali_Kelas || '').trim() !== filterWaliKelas.trim()) return false;
    }

    if (statusTab !== 'ALL') {
      if (item.Status !== statusTab) return false;
    }

    if (filterGender !== 'ALL') {
      if (item.Jenis_Kelamin !== filterGender) return false;
    }

    if (filterLottery === 'ASSIGNED') {
      if (!item.Nomor_Urut || String(item.Nomor_Urut).trim() === '') return false;
    } else if (filterLottery === 'UNASSIGNED') {
      if (item.Nomor_Urut && String(item.Nomor_Urut).trim() !== '') return false;
    }

    return true;
  });

  // Reset halaman ke 1 jika filter atau pencarian berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearch, filterTingkat, filterWaliKelas, statusTab, filterGender, filterLottery, itemsPerPage]);

  // Hitung total halaman & slice data per halaman
  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage, itemsPerPage]);

  const startIndex = filteredData.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(currentPage * itemsPerPage, filteredData.length);

  const countAll = registrations.length;
  const countVerified = registrations.filter(r => r.Status === 'Terverifikasi').length;
  const countPending = registrations.filter(r => r.Status === 'Pending').length;
  const countRejected = registrations.filter(r => r.Status === 'Ditolak').length;

  const getRowKey = (item) => {
    if (!item) return '';
    return item.rowIndex ? `row-${item.rowIndex}` : String(item.ID_Pendaftaran || '').trim();
  };

  const handleQuickStatus = async (target, newStatus) => {
    const isObj = target && typeof target === 'object';
    const itemObj = isObj ? target : null;
    const cleanId = String(isObj ? (target.ID_Pendaftaran || '') : (target || '')).trim();
    const rowKey = isObj ? getRowKey(target) : cleanId;
    if (!cleanId && !itemObj?.rowIndex) return;

    setStatusProcessingId(rowKey);
    try {
      await updateStatus(cleanId, newStatus, itemObj);
      const isAccepted = newStatus === 'Terverifikasi';

      Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 1800,
        timerProgressBar: true
      }).fire({
        icon: isAccepted ? 'success' : 'info',
        title: isAccepted ? 'Santri Diterima (Terverifikasi)' : 'Status Dikembalikan ke Pending'
      });

      if (selectedSantri && getRowKey(selectedSantri) === rowKey) {
        setSelectedSantri(prev => prev ? { ...prev, Status: newStatus } : null);
      }

      if (onRefresh) onRefresh();
    } catch (e) {
      Swal.fire({
        icon: 'error',
        title: 'Gagal Memperbarui Status',
        text: e.message || 'Terjadi kendala saat memperbarui status santri.'
      });
    } finally {
      setStatusProcessingId(null);
    }
  };

  // Bulk Action Handlers (Menggunakan RowKey Unik + RowMeta Akurat)
  const getSelectedRegistrations = () => {
    return registrations.filter(item => selectedIds.has(getRowKey(item)));
  };

  const handleToggleSelectAllVisible = () => {
    const visibleKeys = paginatedData.map(d => getRowKey(d)).filter(Boolean);
    const allSelected = visibleKeys.length > 0 && visibleKeys.every(k => selectedIds.has(k));
    
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allSelected) {
        visibleKeys.forEach(k => next.delete(k));
      } else {
        visibleKeys.forEach(k => next.add(k));
      }
      return next;
    });
  };

  const handleToggleSelectOne = (rowKey) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  };

  const handleBulkVerify = async () => {
    const selectedItems = getSelectedRegistrations();
    if (selectedItems.length === 0) return;
    setIsBulkProcessing(true);
    try {
      await batchUpdateStatus(selectedItems, 'Terverifikasi');
      setSelectedIds(new Set());
      Swal.fire({
        icon: 'success',
        title: 'Verifikasi Berhasil!',
        text: `${selectedItems.length} santri berhasil diverifikasi serentak.`,
        timer: 2000,
        showConfirmButton: false
      });
      if (onRefresh) onRefresh();
    } catch (e) {
      Swal.fire('Gagal!', 'Terjadi kesalahan saat verifikasi: ' + e.message, 'error');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkPending = async () => {
    const selectedItems = getSelectedRegistrations();
    if (selectedItems.length === 0) return;
    setIsBulkProcessing(true);
    try {
      await batchUpdateStatus(selectedItems, 'Pending');
      setSelectedIds(new Set());
      Swal.fire({
        icon: 'success',
        title: 'Status Diperbarui!',
        text: `${selectedItems.length} santri dikembalikan ke status Pending.`,
        timer: 2000,
        showConfirmButton: false
      });
      if (onRefresh) onRefresh();
    } catch (e) {
      Swal.fire('Gagal!', 'Terjadi kesalahan: ' + e.message, 'error');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    const selectedItems = getSelectedRegistrations();
    if (selectedItems.length === 0) return;
    const confirm = await Swal.fire({
      title: `Hapus ${selectedItems.length} Santri Terpilih?`,
      html: `Apakah Anda yakin ingin menghapus <strong>${selectedItems.length} santri</strong> terpilih?<br/><span class="text-xs text-rose-600">Data akan dihapus permanen dari sistem dan Google Sheets.</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Hapus Data',
      cancelButtonText: 'Batal'
    });

    if (confirm.isConfirmed) {
      setIsBulkProcessing(true);
      try {
        let count = 0;
        for (const item of selectedItems) {
          await deleteRegistration(item.ID_Pendaftaran, {
            rowIndex: item.rowIndex,
            Nama_Santri: item.Nama_Lengkap || item.Nama_Santri
          });
          count++;
        }
        setSelectedIds(new Set());
        Swal.fire({
          icon: 'success',
          title: 'Terhapus!',
          text: `${count} santri telah dihapus dari sistem.`,
          timer: 2000,
          showConfirmButton: false
        });
        if (onRefresh) onRefresh();
      } catch (e) {
        Swal.fire('Gagal!', 'Sebagian data gagal dihapus: ' + e.message, 'error');
      } finally {
        setIsBulkProcessing(false);
      }
    }
  };

  // ==========================================
  // 1. PENGUNDIAN NOMOR URUT DENGAN SWEETALERT2
  // ==========================================
  const handleOpenLotteryModal = async () => {
    const verifiedList = registrations.filter(r => r.Status === 'Terverifikasi');

    if (verifiedList.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Belum Ada Santri Terverifikasi',
        text: 'Hanya santri dengan status "Terverifikasi" yang dapat diundi nomor pesertanya. Silakan verifikasi pendaftaran terlebih dahulu.',
        confirmButtonColor: '#065f46',
        confirmButtonText: 'Mengerti'
      });
      return;
    }

    const emptyNumCount = verifiedList.filter(r => !r.Nomor_Urut || !String(r.Nomor_Urut).trim() || Number(r.Nomor_Urut) <= 0).length;

    let maxNomor = 0;
    let maxNomorRaw = '';
    (registrations || []).forEach(r => {
      const raw = String(r.Nomor_Urut || '').trim();
      const num = Number(raw);
      if (raw && !isNaN(num) && num > maxNomor) {
        maxNomor = num;
        maxNomorRaw = raw;
      }
    });
    const nextStartNumber = maxNomor > 0 ? maxNomor + 1 : 1;

    const { value: formValues } = await Swal.fire({
      title: 'Undi Nomor Peserta',
      html: `
        <div style="text-align: left; font-size: 13px; color: #475569; margin-top: 8px;">
          <p style="margin-bottom: 12px; color: #334155;">
            Pengundian acak untuk santri berstatus <strong>Terverifikasi</strong>.
          </p>
          <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #1e293b;">
            Mode Pengundian:
          </label>
          <select id="swal-only-empty" style="width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 12.5px; background-color: #fff; margin-bottom: 10px;">
            <option value="true" selected>Hanya yang belum punya nomor (${emptyNumCount} baris kosong) — nomor lama tetap</option>
            <option value="false">Undi ulang semua (${verifiedList.length} terverifikasi) — acak ulang nomor lama</option>
          </select>

          <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #1e293b;">
            Nomor Peserta Dimulai Dari:
          </label>
          <input id="swal-start-num" type="number" min="1" value="${nextStartNumber}" placeholder="Contoh: 1, 50, atau 100" style="width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-weight: bold; font-family: monospace; font-size: 15px; margin-bottom: 4px;" />
          <p id="swal-last-info" style="font-size: 11px; color: #0369a1; margin-bottom: 10px;">
            ${maxNomor > 0
              ? `Nomor peserta terakhir saat ini: <strong>${maxNomorRaw}</strong> (otomatis lanjut mulai <strong>${nextStartNumber}</strong>)`
              : 'Belum ada nomor peserta sebelumnya (mulai dari <strong>1</strong>)'}
          </p>

          <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #1e293b;">
            Jumlah Digit Nomor:
          </label>
          <select id="swal-digits" style="width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; background-color: #fff; margin-bottom: 4px;">
            <option value="1">Tanpa angka nol di depan (1, 2, 3, ...)</option>
            <option value="2">2 digit (01, 02, 03, ...)</option>
            <option value="3" selected>3 digit (001, 002, 003, ...)</option>
            <option value="4">4 digit (0001, 0002, 0003, ...)</option>
            <option value="5">5 digit (00001, 00002, ...)</option>
          </select>
          <p id="swal-preview" style="font-size: 11px; color: #047857; margin-bottom: 14px;"></p>
          <p style="font-size: 11px; color: #64748b; margin-top: -8px; margin-bottom: 14px;">Bebas duplikat di seluruh cabang lomba (lomba beregu: 1 nomor peserta per regu).</p>
          
          <label style="display: block; font-weight: 600; margin-bottom: 4px; color: #1e293b;">
            Pilih Cabang Perlombaan:
          </label>
          <select id="swal-category" style="width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; background-color: #fff;">
            <option value="ALL">Semua Cabang Perlombaan (Global)</option>
            ${Array.from(new Set(CABANG_LOMBA_LIST.map(c => c.name))).map(name => `<option value="${name}">${name}</option>`).join('')}
          </select>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Mulai Undi',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#065f46',
      cancelButtonColor: '#94a3b8',
      didOpen: () => {
        const modeEl = document.getElementById('swal-only-empty');
        const startEl = document.getElementById('swal-start-num');
        const digitsEl = document.getElementById('swal-digits');
        const previewEl = document.getElementById('swal-preview');
        const lastInfoEl = document.getElementById('swal-last-info');
        const renderPreview = () => {
          const s = parseInt(startEl.value, 10);
          const d = parseInt(digitsEl.value, 10) || 1;
          if (isNaN(s) || s < 1) {
            previewEl.textContent = '';
            return;
          }
          previewEl.textContent = `Contoh nomor: ${[s, s + 1, s + 2].map(n => String(n).padStart(d, '0')).join(', ')}, ...`;
        };
        modeEl.addEventListener('change', () => {
          const isOnlyEmpty = modeEl.value === 'true';
          startEl.value = String(isOnlyEmpty ? nextStartNumber : 1);
          if (lastInfoEl) {
            lastInfoEl.style.display = isOnlyEmpty ? 'block' : 'none';
          }
          renderPreview();
        });
        startEl.addEventListener('input', renderPreview);
        digitsEl.addEventListener('change', renderPreview);
        renderPreview();
      },
      preConfirm: () => {
        const start = document.getElementById('swal-start-num').value.trim();
        const cat = document.getElementById('swal-category').value;
        const digits = parseInt(document.getElementById('swal-digits').value, 10) || 1;
        const onlyEmpty = document.getElementById('swal-only-empty').value === 'true';
        const numVal = parseInt(start, 10);
        if (isNaN(numVal) || numVal < 1) {
          Swal.showValidationMessage('Nomor awal harus berupa angka valid minimal 1!');
          return false;
        }
        return { startNumber: numVal, category: cat, digits, onlyEmpty };
      }
    });

    if (formValues) {
      try {
        Swal.fire({
          title: 'Sedang Mengundi...',
          text: 'Mengacak nomor peserta perlombaan santri...',
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });

        const result = await generateRandomQueueNumbers(formValues.category, formValues.startNumber, formValues.digits, formValues.onlyEmpty);
        if (!result || !result.success) {
          throw new Error(result?.message || 'Gagal mengundi nomor peserta di Google Sheets.');
        }
        if (onRefresh) onRefresh();

        Swal.hideLoading();
        Swal.close();

        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (e) {}

        Swal.fire({
          icon: result.countAssigned > 0 ? 'success' : 'info',
          title: result.countAssigned > 0 ? 'Pengundian Selesai!' : 'Tidak Ada yang Perlu Diundi',
          text: result.countAssigned > 0
            ? `Berhasil mengundi nomor peserta untuk ${result.countAssigned} peserta terverifikasi (nomor lama tetap dipertahankan).`
            : 'Semua peserta terverifikasi pada target yang dipilih sudah memiliki nomor peserta.',
          confirmButtonColor: '#065f46',
          confirmButtonText: 'Alhamdulillah',
          showConfirmButton: true,
          didOpen: () => {
            Swal.hideLoading();
          }
        });
      } catch (err) {
        Swal.hideLoading();
        Swal.fire({
          icon: 'error',
          title: 'Gagal Mengundi',
          text: err.message || 'Gagal mengundi nomor peserta.',
          confirmButtonColor: '#dc2626'
        });
      }
    }
  };

  // ==========================================
  // 2. UNDUH REKAP PDF RESMI DENGAN KOP & TTD
  // ==========================================
  const generateAndDownloadPdf = async (selectedTingkat = 'ALL', selectedCabang = 'ALL', selectedWali = 'ALL') => {
    try {
      // Hanya cetak santri resmi berstatus Terverifikasi
      let targetSantri = registrations.filter(item => item.Status === 'Terverifikasi');
      if (selectedTingkat && selectedTingkat !== 'ALL') {
        targetSantri = targetSantri.filter(item => matchTingkatFilter(item, selectedTingkat));
      }

      if (selectedCabang && selectedCabang !== 'ALL') {
        targetSantri = targetSantri.filter(item =>
          isSameCabang(item.Cabang_Lomba, selectedCabang)
        );
      }

      if (selectedWali && selectedWali !== 'ALL') {
        const wLower = selectedWali.toLowerCase();
        targetSantri = targetSantri.filter(item =>
          (item.Wali_Kelas || '').toLowerCase().includes(wLower) ||
          wLower.includes((item.Wali_Kelas || '').toLowerCase())
        );
      }

      if (targetSantri.length === 0) {
        Swal.fire({
          icon: 'info',
          title: 'Tidak Ada Data Terverifikasi',
          text: `Belum ada santri berstatus Terverifikasi pada filter yang dipilih (${selectedTingkat !== 'ALL' ? selectedTingkat : 'Semua Tingkat'}${selectedCabang !== 'ALL' ? ` - ${selectedCabang}` : ''}${selectedWali !== 'ALL' ? ` - ${selectedWali}` : ''}).`,
          confirmButtonColor: '#065f46'
        });
        return;
      }

      // Deteksi cabang lomba beregu (CCM, Syarhil Qur'an, Kreasi Nadzom)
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

      // Kelompokkan data peserta: Per Cabang dan Per Tingkat
      const groupMap = new Map();
      targetSantri.forEach(item => {
        const key = `${item.Cabang_Lomba || 'Semua Cabang'}___${item.Tingkat || 'Semua Tingkat'}`;
        if (!groupMap.has(key)) {
          groupMap.set(key, []);
        }
        groupMap.get(key).push({ ...item });
      });

      // Urutkan grup agar cabang teratur dan Tingkat Ula selalu sebelum Tingkat Wustho
      const sortedGroupKeys = Array.from(groupMap.keys()).sort((a, b) => {
        const [cabangA, tingkatA] = a.split('___');
        const [cabangB, tingkatB] = b.split('___');
        if (cabangA !== cabangB) {
          return cabangA.localeCompare(cabangB);
        }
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
          // ==========================================
          // CABANG BEREGU: Satukan Anggota per Regu
          // (1 Baris Tabel = 1 Nomor Peserta & 1 Kelas)
          // ==========================================
          const teamMap = new Map();
          itemsInGroup.forEach(it => {
            const noUrut = it.Nomor_Urut ? String(it.Nomor_Urut).trim() : '';
            const kelas = (it.Kelas_Kategori || it.Kelas_Diniyah || it.Tingkat || '-').trim();
            const reguMatch = (it.Catatan || it.detailCabang || it.kategoriDetail || it.label || '').match(/regu\s*\d+/i);
            const reguTag = reguMatch ? reguMatch[0].toLowerCase() : '';
            const isKreasi = /kreasi/i.test(it.Cabang_Lomba || '');

            let teamKey;
            if (noUrut && noUrut !== '-') {
              teamKey = `${kelas}___no_${noUrut}`;
            } else if (reguTag) {
              teamKey = `${kelas}___${reguTag}`;
            } else if (isKreasi) {
              teamKey = `${kelas}___kreasi`;
            } else {
              teamKey = `${kelas}___${it.Timestamp || 'regu'}`;
            }

            if (!teamMap.has(teamKey)) {
              teamMap.set(teamKey, {
                isRegu: true,
                Nomor_Urut: noUrut || '-',
                Kelas: kelas,
                Tingkat: it.Tingkat || '-',
                Cabang_Lomba: it.Cabang_Lomba || sampleCabang,
                Jenis_Kelamin: it.Jenis_Kelamin || (isSantriPutri(it) ? 'P' : 'L'),
                members: []
              });
            }
            teamMap.get(teamKey).members.push(it);
          });

          const putriTeams = [];
          const putraTeams = [];
          teamMap.forEach(team => {
            if (team.Jenis_Kelamin === 'P') {
              putriTeams.push(team);
            } else {
              putraTeams.push(team);
            }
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
          // ==========================================
          // CABANG INDIVIDU & DUET (1 Baris per Duet)
          // ==========================================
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
              // 1 duet = 2 santri: bila sudah penuh, mulai duet baru (kiriman 1x bisa memuat banyak duet)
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
                  Jenis_Kelamin: it.Jenis_Kelamin || (isSantriPutri(it) ? 'P' : 'L'),
                  members: []
                });
              }
              duetMap.get(duetKey).members.push(it);
            } else {
              processedEntries.push(it);
            }
          });

          // Masukkan duet team ke daftar entri
          duetMap.forEach(team => {
            processedEntries.push(team);
          });

          const putriList = [];
          const putraList = [];

          processedEntries.forEach(it => {
            if (it.isRegu ? it.Jenis_Kelamin === 'P' : isSantriPutri(it)) {
              putriList.push(it);
            } else {
              putraList.push(it);
            }
          });

          const byNomorPeserta = (a, b) => {
            const na = parseInt(a.Nomor_Urut, 10);
            const nb = parseInt(b.Nomor_Urut, 10);
            if (!isNaN(na) && !isNaN(nb)) return na - nb;
            if (!isNaN(na)) return -1;
            if (!isNaN(nb)) return 1;
            const nameA = a.isRegu ? (a.members[0]?.Nama_Lengkap || '') : (a.Nama_Lengkap || '');
            const nameB = b.isRegu ? (b.members[0]?.Nama_Lengkap || '') : (b.Nama_Lengkap || '');
            return String(nameA).localeCompare(String(nameB));
          };

          putriList.sort(byNomorPeserta);
          putraList.sort(byNomorPeserta);

          const maxLen = Math.max(putriList.length, putraList.length);
          for (let i = 0; i < maxLen; i++) {
            if (i < putriList.length) finalOrderedEntries.push(putriList[i]);
            if (i < putraList.length) finalOrderedEntries.push(putraList[i]);
          }
        }

        // Tandai grup (cabang + tingkat) agar PDF bisa memberi judul bagian
        for (let gi = groupStartLen; gi < finalOrderedEntries.length; gi++) {
          finalOrderedEntries[gi].__group = groupKey;
        }
      });

      // SweetAlert2 Loading
      Swal.fire({
        title: 'Menyiapkan PDF...',
        text: 'Menyusun KOP resmi, data peserta, dan ruang tanda tangan...',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const leftMargin = 14.5;
      const rightMargin = 14.5;
      const rightEdge = 210 - rightMargin;
      const emerald = [7, 91, 69];
      const emeraldDark = [5, 71, 54];
      const textDark = [30, 41, 59];
      const textMuted = [100, 116, 139];
      const todayStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

      // 1. KOP Surat Resmi Bersama (100% Identik via drawOfficialKop)
      await drawOfficialKop(doc, leftMargin, rightMargin);

      // 2. Judul Dokumen
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(0, 0, 0);
      doc.text('DAFTAR PESERTA MUSABAQOH AKHIRUSSANAH', 105, 49.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...textMuted);
      doc.text('Tahun 1447 H / 2026 M', 105, 54.5, { align: 'center' });

      // 3. Subjudul Ringkas: {Nama Cabang} | {Tingkat}
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...emeraldDark);
      doc.text(buildCabangTingkatLine(selectedCabang, selectedTingkat), 105, 60.5, { align: 'center' });

      // 4. Tabel Peserta (1 baris per tim/duet; judul bagian per cabang & tingkat)
      const buildRow = (entry, no) => {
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
      };

      // Mode "Semua Cabang": kelompokkan per kelas (nama kelas tidak diulang per baris)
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

      const groupCounts = {};
      finalOrderedEntries.forEach(e => {
        groupCounts[e.__group] = (groupCounts[e.__group] || 0) + 1;
      });
      const showSections = Object.keys(groupCounts).length > 1;

      const tableRows = [];
      let lastGroup = null;
      let sectionNo = 0;
      finalOrderedEntries.forEach(entry => {
        if (entry.__group !== lastGroup) {
          lastGroup = entry.__group;
          sectionNo = 0;
          if (showSections) {
            const [cab, tkt] = String(entry.__group || '').split('___');
            tableRows.push([{
              content: perKelas
                ? `${entry.__group}  (${groupCounts[entry.__group]} peserta)`
                : `${cab || '-'} - ${tkt || '-'}  (${groupCounts[entry.__group]} peserta)`,
              colSpan: 4,
              styles: {
                halign: 'left',
                fontStyle: 'bold',
                fontSize: 9,
                textColor: [0, 0, 0],
                fillColor: [235, 235, 235],
                cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 }
              }
            }]);
          }
        }
        sectionNo++;
        tableRows.push(buildRow(entry, sectionNo));
      });

      autoTable(doc, {
        startY: 66,
        margin: { top: 18, left: leftMargin, right: rightMargin, bottom: 20 },
        head: [['NO.', 'NO. PESERTA', perKelas ? 'CABANG LOMBA' : 'KELAS', 'NAMA SANTRI']],
        body: tableRows,
        theme: 'grid',
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        styles: {
          font: 'helvetica',
          lineColor: [0, 0, 0],
          lineWidth: 0.2
        },
        headStyles: {
          fillColor: emerald,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          fontSize: 9.5,
          minCellHeight: 8.5,
          cellPadding: 2.6,
          lineColor: [0, 0, 0],
          lineWidth: 0.2
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 14 },
          1: { halign: 'center', cellWidth: 32, fontStyle: 'bold', fontSize: 10.5 },
          2: { halign: 'left', cellWidth: 48 },
          3: { halign: 'left', cellWidth: 87, fontStyle: 'bold' }
        },
        bodyStyles: {
          fontSize: 9.5,
          textColor: [0, 0, 0],
          valign: 'middle',
          minCellHeight: 8,
          cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 }
        }
      });

      // 5. Ruang Tanda Tangan (TTD): Ketua Panitia Musabaqoh (Ust. Danil Ali Sabila)
      let finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY : 110;
      if (finalY > 228) {
        doc.addPage();
        finalY = 25;
      }

      const sigCenter = 158;
      const ttdY = finalY + 12;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(`Putak, ${todayStr}`, sigCenter, ttdY, { align: 'center' });
      doc.text('Ketua Panitia Musabaqoh,', sigCenter, ttdY + 5.5, { align: 'center' });

      // Ruang tanda tangan / stempel panitia (~24 mm)
      const nameY = ttdY + 29.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Ust. Danil Ali Sabila', sigCenter, nameY, { align: 'center' });

      // Garis bawah nama penandatangan
      const nameWidth = doc.getTextWidth('Ust. Danil Ali Sabila');
      doc.setLineWidth(0.3);
      doc.setDrawColor(0, 0, 0);
      doc.line(sigCenter - (nameWidth / 2), nameY + 1, sigCenter + (nameWidth / 2), nameY + 1);

      // 6. Footer setiap halaman: identitas dokumen, tanggal cetak, nomor halaman
      const pageCount = doc.internal.getNumberOfPages();
      for (let pg = 1; pg <= pageCount; pg++) {
        doc.setPage(pg);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.2);
        doc.line(leftMargin, 286, rightEdge, 286);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...textMuted);
        doc.text(`Panitia Musabaqoh Akhirussanah 1447 H / 2026 M  |  Dicetak: ${todayStr}`, leftMargin, 290.5);
        doc.text(`Halaman ${pg} dari ${pageCount}`, rightEdge, 290.5, { align: 'right' });
      }

      // Simpan File PDF
      const cleanTingkat = (selectedTingkat || 'Semua').replace(/[^a-zA-Z0-9]/g, '_');
      const cleanCabang = (selectedCabang || 'Semua').replace(/[^a-zA-Z0-9]/g, '_');
      const cleanWali = (!selectedWali || selectedWali === 'ALL') ? '' : `_${selectedWali.replace(/[^a-zA-Z0-9]/g, '_')}`;
      const cleanFileName = `Daftar_Peserta_${cleanTingkat}_${cleanCabang}${cleanWali}_Musabaqoh_1447H.pdf`;
      doc.save(cleanFileName);

      Swal.hideLoading();
      Swal.close();

      const filterSummary = `${selectedTingkat === 'ALL' ? 'Semua Tingkat' : selectedTingkat}${selectedCabang !== 'ALL' ? ` (${selectedCabang})` : ''}${selectedWali !== 'ALL' ? ` - Wali: ${selectedWali}` : ''}`;
      Swal.fire({
        icon: 'success',
        title: 'Berhasil Diunduh!',
        text: `Dokumen PDF untuk ${filterSummary} berhasil diunduh.`,
        confirmButtonColor: '#065f46',
        confirmButtonText: 'Selesai',
        showConfirmButton: true,
        didOpen: () => {
          Swal.hideLoading();
        }
      });
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Membuat PDF',
        text: err.message,
        confirmButtonColor: '#dc2626'
      });
    }
  };

  // Buka Modal Unduh PDF Modern
  const handleOpenDownloadPdfModal = () => {
    if (filterTingkat !== 'ALL') {
      const ft = filterTingkat.toLowerCase();
      const match = ft.includes('ula') ? 'Tingkat Ula' :
        ft.includes('wustho') ? 'Tingkat Wustho' :
        ft === 'tingkat mi (kelas 1 & 2)' ? 'Tingkat MI (Kelas 1 & 2)' :
        ft === 'tingkat mi (kelas 3 & 4)' ? 'Tingkat MI (Kelas 3 & 4)' :
        ft === 'tingkat mi (kelas 5 & 6)' ? 'Tingkat MI (Kelas 5 & 6)' :
        ft.includes('tingkat mi') ? 'Tingkat MI' :
        ft.includes('mhq') ? 'Tingkat MHQ' : 'ALL';
      setDownloadTingkat(match);
    } else {
      setDownloadTingkat('ALL');
    }
    if (filterWaliKelas !== 'ALL') {
      setDownloadWali(filterWaliKelas);
    } else {
      setDownloadWali('ALL');
    }
    setDownloadCabang('ALL');
    setIsDownloadModalOpen(true);
  };

  // Hitung jumlah santri Terverifikasi per jenjang tingkat secara dinamis dari database
  const tingkatStats = useMemo(() => {
    const verified = registrations.filter(r => r.Status === 'Terverifikasi');
    let ula = 0;
    let wustho = 0;
    let mi = 0;
    let mi12 = 0;
    let mi34 = 0;
    let mi56 = 0;
    let mhq = 0;
    verified.forEach(r => {
      const t = (r.Tingkat || '').toLowerCase();
      const k = (r.Kelas_Kategori || '').toLowerCase();
      if (t.includes('ula')) ula++;
      else if (t.includes('wustho')) wustho++;
      else if (t === 'mi' || t.includes('tingkat mi')) {
        mi++;
        if (/kelas\s*[12]\b/.test(k)) mi12++;
        else if (/kelas\s*[34]\b/.test(k)) mi34++;
        else if (/kelas\s*[56]\b/.test(k)) mi56++;
      }
      else if (t.includes('mhq')) mhq++;
    });
    return {
      total: verified.length,
      ula,
      wustho,
      mi,
      mi12,
      mi34,
      mi56,
      mhq
    };
  }, [registrations]);

  // Kumpulan opsi cabang yang SUDAH TERDAFTAR di database, sinkron dengan Tingkat yang dipilih
  const availableCabangOptions = useMemo(() => {
    let pool = registrations.filter(item => item.Status === 'Terverifikasi');
    if (downloadTingkat !== 'ALL') {
      pool = pool.filter(item => matchTingkatFilter(item, downloadTingkat));
    }

    const countsMap = {};
    pool.forEach(item => {
      const c = (item.Cabang_Lomba || '').trim();
      if (c) {
        countsMap[c] = (countsMap[c] || 0) + 1;
      }
    });

    return Object.entries(countsMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [registrations, downloadTingkat]);

  // Kumpulan opsi Wali Kelas / Guru yang SUDAH TERDAFTAR di database, sinkron dengan Tingkat & Cabang
  const availableWaliOptions = useMemo(() => {
    let pool = registrations.filter(item => item.Status === 'Terverifikasi');
    if (downloadTingkat !== 'ALL') {
      pool = pool.filter(item => matchTingkatFilter(item, downloadTingkat));
    }
    if (downloadCabang !== 'ALL') {
      pool = pool.filter(item => isSameCabang(item.Cabang_Lomba, downloadCabang));
    }

    const countsMap = {};
    pool.forEach(item => {
      const w = (item.Wali_Kelas || '').trim();
      if (w) {
        countsMap[w] = (countsMap[w] || 0) + 1;
      }
    });

    return Object.entries(countsMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [registrations, downloadTingkat, downloadCabang]);

  // Preview hitung jumlah santri Terverifikasi yang match secara real-time (sesuai isi PDF)
  const downloadPreviewStats = useMemo(() => {
    let filtered = registrations.filter(item => item.Status === 'Terverifikasi');
    if (downloadTingkat !== 'ALL') {
      filtered = filtered.filter(item => matchTingkatFilter(item, downloadTingkat));
    }
    if (downloadCabang !== 'ALL') {
      filtered = filtered.filter(item => isSameCabang(item.Cabang_Lomba, downloadCabang));
    }
    if (downloadWali !== 'ALL') {
      const wLower = downloadWali.toLowerCase();
      filtered = filtered.filter(item =>
        (item.Wali_Kelas || '').toLowerCase().includes(wLower) ||
        wLower.includes((item.Wali_Kelas || '').toLowerCase())
      );
    }
    const putriCount = filtered.filter(isSantriPutri).length;
    const putraCount = filtered.length - putriCount;
    return {
      total: filtered.length,
      putri: putriCount,
      putra: putraCount
    };
  }, [registrations, downloadTingkat, downloadCabang, downloadWali]);

  const downloadPreviewCount = downloadPreviewStats.total;

  // Eksekusi Unduh PDF dari Modal Modern
  const handleExecuteDownload = async () => {
    setIsDownloading(true);
    try {
      await generateAndDownloadPdf(downloadTingkat, downloadCabang, downloadWali);
      setIsDownloadModalOpen(false);
    } finally {
      setIsDownloading(false);
    }
  };

  // Eksekusi Unduh 1 File Word (.docx) sesuai filter saat ini
  const handleExecuteDownloadWord = async () => {
    setIsDownloading(true);
    try {
      let targetSantri = registrations.filter(item => item.Status === 'Terverifikasi');
      if (downloadTingkat && downloadTingkat !== 'ALL') {
        targetSantri = targetSantri.filter(item => matchTingkatFilter(item, downloadTingkat));
      }
      if (downloadCabang && downloadCabang !== 'ALL') {
        targetSantri = targetSantri.filter(item => isSameCabang(item.Cabang_Lomba, downloadCabang));
      }
      if (downloadWali && downloadWali !== 'ALL') {
        const wLower = downloadWali.toLowerCase();
        targetSantri = targetSantri.filter(item =>
          (item.Wali_Kelas || '').toLowerCase().includes(wLower) ||
          wLower.includes((item.Wali_Kelas || '').toLowerCase())
        );
      }
      if (targetSantri.length === 0) {
        Swal.fire({ icon: 'info', title: 'Tidak Ada Data Terverifikasi', confirmButtonColor: '#065f46' });
        return;
      }

      const blob = await buildPesertaDocxBlob({
        targetSantri,
        selectedTingkat: downloadTingkat,
        selectedCabang: downloadCabang
      });
      const cabangPart = (!downloadCabang || downloadCabang === 'ALL') ? 'Semua Cabang' : sanitizeFilePart(downloadCabang);
      const tingkatPart = (!downloadTingkat || downloadTingkat === 'ALL') ? 'Semua Tingkat' : sanitizeFilePart(downloadTingkat);
      triggerBlobDownload(blob, `Peserta ${cabangPart} - ${tingkatPart}.docx`);
      setIsDownloadModalOpen(false);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Gagal Membuat File Word', text: err.message, confirmButtonColor: '#dc2626' });
    } finally {
      setIsDownloading(false);
    }
  };

  // Eksekusi Unduh Semua: 1 folder per Tingkat, 1 file Word bernomor (01. Peserta ...) per Cabang
  const handleExecuteDownloadAllZip = async () => {
    setIsDownloading(true);
    try {
      Swal.fire({
        title: 'Menyusun Semua File Word...',
        text: 'Mengemas file Word terpisah per Tingkat dan Cabang Lomba ke dalam ZIP...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const { zipBlob, totalFiles } = await buildAllPesertaZipBlob({
        registrations,
        selectedTingkat: downloadTingkat,
        matchTingkatFilter
      });

      Swal.hideLoading();
      Swal.close();

      if (!zipBlob || totalFiles === 0) {
        Swal.fire({
          icon: 'info',
          title: 'Tidak Ada Data Terverifikasi',
          text: 'Belum ada peserta berstatus Terverifikasi pada tingkat yang dipilih.',
          confirmButtonColor: '#065f46'
        });
        return;
      }

      const scopeName = (!downloadTingkat || downloadTingkat === 'ALL')
        ? 'Semua_Tingkat'
        : sanitizeFilePart(downloadTingkat).replace(/\s+/g, '_');
      triggerBlobDownload(zipBlob, `Daftar_Peserta_${scopeName}_Word_Musabaqoh_1447H.zip`);
      setIsDownloadModalOpen(false);

      Swal.fire({
        icon: 'success',
        title: 'Berhasil Diunduh!',
        text: `${totalFiles} file Word (.docx) berhasil dikemas rapi per folder Tingkat ke dalam 1 file ZIP.`,
        confirmButtonColor: '#065f46'
      });
    } catch (err) {
      Swal.hideLoading();
      Swal.fire({ icon: 'error', title: 'Gagal Mengemas ZIP Word', text: err.message, confirmButtonColor: '#dc2626' });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSendWA = (item) => {
    const statusText = item.Status === 'Terverifikasi'
      ? 'DITERIMA / TERVERIFIKASI'
      : (item.Status || 'Pending');
    const pesan =
      `Assalamu'alaikum Wr. Wb. Yth. ${item.Wali_Kelas} / Ananda ${item.Nama_Lengkap}.\n\n` +
      `Konfirmasi Penerimaan & Pendaftaran Musabaqah Akhirussanah 2026 YPPS Al-Falah Putak:\n` +
      `- ID Pendaftaran: ${item.ID_Pendaftaran}\n` +
      `- Cabang Lomba: ${item.Cabang_Lomba}\n` +
      `- Kelas Diniyah: ${item.Tingkat} - ${item.Kelas_Kategori}\n` +
      `- Status: ${statusText}\n` +
      `- Nomor Peserta: ${item.Nomor_Urut ? `*${item.Nomor_Urut}*` : '_Belum Diundi_'}\n\n` +
      `Nomor Peserta di atas akan dicetak oleh Panitia Musabaqah Akhirussanah 2026 dan dibagikan kepada Wali Kelas setelah proses pencetakan selesai. Apabila terdapat kesalahan penulisan nama santri maupun cabang perlombaan, dimohon untuk segera mengonfirmasikannya kepada Panitia. Syukron Katsiron.\n\n` +
      `_Pesan ini dikirim otomatis dari sistem penerimaan Musabaqah Akhirussanah 2026. Jangan balas pesan ini, silakan hubungi panitia jika ada kendala._`;
    window.open(buildWaUrl(item.Nomor_WA, pesan), '_blank', 'noopener,noreferrer');
  };

  const statusCards = [
    {
      id: 'ALL',
      shortLabel: 'Semua',
      cleanSublabel: `${countAll} Delegasi`,
      count: countAll,
      icon: Users,
      ringClass: 'border-[#075B45] ring-2 ring-[#075B45]/20 bg-[#EAF4F0]/40',
      iconClass: 'bg-[#EAF4F0] text-[#075B45] border-[#075B45]/20',
      subClass: 'text-[#075B45]'
    },
    {
      id: 'Terverifikasi',
      shortLabel: 'Sah / Lolos',
      cleanSublabel: `${countVerified} Siap Tanding`,
      count: countVerified,
      icon: CheckCircle2,
      ringClass: 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40',
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      subClass: 'text-emerald-700'
    },
    {
      id: 'Pending',
      shortLabel: 'Pending',
      cleanSublabel: countPending > 0 ? `${countPending} Perlu Cek` : 'Nihil Antrean',
      count: countPending,
      icon: Clock,
      ringClass: 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/40',
      iconClass: 'bg-amber-50 text-amber-600 border-amber-200',
      subClass: 'text-amber-700'
    },
    {
      id: 'Ditolak',
      shortLabel: 'Ditolak',
      cleanSublabel: countRejected > 0 ? `${countRejected} Berkas Gugur` : 'Nihil Ditolak',
      count: countRejected,
      icon: AlertCircle,
      ringClass: 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/40',
      iconClass: 'bg-rose-50 text-rose-600 border-rose-200',
      subClass: 'text-rose-700'
    }
  ];

  return (
    <div className="p-3 sm:p-5 lg:p-7 space-y-3 sm:space-y-4 max-w-7xl mx-auto animate-in fade-in duration-200">
      
      {/* 1. TOP HEADER BANNER (COMPACT & RAPI) */}
      <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4.5 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 relative overflow-hidden">
        <div className="flex items-center space-x-2.5 sm:space-x-3.5 min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#EAF4F0] text-[#075B45] border border-[#075B45]/15 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <span>Data Peserta Santri</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF4F0] text-[#054736] border border-[#075B45]/15 whitespace-nowrap">
                {countAll} Santri
              </span>
            </h2>
            <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
              Kelola pendaftaran santri, verifikasi berkas, kirim WhatsApp massal penerimaan, dan pengundian nomor peserta.
            </p>
          </div>
        </div>

        {/* Toolbar Aksi (Tambah, WA Massal, Undi, Unduh PDF, Kartu ID) */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex-1 sm:flex-none px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer whitespace-nowrap"
            title="Tambah pendaftar santri baru"
          >
            <UserPlus className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
            <span>Tambah</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBulkWaOpen(true)}
            className="flex-1 sm:flex-none px-3 py-1.5 sm:py-2 rounded-xl bg-[#075B45] hover:bg-[#054736] active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer whitespace-nowrap"
            title="Kirim pesan WhatsApp massal penerimaan santri"
          >
            <WhatsAppIcon variant="white" className="w-3.5 h-3.5 shrink-0" />
            <span>WA Massal</span>
          </button>

          <button
            type="button"
            onClick={handleOpenLotteryModal}
            className="flex-1 sm:flex-none px-3 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer whitespace-nowrap"
            title="Undi nomor peserta santri"
          >
            <Dices className="w-3.5 h-3.5 text-white" aria-hidden="true" />
            <span>Undian</span>
          </button>

          <button
            type="button"
            onClick={handleOpenDownloadPdfModal}
            className="px-3 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-bold text-xs flex items-center justify-center space-x-1.5 transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap"
            title="Pilih tingkat lalu unduh PDF"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCardModalOpen(true)}
            className="px-3 py-1.5 sm:py-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer whitespace-nowrap"
            title="Preview dan cetak Kartu ID Peserta (86x54mm)"
          >
            <CreditCard className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
            <span>Kartu ID</span>
          </button>
        </div>
      </div>

      {/* 2. KARTU FILTER STATUS INTERAKTIF (COMPACT WIDGET LAYOUT - BEBAS BENGKAK) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {statusCards.map((card) => {
          const IconComponent = card.icon;
          const isActive = statusTab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setStatusTab(card.id)}
              className={`text-left rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border transition-all cursor-pointer flex flex-col justify-between group active:scale-[0.98] ${
                isActive
                  ? card.ringClass
                  : 'bg-white border-slate-200/80 shadow-2xs hover:border-[#075B45]/40 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 tracking-wider uppercase truncate">
                  {card.shortLabel}
                </span>
                <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${card.iconClass}`}>
                  <IconComponent className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2">
                <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums leading-none block">
                  {card.count}
                </span>
                <span className={`text-[10.5px] sm:text-xs font-semibold block mt-1 whitespace-nowrap truncate ${card.subClass}`}>
                  {card.cleanSublabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 4. MAIN TABLE CONTAINER */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">

        {/* Filter Bar (<search> semantik, responsif di semua ukuran layar) */}
        <search aria-label="Pencarian dan Filter Data Peserta Santri" className="p-2.5 sm:p-3.5 border-b border-slate-100 bg-white space-y-2">
          {/* Baris 1: Search Input */}
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari santri"
              placeholder="Cari nama santri, ID, no. peserta, cabang, atau wali..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200/90 text-xs font-medium outline-none focus:border-[#075B45] focus:bg-white bg-slate-50/70 transition-all placeholder:text-slate-400"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                aria-label="Bersihkan kata kunci pencarian"
                className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Baris 2: Filter Swipeable 1 Baris Horizontal di HP (Anti-Bengkak) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none -mx-0.5 px-0.5">
            <select
              aria-label="Filter Tingkat"
              value={filterTingkat}
              onChange={(e) => handleTingkatChange(e.target.value)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold outline-none transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                filterTingkat !== 'ALL' 
                  ? 'border-[#075B45] text-[#075B45] bg-[#EAF4F0]' 
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
              }`}
            >
              <option value="ALL">Semua Tingkat</option>
              <option value="Ula">Tingkat Ula</option>
              <option value="Wustho">Tingkat Wustho</option>
              <option value="Tingkat MI">Tingkat MI (Semua 1 - 6)</option>
              <option value="Tingkat MI (Kelas 1 & 2)">Tingkat MI (Kelas 1 &amp; 2)</option>
              <option value="Tingkat MI (Kelas 3 & 4)">Tingkat MI (Kelas 3 &amp; 4)</option>
              <option value="Tingkat MI (Kelas 5 & 6)">Tingkat MI (Kelas 5 &amp; 6)</option>
              <option value="MHQ">Tingkat MHQ</option>
            </select>

            <select
              aria-label="Filter Wali Kelas"
              value={filterWaliKelas}
              onChange={(e) => setFilterWaliKelas(e.target.value)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold outline-none transition-all cursor-pointer shrink-0 whitespace-nowrap max-w-[160px] truncate ${
                filterWaliKelas !== 'ALL' 
                  ? 'border-[#075B45] text-[#075B45] bg-[#EAF4F0]' 
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
              }`}
              title="Filter berdasarkan Wali Kelas"
            >
              <option value="ALL">Semua Wali Kelas ({filteredWaliOptions.length})</option>
              {filteredWaliOptions.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Gender"
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold outline-none transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                filterGender !== 'ALL' 
                  ? 'border-[#075B45] text-[#075B45] bg-[#EAF4F0]' 
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
              }`}
            >
              <option value="ALL">Semua Gender</option>
              <option value="L">Putra</option>
              <option value="P">Putri</option>
            </select>

            <select
              aria-label="Filter Status Nomor Undian"
              value={filterLottery}
              onChange={(e) => setFilterLottery(e.target.value)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold outline-none transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                filterLottery !== 'ALL' 
                  ? 'border-[#075B45] text-[#075B45] bg-[#EAF4F0]' 
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
              }`}
            >
              <option value="ALL">Semua Undian</option>
              <option value="ASSIGNED">Sudah Diundi</option>
              <option value="UNASSIGNED">Belum Diundi</option>
            </select>

            {isFilterActive && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center space-x-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                title="Reset semua filter"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Baris 3: Sub-bar Pilih Semua & Ringkasan Hasil Filter (1 Baris Ringkas) */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[11px]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 font-medium select-none">
              <input
                type="checkbox"
                checked={paginatedData.length > 0 && paginatedData.every(d => selectedIds.has(getRowKey(d)))}
                onChange={handleToggleSelectAllVisible}
                disabled={paginatedData.length === 0}
                className="rounded text-[#075B45] focus:ring-[#075B45] w-3.5 h-3.5 cursor-pointer"
              />
              <span>Pilih semua ({paginatedData.length})</span>
            </label>

            <div className="flex items-center gap-1.5 text-slate-500 font-medium">
              <span>
                Total <strong className="text-slate-800">{filteredData.length}</strong> santri
              </span>
              {selectedIds.size > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#EAF4F0] text-[#054736] font-bold border border-[#075B45]/20 text-[10px]">
                  {selectedIds.size} dipilih
                </span>
              )}
            </div>
          </div>
        </search>

        {/* Tampilan Kartu Khusus Layar HP (Kompak, Rapi, & Padat Tanpa Garis-Garis Bengkak) */}
        <div className="block sm:hidden bg-slate-50/60 p-2.5 space-y-2">
          {filteredData.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Tidak ada data santri yang cocok dengan filter.
            </div>
          ) : (
            paginatedData.map((item, idx) => {
              const rowKey = getRowKey(item);
              const isChecked = selectedIds.has(rowKey);
              const wa08 = normalizePhoneLocal08(item.Nomor_WA);
              const isPutri = item.Jenis_Kelamin === 'P';

              return (
                <div
                  key={`mob-${rowKey}-${idx}`}
                  className={`rounded-xl p-2.5 border transition-all ${
                    isChecked
                      ? 'bg-[#EAF4F0] border-[#075B45] ring-1 ring-[#075B45]/30'
                      : 'bg-white border-slate-200/80 shadow-2xs'
                  }`}
                >
                  {/* Baris 1: Checkbox + Nama + ID + Gender & No Peserta + Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <label className="inline-flex items-center justify-center cursor-pointer pt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectOne(rowKey)}
                          aria-label={`Pilih ${item.Nama_Lengkap}`}
                          className="rounded text-[#075B45] focus:ring-[#075B45] w-4 h-4 cursor-pointer"
                        />
                      </label>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-xs leading-snug truncate">
                          {item.Nama_Lengkap}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-0.5">
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                            isPutri ? 'bg-rose-50 text-rose-700' : 'bg-[#EAF4F0] text-[#075B45]'
                          }`}>
                            {isPutri ? 'Putri' : 'Putra'}
                          </span>
                          <span>•</span>
                          <span>{item.ID_Pendaftaran}</span>
                        </div>
                      </div>
                    </div>

                    {/* No Peserta & Status Pill */}
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold whitespace-nowrap ${
                        item.Status === 'Terverifikasi'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : item.Status === 'Ditolak'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {item.Status === 'Terverifikasi' ? 'Sah' : item.Status}
                      </span>
                      {item.Nomor_Urut && String(item.Nomor_Urut).trim() !== '' ? (
                        <span className="px-1.5 py-0.2 rounded bg-[#FCF6E5] text-[#9A7418] font-mono font-bold text-[10px] border border-[#D9B45B]/40 tabular-nums">
                          #{item.Nomor_Urut}
                        </span>
                      ) : (
                        <span className="text-[9px] text-slate-400 font-mono">
                          Belum diundi
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Baris 2: Cabang Lomba & Kelas Diniyah */}
                  <div className="flex items-center justify-between text-[11px] pt-1.5 mt-1.5 border-t border-slate-100">
                    <span className="font-bold text-slate-800 truncate mr-2">
                      {item.Cabang_Lomba}
                    </span>
                    <span className="text-slate-500 font-medium truncate text-[10.5px] shrink-0">
                      {item.Kelas_Kategori || item.Kelas_Diniyah} ({item.Tingkat})
                    </span>
                  </div>

                  {/* Baris 3: Wali Kelas & Aksi Panitia */}
                  <div className="flex items-center justify-between pt-1.5 mt-1.5 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-slate-600 truncate mr-2">
                      <span className="truncate">{item.Wali_Kelas || 'Wali Kelas'}</span>
                      {wa08 && (
                        <button
                          type="button"
                          onClick={() => handleSendWA(item)}
                          className="p-1 rounded text-emerald-600 hover:bg-emerald-50 transition-colors shrink-0"
                          title={`Kirim WA ke ${item.Wali_Kelas}`}
                        >
                          <WhatsAppIcon variant="brand" className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Tombol Aksi Ringkas */}
                    <div className="flex items-center gap-1 shrink-0">
                      {item.Status !== 'Terverifikasi' ? (
                        <button
                          type="button"
                          disabled={statusProcessingId === rowKey}
                          onClick={() => handleQuickStatus(item, 'Terverifikasi')}
                          className="px-2 py-1 rounded-lg bg-[#075B45] hover:bg-[#054736] text-white text-[10px] font-bold transition-all shadow-2xs"
                        >
                          Terima
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={statusProcessingId === rowKey}
                          onClick={() => handleQuickStatus(item, 'Pending')}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold border border-slate-200 transition-all shadow-2xs"
                        >
                          Reset
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedSantri(item)}
                        aria-label={`Lihat detail ${item.Nama_Lengkap}`}
                        className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer"
                        title="Lihat Detail"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        aria-label={`Edit ${item.Nama_Lengkap}`}
                        className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 cursor-pointer"
                        title="Edit Data"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSantri(item)}
                        aria-label={`Hapus ${item.Nama_Lengkap}`}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                        title="Hapus Data"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tabel Desktop & Tablet (hidden sm:block) */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="santri-table-caption"
          className="hidden sm:block santri-table-wrapper"
        >
          <table className="santri-table text-left text-xs">
            <caption id="santri-table-caption" className="sr-only">
              Daftar Peserta Santri Musabaqah Akhirussanah YPPS Al-Falah Putak
            </caption>
            <thead className="text-slate-500 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
              <tr>
                <th scope="col" className="py-3.5 px-4">Santri & ID</th>
                <th scope="col" className="py-3.5 px-3 text-center w-28">No. Peserta</th>
                <th scope="col" className="py-3.5 px-4">Cabang Perlombaan</th>
                <th scope="col" className="py-3.5 px-4">Kelas Diniyah</th>
                <th scope="col" className="py-3.5 px-4">Wali Kelas & WA</th>
                <th scope="col" className="py-3.5 px-4 text-center">Status</th>
                <th scope="col" className="py-3.5 px-4 text-center w-44">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-16 text-center">
                    <div className="max-w-xs mx-auto text-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                        <Users className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <p className="text-xs font-bold text-slate-700">
                        Tidak ditemukan data santri yang cocok
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Coba sesuaikan filter Tingkat, Wali Kelas, atau kata kunci pencarian.
                      </p>
                      {isFilterActive && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-2 inline-flex items-center space-x-1 px-3.5 py-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold border border-blue-200 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          <span>Reset Semua Filter</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((item, idx) => {
                  const rowKey = getRowKey(item);
                  const isChecked = selectedIds.has(rowKey);
                  const wa08 = normalizePhoneLocal08(item.Nomor_WA);

                  return (
                    <tr
                      key={`${rowKey}-${idx}`}
                      className={`transition-colors ${
                        isChecked
                          ? 'bg-blue-50/45 santri-row-selected'
                          : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Santri Identity + Checkbox (Row Header sticky kiri di desktop, sticky atas kartu di mobile) */}
                      <th scope="row" className="py-3.5 px-4 font-normal align-middle">
                        <div className="flex items-start gap-2.5">
                          <label className="santri-control inline-flex items-center justify-center cursor-pointer pt-0.5 shrink-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleSelectOne(rowKey)}
                              aria-label={`Pilih ${item.Nama_Lengkap}`}
                              className="rounded-md border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            />
                          </label>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 leading-snug text-xs sm:text-[13px]">
                              {item.Nama_Lengkap}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                item.Jenis_Kelamin === 'L' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                              }`}>
                                {item.Jenis_Kelamin === 'L' ? 'Putra' : 'Putri'}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">
                                {item.ID_Pendaftaran}
                              </span>
                            </div>
                          </div>
                        </div>
                      </th>

                      {/* Nomor Urut (Format 3 Digit Monospace) */}
                      <td data-label="No. Peserta" className="py-3.5 px-3 text-center align-middle">
                        {item.Nomor_Urut && String(item.Nomor_Urut).trim() !== '' ? (
                          <span className="inline-block px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 font-mono font-bold text-xs border border-blue-200/70">
                            {item.Nomor_Urut}
                          </span>
                        ) : (
                          <span className="inline-block text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg font-mono">
                            Belum Diundi
                          </span>
                        )}
                      </td>

                      {/* Cabang Lomba */}
                      <td data-label="Cabang Lomba" className="py-3.5 px-4 align-middle">
                        <div className="font-bold text-slate-800 leading-snug">
                          {item.Cabang_Lomba}
                        </div>
                        {item.Detail_Cabang && item.Detail_Cabang !== 'Individu' && (
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            {item.Detail_Cabang}
                          </div>
                        )}
                      </td>

                      {/* Kelas Diniyah */}
                      <td data-label="Kelas Diniyah" className="py-3.5 px-4 align-middle">
                        <div className="font-semibold text-slate-800">
                          {item.Kelas_Kategori}
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5">
                          {item.Tingkat}
                        </div>
                      </td>

                      {/* Wali Kelas & Nomor WA 08... */}
                      <td data-label="Wali Kelas & WA" className="py-3.5 px-4 align-middle">
                        <div className="text-slate-800 font-semibold leading-snug">
                          {item.Wali_Kelas}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSendWA(item)}
                          className="inline-flex items-center space-x-1.5 mt-1 px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 text-[10.5px] font-bold transition-colors cursor-pointer"
                          title="Kirim pesan WhatsApp ke Wali Kelas"
                        >
                          <WhatsAppIcon variant="brand" className="w-3 h-3 shrink-0" />
                          <span className="font-mono">{wa08 || 'Chat WA'}</span>
                        </button>
                      </td>

                      {/* Status */}
                      <td data-label="Status" className="py-3.5 px-4 text-center align-middle">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                          item.Status === 'Terverifikasi'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : item.Status === 'Ditolak'
                            ? 'bg-rose-50 text-rose-700 border border-rose-100'
                            : 'bg-amber-50 text-amber-700 border border-amber-100'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                            item.Status === 'Terverifikasi' ? 'bg-emerald-500' : item.Status === 'Ditolak' ? 'bg-rose-500' : 'bg-amber-500'
                          }`}></span>
                          {item.Status}
                        </span>
                      </td>

                      {/* Aksi Panitia */}
                      <td data-label="Aksi Panitia" className="santri-actions-cell py-3.5 px-4 text-center align-middle">
                        <div className="flex flex-wrap items-center justify-end lg:justify-center gap-1.5">
                          {item.Status !== 'Terverifikasi' ? (
                            <button
                              type="button"
                              disabled={statusProcessingId === rowKey}
                              onClick={() => handleQuickStatus(item, 'Terverifikasi')}
                              title="Verifikasi / Terima Santri"
                              className="santri-control px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-[11px] transition-all cursor-pointer shadow-2xs flex items-center space-x-1 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {statusProcessingId === rowKey ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin text-white" aria-hidden="true" />
                                  <span>Proses...</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-white" aria-hidden="true" />
                                  <span>Terima</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={statusProcessingId === rowKey}
                              onClick={() => handleQuickStatus(item, 'Pending')}
                              title="Kembalikan ke status Pending"
                              className="santri-control px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-semibold text-[11px] border border-slate-200/80 transition-all cursor-pointer flex items-center space-x-1 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {statusProcessingId === rowKey ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin text-slate-400" aria-hidden="true" />
                                  <span>Proses...</span>
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="w-3 h-3 text-slate-500" aria-hidden="true" />
                                  <span>Reset</span>
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedSantri(item)}
                            aria-label={`Lihat detail ${item.Nama_Lengkap}`}
                            title="Lihat Detail Santri"
                            className="santri-control p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200/70 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            aria-label={`Edit data ${item.Nama_Lengkap}`}
                            title="Edit Lengkap Data Santri"
                            className="santri-control p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteSantri(item)}
                            aria-label={`Hapus data ${item.Nama_Lengkap}`}
                            title="Hapus Data Santri"
                            className="santri-control p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/70 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION FOOTER */}
        <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-[#F8FAFC] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 font-medium text-center sm:text-left flex flex-wrap items-center gap-2">
            <span>
              Menampilkan <strong className="text-slate-800">{startIndex} - {endIndex}</strong> dari total <strong className="text-slate-800">{filteredData.length}</strong> santri
            </span>
            <div className="flex items-center space-x-1.5 ml-1">
              <span className="text-[11px] text-slate-400 font-medium">Tampilkan:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white outline-none cursor-pointer hover:border-slate-300"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={Math.max(1000, filteredData.length)}>Semua ({filteredData.length})</option>
              </select>
              <span className="text-[11px] text-slate-400 font-medium">/ halaman</span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            {/* Tombol Sebelumnya */}
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center space-x-1 shadow-2xs cursor-pointer"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </button>

            {/* Nomor Halaman */}
            <div className="flex items-center space-x-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                if (
                  totalPages > 6 &&
                  page !== 1 &&
                  page !== totalPages &&
                  Math.abs(page - currentPage) > 1
                ) {
                  if (page === 2 || page === totalPages - 1) {
                    return <span key={page} className="px-1 text-slate-400 font-bold">...</span>;
                  }
                  return null;
                }

                const isActive = page === currentPage;
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-7 h-7 rounded-xl font-bold text-xs transition-all flex items-center justify-center cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
            </div>

            {/* Tombol Berikutnya */}
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || filteredData.length === 0}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center space-x-1 shadow-2xs cursor-pointer"
              title="Halaman Berikutnya"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>



      {/* MODAL DETAIL SANTRI */}
      {selectedSantri && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-4 relative overflow-hidden">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600" />

            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 shadow-2xs">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Detail Data Santri
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Informasi lengkap data delegasi santri
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSantri(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">ID Pendaftaran</span>
                  <span className="font-mono font-bold text-slate-800 text-sm mt-0.5 block">{selectedSantri.ID_Pendaftaran}</span>
                </div>
                <div className="p-3 bg-blue-50 rounded-2xl border border-blue-100">
                  <span className="text-[10px] text-blue-700 block font-bold uppercase tracking-wider">Nomor Peserta</span>
                  <span className="font-mono font-bold text-blue-800 text-sm mt-0.5 block">
                    {selectedSantri.Nomor_Urut || 'Belum Diundi'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-0.5">
                <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Nama Lengkap</span>
                <span className="text-sm font-bold text-slate-900 block">{selectedSantri.Nama_Lengkap}</span>
                <span className="text-slate-500 block text-[11px] font-medium mt-0.5">
                  Jenis Kelamin: {selectedSantri.Jenis_Kelamin === 'L' ? 'Putra' : 'Putri'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Cabang Lomba</span>
                  <span className="font-bold text-slate-800 block mt-0.5">{selectedSantri.Cabang_Lomba}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Tingkat & Kelas</span>
                  <span className="font-bold text-slate-800 block mt-0.5">{selectedSantri.Kelas_Kategori}</span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Wali Kelas</span>
                <span className="font-bold text-slate-800 block mt-0.5">{selectedSantri.Wali_Kelas}</span>
                <div className="font-mono text-slate-500 text-[11px] mt-0.5">WA: {normalizePhoneLocal08(selectedSantri.Nomor_WA) || '-'}</div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Catatan Khusus</span>
                <p className="text-slate-600 italic mt-0.5">
                  {selectedSantri.Catatan || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                {selectedSantri.Status !== 'Terverifikasi' ? (
                  <button
                    type="button"
                    disabled={statusProcessingId === getRowKey(selectedSantri)}
                    onClick={() => handleQuickStatus(selectedSantri, 'Terverifikasi')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs flex items-center space-x-1.5 transition-all cursor-pointer shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {statusProcessingId === getRowKey(selectedSantri) ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                    )}
                    <span>{statusProcessingId === getRowKey(selectedSantri) ? 'Memproses...' : 'Terima Santri'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={statusProcessingId === getRowKey(selectedSantri)}
                    onClick={() => handleQuickStatus(selectedSantri, 'Pending')}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 border border-slate-200 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {statusProcessingId === getRowKey(selectedSantri) ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-500" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>{statusProcessingId === getRowKey(selectedSantri) ? 'Memproses...' : 'Kembalikan Pending'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const target = selectedSantri;
                    setSelectedSantri(null);
                    handleOpenEdit(target);
                  }}
                  className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs flex items-center space-x-1.5 border border-blue-100 transition-colors cursor-pointer shadow-2xs"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Edit Data</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSantri(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA SANTRI LENGKAP */}
      {editingSantri && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5 relative max-h-[90vh] overflow-y-auto">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600" />

            {/* Header Modal */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 shadow-2xs">
                  <Edit3 className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                    <span>Edit Data Santri</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-100">
                      {editingSantri.ID_Pendaftaran}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbarui identitas, kelas, cabang lomba, wali kelas, atau status verifikasi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSantri(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message */}
            {editError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              
              {/* Row 1: Nama Lengkap & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold text-slate-700">Nama Lengkap Santri <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={editForm.Nama_Lengkap}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Nama_Lengkap: e.target.value.toUpperCase() }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold uppercase text-slate-800 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all placeholder:normal-case"
                    placeholder="NAMA LENGKAP SANTRI..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Jenis Kelamin</label>
                  <select
                    value={editForm.Jenis_Kelamin}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Jenis_Kelamin: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800 focus:border-emerald-700 outline-none bg-white cursor-pointer"
                  >
                    <option value="L">Putra</option>
                    <option value="P">Putri</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Tingkat & Kelas Diniyah */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Jenjang Tingkat</label>
                  <select
                    value={
                      (() => {
                        const t = String(editForm.Tingkat || '').toLowerCase();
                        if (t.includes('wustho')) return 'Tingkat Wustho';
                        if (t.includes('ulya')) return 'Tingkat Ulya';
                        if (t === 'mi' || t.includes('tingkat mi')) return 'Tingkat MI';
                        if (t.includes('mhq')) return 'Tingkat MHQ';
                        return 'Tingkat Ula';
                      })()
                    }
                    onChange={(e) => {
                      const newT = e.target.value;
                      const lower = newT.toLowerCase();
                      const key = lower.includes('wustho')
                        ? 'wustho'
                        : lower.includes('ulya')
                        ? 'ulya'
                        : lower.includes('tingkat mi')
                        ? 'mi'
                        : lower.includes('mhq')
                        ? 'mhq_juz'
                        : 'ula';
                      const avail = subKelasData[key] || [];
                      setEditForm(prev => ({ 
                        ...prev, 
                        Tingkat: newT, 
                        Kelas_Kategori: avail.includes(prev.Kelas_Kategori) ? prev.Kelas_Kategori : (avail[0] || prev.Kelas_Kategori)
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800 focus:border-emerald-700 outline-none bg-white cursor-pointer"
                  >
                    <option value="Tingkat Ula">Tingkat Ula</option>
                    <option value="Tingkat Wustho">Tingkat Wustho</option>
                    <option value="Tingkat Ulya">Tingkat Ulya</option>
                    <option value="Tingkat MI">Tingkat MI</option>
                    <option value="Tingkat MHQ">Tingkat MHQ</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Kelas Diniyah</label>
                  <input
                    type="text"
                    value={editForm.Kelas_Kategori}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Kelas_Kategori: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all"
                    placeholder="Contoh: Sifir A / Imrithi B..."
                  />
                </div>
              </div>

              {/* Row 3: Cabang Lomba & Wali Kelas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Cabang Lomba</label>
                  <select
                    value={editForm.Cabang_Lomba}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Cabang_Lomba: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800 focus:border-emerald-700 outline-none bg-white cursor-pointer"
                  >
                    {editForm.Cabang_Lomba && !CABANG_LOMBA_LIST.some(c => c.name === editForm.Cabang_Lomba) && (
                      <option value={editForm.Cabang_Lomba}>{editForm.Cabang_Lomba}</option>
                    )}
                    {Array.from(new Set(CABANG_LOMBA_LIST.map(c => c.name))).map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Wali Kelas</label>
                  <select
                    value={editForm.Wali_Kelas}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Wali_Kelas: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800 focus:border-emerald-700 outline-none bg-white cursor-pointer"
                  >
                    <option value="">-- Pilih Wali Kelas --</option>
                    {allWaliKelas.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 4: Nomor WA & Nomor Urut */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-santri-wa" className="font-bold text-slate-700">Nomor WhatsApp Aktif (08...)</label>
                  <input
                    id="edit-santri-wa"
                    name="Nomor_WA"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={editForm.Nomor_WA}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Nomor_WA: e.target.value }))}
                    onBlur={(e) => {
                      const norm = normalizePhoneLocal08(e.target.value);
                      if (norm && norm !== e.target.value) setEditForm(prev => ({ ...prev, Nomor_WA: norm }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-slate-800 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all"
                    placeholder="081234567890"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-santri-no-peserta" className="font-bold text-slate-700">Nomor Peserta</label>
                  <input
                    id="edit-santri-no-peserta"
                    type="text"
                    value={editForm.Nomor_Urut}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Nomor_Urut: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono font-bold text-emerald-900 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all"
                    placeholder="Contoh: 001"
                  />
                </div>
              </div>

              {/* Row 5: Status Verifikasi & Catatan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Status Verifikasi</label>
                  <select
                    value={editForm.Status}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Status: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold outline-none bg-white cursor-pointer text-slate-800"
                  >
                    <option value="Pending">Pending (Menunggu)</option>
                    <option value="Terverifikasi">Terverifikasi (Diterima)</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold text-slate-700">Catatan Khusus Panitia</label>
                  <input
                    type="text"
                    value={editForm.Catatan}
                    onChange={(e) => setEditForm(prev => ({ ...prev, Catatan: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-800 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all"
                    placeholder="Catatan pendaftaran, dispensasi, dsb..."
                  />
                </div>
              </div>

              {/* Row 6: Detail Cabang / Kategori (Bahasa, Duet, Juz, Regu) */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Detail Cabang / Kategori (Bahasa, Juz, Regu)</label>
                <input
                  type="text"
                  value={editForm.Detail_Cabang || ''}
                  onChange={(e) => setEditForm(prev => ({ ...prev, Detail_Cabang: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-800 focus:border-emerald-700 outline-none bg-slate-50/50 focus:bg-white transition-all"
                  placeholder="Contoh: Bahasa Indonesia (Duet), 5 Juz, Regu 1, Individu..."
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setEditingSantri(null)}
                  disabled={isSavingEdit}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-colors flex items-center space-x-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className={`w-4 h-4 text-white ${isSavingEdit ? 'animate-spin' : ''}`} />
                  <span>{isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PENDAFTAR BARU */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-[#075B45] bg-gradient-to-r from-[#075B45] to-[#0A785B] px-6 py-4 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center space-x-2.5">
                <UserPlus className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-base leading-tight">Tambah Pendaftar Baru</h3>
                  <p className="text-[11px] text-emerald-100">Daftarkan peserta santri baru langsung ke sistem</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingAdd && setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdd} className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm">
              {addError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{addError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">Nama Lengkap Santri *</label>
                  <input
                    type="text"
                    required
                    value={addForm.Nama_Lengkap}
                    onChange={(e) => setAddForm({ ...addForm, Nama_Lengkap: e.target.value.toUpperCase() })}
                    placeholder="Contoh: AHMAD FAUZI"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/10 outline-none font-semibold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Jenis Kelamin *</label>
                  <select
                    value={addForm.Jenis_Kelamin}
                    onChange={(e) => setAddForm({ ...addForm, Jenis_Kelamin: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none bg-white font-medium"
                  >
                    <option value="L">L (Laki-laki / Putra)</option>
                    <option value="P">P (Perempuan / Putri)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Tingkat *</label>
                  <select
                    value={addForm.Tingkat}
                    onChange={(e) => {
                      const nextTingkat = e.target.value;
                      const keyMap = {
                        'Tingkat Ula': 'ula',
                        'Tingkat Wustho': 'wustho',
                        'Tingkat Ulya': 'ulya',
                        'Tingkat MI': 'mi',
                        'Tingkat MHQ': 'mhq_juz',
                      };
                      const options = subKelasData?.[keyMap[nextTingkat]] || [];
                      const firstKelas = options[0] || '';
                      const { wali, wa } = resolveWaliAndWa(firstKelas);
                      const lowerKls = firstKelas.toLowerCase();
                      setAddForm({
                        ...addForm,
                        Tingkat: nextTingkat,
                        Kelas_Kategori: firstKelas,
                        Jenis_Kelamin: lowerKls.includes('putri') ? 'P' : (lowerKls.includes('putra') ? 'L' : addForm.Jenis_Kelamin),
                        Wali_Kelas: wali,
                        Nomor_WA: wa,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none bg-white font-medium"
                  >
                    <option value="Tingkat Ula">Tingkat Ula</option>
                    <option value="Tingkat Wustho">Tingkat Wustho</option>
                    <option value="Tingkat MI">Tingkat MI</option>
                    <option value="Tingkat Ulya">Tingkat Ulya</option>
                    <option value="Tingkat MHQ">Tingkat MHQ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Kelas / Kategori *</label>
                  <select
                    required
                    value={addForm.Kelas_Kategori}
                    onChange={(e) => {
                      const selectedKelas = e.target.value;
                      const { wali, wa } = resolveWaliAndWa(selectedKelas);
                      const lowerKls = selectedKelas.toLowerCase();
                      setAddForm({
                        ...addForm,
                        Kelas_Kategori: selectedKelas,
                        Jenis_Kelamin: lowerKls.includes('putri') ? 'P' : (lowerKls.includes('putra') ? 'L' : addForm.Jenis_Kelamin),
                        Wali_Kelas: wali,
                        Nomor_WA: wa,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none bg-white font-medium"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {(subKelasData?.[
                      {
                        'Tingkat Ula': 'ula',
                        'Tingkat Wustho': 'wustho',
                        'Tingkat Ulya': 'ulya',
                        'Tingkat MI': 'mi',
                        'Tingkat MHQ': 'mhq_juz',
                      }[addForm.Tingkat] || 'ula'
                    ] || []).map((kls) => (
                      <option key={kls} value={kls}>
                        {kls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Cabang Lomba *</label>
                  <select
                    required
                    value={addForm.Cabang_Lomba}
                    onChange={(e) => setAddForm({ ...addForm, Cabang_Lomba: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none bg-white font-medium"
                  >
                    <option value="">-- Pilih Cabang Lomba --</option>
                    {Array.from(new Set(CABANG_LOMBA_LIST.map((c) => c.name))).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Detail Cabang / Kategori</label>
                  <input
                    type="text"
                    value={addForm.Detail_Cabang}
                    onChange={(e) => setAddForm({ ...addForm, Detail_Cabang: e.target.value })}
                    placeholder="Contoh: Individu, Bahasa Indonesia (Duet), Regu 1"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Status Pendaftaran</label>
                  <select
                    value={addForm.Status}
                    onChange={(e) => setAddForm({ ...addForm, Status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none bg-white font-medium"
                  >
                    <option value="Terverifikasi">Terverifikasi</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Wali Kelas</label>
                  <input
                    type="text"
                    value={addForm.Wali_Kelas}
                    onChange={(e) => setAddForm({ ...addForm, Wali_Kelas: e.target.value })}
                    placeholder="Nama Wali Kelas"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Nomor WA Wali Kelas</label>
                  <input
                    type="text"
                    value={addForm.Nomor_WA}
                    onChange={(e) => setAddForm({ ...addForm, Nomor_WA: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">Catatan (Opsional)</label>
                  <textarea
                    rows={2}
                    value={addForm.Catatan}
                    onChange={(e) => setAddForm({ ...addForm, Catatan: e.target.value })}
                    placeholder="Catatan tambahan..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:border-[#075B45] outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingAdd}
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 font-bold text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdd}
                  className="px-5 py-2 rounded-xl bg-[#075B45] hover:bg-[#054736] text-white font-bold text-xs shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className={`w-4 h-4 text-white ${isSavingAdd ? 'animate-spin' : ''}`} />
                  <span>{isSavingAdd ? 'Menyimpan...' : 'Simpan Pendaftar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UNDUH REKAP PDF MODERN & SINKRON DATABASE */}
      {isDownloadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl border border-slate-100 space-y-4 relative overflow-hidden">
            {/* Top decorative gradient bar Hijau & Gold Al-Falah */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#054736] via-[#075B45] to-[#D9B45B]" />

            {/* Header Modal */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#054736] shrink-0 shadow-2xs">
                  <FileText className="w-5 h-5 text-[#054736]" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                    Unduh Rekap PDF Peserta
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Filter dokumen resmi daftar peserta musabaqah
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Fields: Tingkat, Cabang, dan Wali Kelas */}
            <div className="space-y-3 text-xs">
              
              {/* Field 1: Tingkat Perlombaan */}
              <div>
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Tingkat Perlombaan
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#054736]">
                    <Layers className="w-4 h-4" />
                  </div>
                  <select
                    value={downloadTingkat}
                    onChange={(e) => {
                      setDownloadTingkat(e.target.value);
                      setDownloadCabang('ALL');
                      setDownloadWali('ALL');
                    }}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50/70 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#054736] focus:border-[#054736] outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="ALL">Semua Tingkat ({tingkatStats.total} Peserta Terdaftar)</option>
                    <option value="Tingkat Ula">
                      Tingkat Ula (Sifir s/d Jurumiyah) {tingkatStats.ula > 0 ? `(${tingkatStats.ula} Peserta)` : '(0 Peserta)'}
                    </option>
                    <option value="Tingkat Wustho">
                      Tingkat Wustho (Imrithi s/d Alfiyah) {tingkatStats.wustho > 0 ? `(${tingkatStats.wustho} Peserta)` : '(0 Peserta)'}
                    </option>
                    <option value="Tingkat MI">
                      Tingkat MI (Semua Kelas 1 - 6) {tingkatStats.mi > 0 ? `(${tingkatStats.mi} Peserta)` : '(0 Peserta)'}
                    </option>
                    <option value="Tingkat MI (Kelas 1 & 2)">
                      Tingkat MI (Kelas 1 &amp; 2) {tingkatStats.mi12 > 0 ? `(${tingkatStats.mi12} Peserta)` : '(0 Peserta)'}
                    </option>
                    <option value="Tingkat MI (Kelas 3 & 4)">
                      Tingkat MI (Kelas 3 &amp; 4) {tingkatStats.mi34 > 0 ? `(${tingkatStats.mi34} Peserta)` : '(0 Peserta)'}
                    </option>
                    <option value="Tingkat MI (Kelas 5 & 6)">
                      Tingkat MI (Kelas 5 &amp; 6) {tingkatStats.mi56 > 0 ? `(${tingkatStats.mi56} Peserta)` : '(0 Peserta)'}
                    </option>
                    {tingkatStats.mhq > 0 && (
                      <option value="Tingkat MHQ">
                        Tingkat MHQ ({tingkatStats.mhq} Peserta)
                      </option>
                    )}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Field 2: Cabang Perlombaan (Hanya Cabang yang Sudah Terdaftar di Tingkat Ini) */}
              <div>
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Cabang Perlombaan (Terdaftar)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#054736]">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <select
                    value={downloadCabang}
                    onChange={(e) => {
                      setDownloadCabang(e.target.value);
                      setDownloadWali('ALL');
                    }}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50/70 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#054736] focus:border-[#054736] outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="ALL">
                      Semua Cabang Lomba ({availableCabangOptions.reduce((acc, c) => acc + c.count, 0)} Peserta)
                    </option>
                    {availableCabangOptions.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.count} Peserta)
                      </option>
                    ))}
                    {availableCabangOptions.length === 0 && (
                      <option value="NONE" disabled>
                        Belum ada peserta terdaftar di tingkat ini
                      </option>
                    )}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Field 3: Wali Kelas / Guru Pembina (Hanya Guru yang Memiliki Peserta Terdaftar) */}
              <div>
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Wali Kelas / Guru Pembina (Terdaftar)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#054736]">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <select
                    value={downloadWali}
                    onChange={(e) => setDownloadWali(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50/70 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#054736] focus:border-[#054736] outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="ALL">
                      Semua Wali Kelas ({availableWaliOptions.reduce((acc, w) => acc + w.count, 0)} Peserta)
                    </option>
                    {availableWaliOptions.map((w) => (
                      <option key={w.name} value={w.name}>
                        {w.name} ({w.count} Peserta)
                      </option>
                    ))}
                    {availableWaliOptions.length === 0 && (
                      <option value="NONE" disabled>
                        Belum ada santri untuk wali kelas pada filter ini
                      </option>
                    )}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Live Preview Summary Card */}
              <div className={`p-3 rounded-xl border transition-all ${
                downloadPreviewCount > 0 
                  ? 'bg-emerald-50/80 border-emerald-200/90 text-[#054736]' 
                  : 'bg-amber-50/80 border-amber-200 text-amber-900'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${
                      downloadPreviewCount > 0 ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'
                    }`} />
                    <span className="font-semibold text-xs text-slate-800">
                      {downloadPreviewCount > 0 ? 'Jumlah santri terdata:' : 'Belum ada santri terdaftar:'}
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    downloadPreviewCount > 0 ? 'bg-[#054736] text-white shadow-2xs' : 'bg-amber-200 text-amber-900'
                  }`}>
                    {downloadPreviewCount} Peserta
                  </span>
                </div>
                {downloadPreviewCount > 0 && (
                  <div className="mt-2 pt-2 border-t border-emerald-200/60 flex items-center justify-between text-[11px] text-emerald-900">
                    <span className="font-medium">Komposisi:</span>
                    <span className="font-semibold">
                      {downloadPreviewStats.putri} Putri • {downloadPreviewStats.putra} Putra
                    </span>
                  </div>
                )}
              </div>

            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(false)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>

              <button
                type="button"
                disabled={isDownloading}
                onClick={handleExecuteDownloadAllZip}
                title="Unduh semua cabang sebagai file Word terpisah per Tingkat dalam 1 ZIP"
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center space-x-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span>Unduh Semua (ZIP Word)</span>
              </button>

              <button
                type="button"
                disabled={downloadPreviewCount === 0 || isDownloading}
                onClick={handleExecuteDownloadWord}
                className="px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center space-x-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span>Unduh Word</span>
              </button>

              <button
                type="button"
                disabled={downloadPreviewCount === 0 || isDownloading}
                onClick={handleExecuteDownload}
                className="px-3.5 py-2 rounded-xl bg-[#054736] hover:bg-[#075B45] active:scale-95 text-white font-bold text-xs shadow-2xs flex items-center space-x-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span>{isDownloading ? 'Menyusun...' : 'Unduh PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. STICKY FLOATING BULK ACTION BAR */}
      {selectedIds.size > 0 && (
        <div className="santri-bulk-dock fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-1.5rem)] w-max bg-slate-900 text-white px-4 sm:px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-bold font-mono">
              {selectedIds.size} Santri Terpilih
            </span>
          </div>

          <div className="hidden sm:block h-4 w-px bg-slate-700" />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleBulkVerify}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Verifikasi Terpilih</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBulkWaOpen(true)}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
            >
              <WhatsAppIcon variant="white" className="w-3.5 h-3.5 shrink-0" />
              <span>Kirim WA</span>
            </button>

            <button
              type="button"
              onClick={handleBulkPending}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-600 transition-colors cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending</span>
            </button>

            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Batalkan pilihan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW & CETAK KARTU ID PESERTA (HORIZONTAL 86 x 54 mm) */}
      {isCardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-[#075B45] bg-gradient-to-r from-[#075B45] to-[#0A785B] px-5 py-4 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center space-x-2.5">
                <CreditCard className="w-5 h-5 text-white shrink-0" />
                <div>
                  <h3 className="font-bold text-base leading-tight">Cetak Kartu ID Peserta</h3>
                  <p className="text-[11px] text-emerald-100">Horizontal 86 × 54 mm • 8 kartu per lembar A4 • 1 kartu per santri</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isGeneratingCards && setIsCardModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Filter Cetak */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tingkat</label>
                  <select
                    value={cardTingkat}
                    onChange={(e) => {
                      setCardTingkat(e.target.value);
                      setCardKelas('ALL');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#075B45] outline-none bg-white font-semibold text-slate-800"
                  >
                    <option value="ALL">Semua Tingkat</option>
                    <option value="Tingkat Ula">Tingkat Ula</option>
                    <option value="Tingkat Wustho">Tingkat Wustho</option>
                    <option value="Tingkat MI">Tingkat MI</option>
                    <option value="Tingkat Ulya">Tingkat Ulya</option>
                    <option value="Tingkat MHQ">Tingkat MHQ</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cabang Lomba</label>
                  <select
                    value={cardCabang}
                    onChange={(e) => setCardCabang(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#075B45] outline-none bg-white font-semibold text-slate-800"
                  >
                    <option value="ALL">Semua Cabang</option>
                    {Array.from(new Set(CABANG_LOMBA_LIST.map((c) => c.name))).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kelas</label>
                  <select
                    value={cardKelas}
                    onChange={(e) => setCardKelas(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#075B45] outline-none bg-white font-semibold text-slate-800"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {cardAvailableKelas.map((kls) => (
                      <option key={kls} value={kls}>
                        {kls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Info Ringkas */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-semibold text-emerald-900">
                  Siap cetak: <strong>{cardPreviewList.length}</strong> kartu ({Math.ceil(cardPreviewList.length / 8)} halaman A4)
                </span>
                <span className="text-[11px] text-emerald-700">
                  Duet / Syarhil / CCM otomatis 1 kartu per santri (nomor sama)
                </span>
              </div>

              {/* Live Preview Kartu (Sampel pertama dari filter) */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Preview Desain Kartu ({cardPreviewList.length > 0 ? 'Sampel Data Pertama' : 'Contoh'})
                </div>
                {(() => {
                  const sample = cardPreviewList[0] || {
                    nama: 'AHMAD FAUZI',
                    cabang: 'MQK',
                    kelas: 'Imrithi A Putra',
                    tingkat: 'Wustho',
                    noPeserta: '0194'
                  };
                  return (
                    <div className="bg-slate-100 p-3 sm:p-4 rounded-2xl border border-slate-200 flex justify-center">
                      <div className="w-full max-w-[440px] aspect-[86/54] bg-white border-2 border-[#075B45] flex flex-col justify-between overflow-hidden shadow-md">
                        {/* KOP Resmi */}
                        <div className="px-2 pt-1.5 pb-1 border-b border-[#075B45]">
                          <img
                            src="/kop-resmi.jpg"
                            alt="KOP Resmi Musabaqoh Akhirussanah"
                            className="w-full h-auto object-contain block"
                          />
                        </div>

                        {/* Bar Judul */}
                        <div className="mx-2 mt-1 bg-[#075B45] text-white text-center font-extrabold tracking-wide text-[11px] sm:text-xs py-1">
                          KARTU TANDA PESERTA
                        </div>

                        {/* Body: Kiri Biodata Titik Dua, Kanan Kotak No Peserta */}
                        <div className="flex-1 px-2.5 py-1.5 flex items-stretch gap-2.5 min-h-0">
                          <div className="flex-1 flex flex-col justify-between py-0.5 text-[11px] sm:text-xs font-bold min-w-0">
                            <div className="flex items-baseline">
                              <span className="w-16 shrink-0 text-[#075B45]">NAMA</span>
                              <span className="w-3 shrink-0 text-[#075B45]">:</span>
                              <span className="text-slate-900 truncate">{sample.nama}</span>
                            </div>
                            <div className="flex items-baseline">
                              <span className="w-16 shrink-0 text-[#075B45]">CABANG</span>
                              <span className="w-3 shrink-0 text-[#075B45]">:</span>
                              <span className="text-slate-900 truncate">{sample.cabang}</span>
                            </div>
                            <div className="flex items-baseline">
                              <span className="w-16 shrink-0 text-[#075B45]">KELAS</span>
                              <span className="w-3 shrink-0 text-[#075B45]">:</span>
                              <span className="text-slate-900 truncate">{sample.kelas}</span>
                            </div>
                            <div className="flex items-baseline">
                              <span className="w-16 shrink-0 text-[#075B45]">TINGKAT</span>
                              <span className="w-3 shrink-0 text-[#075B45]">:</span>
                              <span className="text-slate-900 truncate">{sample.tingkat}</span>
                            </div>
                          </div>

                          <div className="w-28 sm:w-32 shrink-0 border-2 border-[#075B45] flex flex-col">
                            <div className="bg-[#075B45] text-white text-center text-[10px] font-extrabold py-0.5 tracking-wide">
                              NO. PESERTA
                            </div>
                            <div className="flex-1 flex items-center justify-center bg-white">
                              <span className="text-2xl sm:text-3xl font-black text-[#075B45] tracking-tight">
                                {sample.noPeserta}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="bg-[#075B45] text-white text-center font-bold text-[9px] sm:text-[10px] py-1 tracking-wide">
                          MUSABAQOH AKHIRUSSANAH 1447 H / 2026 M • YPPS AL-FALAH PUTAK
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={isGeneratingCards}
                onClick={() => setIsCardModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={isGeneratingCards || cardPreviewList.length === 0}
                onClick={handleDownloadKartuPdf}
                className="px-5 py-2 rounded-xl bg-[#075B45] hover:bg-[#054736] text-white font-bold text-xs shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className={`w-4 h-4 text-white ${isGeneratingCards ? 'animate-bounce' : ''}`} />
                <span>{isGeneratingCards ? 'Menyusun PDF...' : `Unduh PDF (${cardPreviewList.length} Kartu)`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KIRIM WHATSAPP MASSAL PENERIMAAN SANTRI */}
      <BulkWhatsAppDialog
        isOpen={isBulkWaOpen}
        onClose={() => setIsBulkWaOpen(false)}
        registrations={registrations}
        selectedIds={selectedIds}
      />

    </div>
  );
}
