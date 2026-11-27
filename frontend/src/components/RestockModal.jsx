import React, { useState } from 'react';
import api from '../api';

export default function RestockModal({ products, suppliers, onClose, onSuccess }) {
  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ productId: '', quantity: 1, unitCost: 0 }]);

  const addRow = () => setItems([...items, { productId: '', quantity: 1, unitCost: 0 }]);
  const updateRow = (index, field, value) => {
    const copy = [...items];
    copy[index][field] = value;
    setItems(copy);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/purchase-orders', { supplierId, notes, items });
      alert('Stok berhasil ditambahkan!');
      onSuccess();
      onClose();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal mencatat stok masuk');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl p-6 w-full max-w-2xl space-y-4">
        <h3 className="font-bold text-lg">Catat Barang Masuk (Restock / PO)</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-600">Pilih Supplier</label>
            <select required className="w-full border p-2 rounded-lg text-sm mt-1" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">-- Pilih Supplier --</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Catatan / No. Surat Jalan</label>
            <input type="text" placeholder="Opsional..." className="w-full border p-2 rounded-lg text-sm mt-1" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {items.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <select required className="col-span-6 border p-2 rounded text-sm" value={row.productId} onChange={(e) => updateRow(idx, 'productId', e.target.value)}>
                <option value="">-- Pilih Produk --</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}
              </select>
              <input required type="number" min="1" placeholder="Qty" className="col-span-2 border p-2 rounded text-sm" value={row.quantity} onChange={(e) => updateRow(idx, 'quantity', e.target.value)} />
              <input required type="number" min="0" placeholder="Harga Beli" className="col-span-4 border p-2 rounded text-sm" value={row.unitCost} onChange={(e) => updateRow(idx, 'unitCost', e.target.value)} />
            </div>
          ))}
        </div>

        <button type="button" onClick={addRow} className="text-sm text-blue-600 hover:underline">+ Tambah Baris Barang</button>
        <div className="flex justify-end gap-2 pt-3 border-t">
          <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-sm">Batal</button>
          <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">Simpan & Tambah Stok</button>
        </div>
      </form>
    </div>
  );
}
