import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Search, Plus, Download, Trash2, Edit2, Filter, X, ExternalLink, QrCode, FileSpreadsheet, Upload, Archive } from 'lucide-react';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';

export default function QRCodeTable() {
  const [qrCodes, setQrCodes] = useState(() => {
    const raw = localStorage.getItem('qrCodes');
    try {
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    id: '',
    redirectUrl: '',
    qrData: ''
  });
  useEffect(() => {
    localStorage.setItem('qrCodes', JSON.stringify(qrCodes));
  }, [qrCodes]);
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkErrors, setBulkErrors] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewLimit, setPreviewLimit] = useState(5);
  const [showFilter, setShowFilter] = useState(false);
  const [filter, setFilter] = useState({ idPrefix: '', urlIncludes: '', hasQrData: 'any' });
  const [selectedIds, setSelectedIds] = useState(new Set());

  const getNextAutoId = () => {
    const nums = qrCodes.map((q) => {
      const m = String(q.id || '').match(/^QR(\d+)$/i);
      return m ? parseInt(m[1], 10) : 0;
    });
    const max = nums.length ? Math.max(...nums) : 0;
    const next = max + 1;
    return next > 3000 ? null : `QR${String(next).padStart(4, '0')}`;
  };

  // Filtrage
  const filteredQRCodes = qrCodes.filter(qr => 
    qr.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    qr.redirectUrl.toLowerCase().includes(searchTerm.toLowerCase()) ||
    qr.qrData.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const visibleQRCodes = filteredQRCodes.filter((qr) => {
    const okId = filter.idPrefix ? qr.id.toLowerCase().startsWith(filter.idPrefix.toLowerCase()) : true;
    const okUrl = filter.urlIncludes ? qr.redirectUrl.toLowerCase().includes(filter.urlIncludes.toLowerCase()) : true;
    const okData = filter.hasQrData === 'any' ? true : filter.hasQrData === 'yes' ? !!qr.qrData : !qr.qrData;
    return okId && okUrl && okData;
  });

  // Ouvrir modal d'ajout
  const handleAdd = () => {
    const autoId = getNextAutoId();
    if (!autoId) {
      alert('Limite atteinte: 3000 QR codes');
      return;
    }
    setFormData({ id: autoId, redirectUrl: '', qrData: '' });
    setEditingId(null);
    setShowAddModal(true);
  };

  const handleBulkOpen = () => {
    setShowBulkModal(true);
    setBulkRows([]);
    setBulkErrors([]);
  };

  const handleBulkClose = () => {
    setShowBulkModal(false);
    setBulkRows([]);
    setBulkErrors([]);
  };

  const normalizeHeader = (h) => {
    const s = String(h || '').toLowerCase().trim();
    if (['id', 'id qr', 'identifiant'].includes(s)) return 'id';
    if (['lien', 'lien de redirection', 'url', 'redirecturl'].includes(s)) return 'redirectUrl';
    if (['data', 'qr data', 'donnees qr', 'données qr', 'qrdata'].includes(s)) return 'qrData';
    return s;
  };

  const mapRow = (row) => {
    const out = { id: row.id || row.ID || '', redirectUrl: row.redirectUrl || row['Lien de redirection'] || row.URL || '', qrData: row.qrData || row['Données QR'] || row['Donnees QR'] || '' };
    return { id: String(out.id || '').trim(), redirectUrl: String(out.redirectUrl || '').trim(), qrData: String(out.qrData || '').trim() };
  };

  const validateRows = (rows) => {
    const errs = [];
    const seen = new Set(qrCodes.map(q => q.id));
    rows.forEach((r, i) => {
      if (!r.id || !r.redirectUrl) {
        errs.push(`Ligne ${i + 1}: ID et/ou Lien manquant`);
      }
      if (seen.has(r.id)) {
        errs.push(`Ligne ${i + 1}: ID déjà existant (${r.id})`);
      }
    });
    return errs;
  };

  const handleBulkFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        let rows = [];
        if (file.name.toLowerCase().endsWith('.csv')) {
          const text = reader.result;
          const lines = String(text).split(/\r?\n/).filter(l => l.trim().length > 0);
          if (lines.length === 0) {
            setBulkRows([]);
            setBulkErrors(['Fichier vide']);
            return;
          }
          const headers = lines[0].split(',').map(normalizeHeader);
          rows = lines.slice(1).map(line => {
            const parts = line.split(',');
            const obj = {};
            headers.forEach((h, idx) => { obj[h] = parts[idx] || ''; });
            return mapRow(obj);
          });
        } else {
          const wb = XLSX.read(reader.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const raw = XLSX.utils.sheet_to_json(ws, { defval: '' });
          rows = raw.map(mapRow);
        }
        const errs = validateRows(rows);
        setBulkRows(rows);
        setBulkErrors(errs);
        setShowPreview(true);
        setPreviewLimit(Math.min(rows.length, 5));
      } catch (err) {
        setBulkRows([]);
        const msg = err && err.message ? String(err.message) : '';
        setBulkErrors(['Erreur de lecture du fichier', msg].filter(Boolean));
      }
    };
    if (file.name.toLowerCase().endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  };

  const handleApplyBulk = () => {
    if (bulkErrors.length > 0) return;
    const expanded = bulkRows.map(r => ({ ...r, qrData: r.qrData || r.redirectUrl }));
    const newRows = expanded.filter(r => r.id && r.redirectUrl && !qrCodes.find(q => q.id === r.id));
    setQrCodes([...qrCodes, ...newRows]);
    setShowBulkModal(false);
    setBulkRows([]);
    setBulkErrors([]);
  };

  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const data = [
      ['ID', 'Lien de redirection', 'Données QR'],
      ['QR001', 'https://example.com/produit', 'QR_DATA_1'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'QR Codes');
    XLSX.writeFile(wb, 'template_qr.xlsx');
  };

  // Ouvrir modal d'édition
  const handleEdit = (qr) => {
    setFormData(qr);
    setEditingId(qr.id);
    setShowAddModal(true);
  };

  // Sauvegarder (ajouter ou modifier)
  const handleSave = () => {
    let cleanId = String(formData.id || '').trim();
    const cleanUrl = String(formData.redirectUrl || '').trim();
    const payload = String(formData.qrData || formData.redirectUrl || '').trim();
    if (!cleanUrl) {
      alert('Veuillez renseigner le Lien de redirection');
      return;
    }
    if (!cleanId) {
      const autoId = getNextAutoId();
      if (!autoId) {
        alert('Limite atteinte: 3000 QR codes');
        return;
      }
      cleanId = autoId;
    }

    if (editingId) {
      // Modification
      const record = { id: cleanId, redirectUrl: cleanUrl, qrData: payload };
      setQrCodes(qrCodes.map(qr => (qr.id === editingId ? record : qr)));
    } else {
      // Ajout
      if (qrCodes.find(qr => qr.id === cleanId)) {
        alert('Cet ID existe déjà');
        return;
      }
      const record = { id: cleanId, redirectUrl: cleanUrl, qrData: payload };
      setQrCodes([...qrCodes, record]);
    }
    
    setShowAddModal(false);
    setFormData({ id: '', redirectUrl: '', qrData: '' });
  };

  // Supprimer
  const handleDelete = (id) => {
    if (window.confirm('Voulez-vous vraiment supprimer ce QR code ?')) {
      setQrCodes(qrCodes.filter(qr => qr.id !== id));
    }
  };

  const generateQrPngDataUrl = (text, size = 512) => {
    return QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: size,
      color: { dark: '#000000', light: '#0000' },
    });
  };

  const downloadDataUrl = (dataUrl, filename) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownload = async (id) => {
    const qr = qrCodes.find((q) => q.id === id);
    if (!qr) return;
    const payload = qr.redirectUrl || qr.qrData || '';
    if (!payload) return;
    const dataUrl = await generateQrPngDataUrl(payload, 1024);
    downloadDataUrl(dataUrl, `qr_${id}.png`);
  };

  const handleExportAll = () => {
    const wb = XLSX.utils.book_new();
    const data = [
      ['ID', 'Lien de redirection', 'Données QR'],
      ...qrCodes.map((q) => [q.id, q.redirectUrl, q.qrData]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'QR Codes');
    XLSX.writeFile(wb, 'qr_codes.xlsx');
  };

  const handleDownloadZipPng = async () => {
    const list = selectedIds.size > 0 ? qrCodes.filter((q) => selectedIds.has(q.id)) : visibleQRCodes;
    if (!list.length) return;
    const zip = new JSZip();
    for (const qr of list) {
      const payload = qr.redirectUrl || qr.qrData || '';
      if (!payload) continue;
      const dataUrl = await generateQrPngDataUrl(payload, 1024);
      const base64 = dataUrl.split(',')[1];
      zip.file(`qr_${qr.id}.png`, base64, { base64: true });
    }
    const content = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(content);
    a.download = 'qr_codes_png.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const toggleSelect = (id) => {
    const s = new Set(selectedIds);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelectedIds(s);
  };

  const toggleSelectAllVisible = () => {
    const allSelected = visibleQRCodes.length > 0 && visibleQRCodes.every((q) => selectedIds.has(q.id));
    const s = new Set(selectedIds);
    if (allSelected) {
      visibleQRCodes.forEach((q) => s.delete(q.id));
    } else {
      visibleQRCodes.forEach((q) => s.add(q.id));
    }
    setSelectedIds(s);
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Supprimer ${selectedIds.size} éléments ?`)) return;
    setQrCodes(qrCodes.filter((q) => !selectedIds.has(q.id)));
    setSelectedIds(new Set());
  };

  return (
    <div className="min-h-screen w-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Gestion des QR Codes</h1>
          <p className="text-gray-600">Gérez vos codes QR et leurs liens de redirection</p>
        </div>

        {/* Toolbar */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            {/* Search */}
            <div className="relative flex-1 w-full md:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher par ID, lien ou données QR..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 w-full md:w-auto">
              <button onClick={() => setShowFilter(v => !v)} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-medium">
                <Filter className="w-4 h-4" />
                Filtres
              </button>
              <button
                onClick={handleAdd}
                className="flex items-center gap-2 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold shadow-sm flex-1 md:flex-initial justify-center"
              >
                <Plus className="w-5 h-5" />
                Ajouter un QR
              </button>
              <button onClick={handleExportAll} className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-yellow-700 transition font-semibold shadow-sm flex-1 md:flex-initial justify-center">
                <Download className="w-5 h-5" />
                Télécharger tous
              </button>
              <button onClick={handleDownloadZipPng} disabled={selectedIds.size === 0 && visibleQRCodes.length === 0} className="flex items-center gap-2 px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition font-semibold shadow-sm flex-1 md:flex-initial justify-center disabled:opacity-50">
                <Archive className="w-5 h-5" />
                PNG en ZIP
              </button>
              <button onClick={handleDeleteSelected} disabled={selectedIds.size === 0} className="flex items-center gap-2 px-6 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition font-semibold shadow-sm flex-1 md:flex-initial justify-center disabled:opacity-50">
                <Trash2 className="w-5 h-5" />
                Supprimer sélection
              </button>
              <button
                onClick={handleBulkOpen}
                className='bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition font-semibold shadow-sm flex-1 md:flex-initial justify-center'
              >Créer plusieurs en un clic</button>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-4 pt-4 border-t border-gray-200 flex gap-6 text-sm">
            <span className="text-gray-600">
              Total : <span className="font-semibold text-gray-900">{qrCodes.length}</span>
            </span>
            <span className="text-gray-600">
              Affichés : <span className="font-semibold text-gray-900">{visibleQRCodes.length}</span>
            </span>
            <span className="text-gray-600">
              Sélectionnés : <span className="font-semibold text-gray-900">{selectedIds.size}</span>
            </span>
          </div>
        </div>

        {showFilter && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">ID commence par</label>
                <input
                  type="text"
                  value={filter.idPrefix}
                  onChange={(e) => setFilter({ ...filter, idPrefix: e.target.value })}
                  placeholder="Ex: QR00"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Lien contient</label>
                <input
                  type="text"
                  value={filter.urlIncludes}
                  onChange={(e) => setFilter({ ...filter, urlIncludes: e.target.value })}
                  placeholder="Ex: domaine.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Données QR</label>
                <select
                  value={filter.hasQrData}
                  onChange={(e) => setFilter({ ...filter, hasQrData: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="any">Tous</option>
                  <option value="yes">Avec données</option>
                  <option value="no">Sans données</option>
                </select>
              </div>
            </div>
            <div className="mt-4 flex gap-3 justify-end">
              <button onClick={() => setFilter({ idPrefix: '', urlIncludes: '', hasQrData: 'any' })} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Réinitialiser</button>
              <button onClick={() => setShowFilter(false)} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">Fermer filtres</button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-4 text-left">
                    <input
                      type="checkbox"
                      checked={visibleQRCodes.length > 0 && visibleQRCodes.every((q) => selectedIds.has(q.id))}
                      onChange={() => toggleSelectAllVisible()}
                    />
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    ID QR
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-yellow-100">
                    Lien de redirection
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    QR Data
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {visibleQRCodes.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center">
                      <QrCode className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500 font-medium">Aucun QR code trouvé</p>
                      <p className="text-gray-400 text-sm mt-1">
                        {searchTerm ? 'Essayez une autre recherche' : 'Commencez par ajouter un QR code'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  visibleQRCodes.map((qr) => (
                    <tr key={qr.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(qr.id)}
                          onChange={() => toggleSelect(qr.id)}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                            <QrCode className="w-5 h-5 text-red-600" />
                          </div>
                          <span className="font-semibold text-gray-900">{qr.id}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <a
                          href={qr.redirectUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition group"
                        >
                          <span className="truncate max-w-xs">{qr.redirectUrl}</span>
                          <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition flex-shrink-0" />
                        </a>
                      </td>
                      <td className="px-6 py-4">
                        <code className="px-2 py-1 bg-gray-100 rounded text-sm text-gray-700 font-mono">
                          {qr.qrData}
                        </code>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleDownload(qr.id)}
                            className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition"
                            title="Télécharger"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(qr)}
                            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Modifier"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(qr.id)}
                            className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Ajout/Édition */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">
                {editingId ? 'Modifier le QR Code' : 'Ajouter un QR Code'}
              </h2>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  ID QR *
                </label>
                <input
                  type="text"
                  value={formData.id}
                  onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                  disabled
                  placeholder="Auto-incrémenté (QR0001 → QR3000)"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Lien de redirection *
                </label>
                <input
                  type="url"
                  value={formData.redirectUrl}
                  onChange={(e) => setFormData({ ...formData, redirectUrl: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Données QR (optionnel)
                </label>
                <input
                  type="text"
                  value={formData.qrData}
                  onChange={(e) => setFormData({ ...formData, qrData: e.target.value })}
                  placeholder="Si vide, le lien sera encodé"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex gap-3 justify-end">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-semibold"
              >
                Annuler
              </button>
              <button
                onClick={handleSave}
                className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold"
              >
                {editingId ? 'Enregistrer' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">Import en masse</h2>
              <div className="flex gap-2">
                <button onClick={handleDownloadTemplate} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-semibold flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  Télécharger modèle Excel
                </button>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-700">Fichier Excel (.xlsx) ou CSV</label>
                <input type="file" accept=".xlsx,.csv" onChange={handleBulkFileChange} className="block w-full text-sm text-gray-700" />
                <p className="text-xs text-gray-500">Colonnes: ID, Lien de redirection. Données QR optionnelle.</p>
              </div>

              <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-sm text-gray-700">Lignes importées: <span className="font-semibold text-gray-900">{bulkRows.length}</span></div>
                  <div className="text-sm text-gray-700">Valides: <span className="font-semibold text-green-700">{bulkRows.filter(r => r.id && r.redirectUrl && !qrCodes.find(q => q.id === r.id)).length}</span></div>
                  <div className="text-sm text-gray-700">Erreurs: <span className="font-semibold text-red-700">{bulkErrors.length}</span></div>
                </div>
                <button onClick={() => setShowPreview(v => !v)} className="px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-100">
                  {showPreview ? 'Masquer l’aperçu' : 'Afficher l’aperçu (5 lignes)'}
                </button>
              </div>

              {showPreview && bulkRows.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border border-gray-200">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold text-gray-700">ID</th>
                        <th className="px-4 py-2 text-left font-semibold text-gray-700">Lien</th>
                        <th className="px-4 py-2 text-left font-semibold text-gray-700">QR</th>
                      </tr>
                    </thead>
                    <tbody className="border border-gray-200 divide-y divide-gray-200">
                      {bulkRows.slice(0, previewLimit || bulkRows.length).map((r, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-900">{r.id}</td>
                          <td className="px-4 py-2 text-blue-600 truncate max-w-xs">{r.redirectUrl}</td>
                          <td className="px-4 py-2 text-gray-700">{r.qrData || r.redirectUrl}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="flex items-center gap-2 mt-3">
                    <span className="text-xs text-gray-600">Taille de l’aperçu:</span>
                    <select
                      value={previewLimit}
                      onChange={(e) => setPreviewLimit(Number(e.target.value))}
                      className="text-xs border border-gray-300 rounded px-2 py-1"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={0}>Tous</option>
                    </select>
                  </div>
                </div>
              )}

              {bulkErrors.length > 0 && (
                <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-2">
                  {bulkErrors.map((e, i) => (<div key={i}>{e}</div>))}
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-200 flex gap-3 justify-end">
              <button onClick={handleBulkClose} className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-semibold">Fermer</button>
              <button onClick={handleApplyBulk} disabled={bulkRows.filter(r => r.id && r.redirectUrl && !qrCodes.find(q => q.id === r.id)).length === 0 || bulkErrors.length > 0} className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold disabled:opacity-50">Ajouter {bulkRows.filter(r => r.id && r.redirectUrl && !qrCodes.find(q => q.id === r.id)).length} éléments</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
