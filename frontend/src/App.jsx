import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Package, ShoppingCart, BarChart3, History, Truck, Download, Plus, Pencil, Trash2, LogOut, Search, Printer } from 'lucide-react';
import api from './api';
import ReceiptModal from './components/ReceiptModal';
import RestockModal from './components/RestockModal';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [tab, setTab] = useState('pos');
  const [authForm, setAuthForm] = useState({ email: '', password: '' });

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [stats, setStats] = useState(null);

  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [cashPaid, setCashPaid] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prodForm, setProdForm] = useState({ sku: '', name: '', categoryId: '', buyPrice: '', sellPrice: '', stock: '', minStock: 5 });
  const [newSupplier, setNewSupplier] = useState({ name: '', phone: '', address: '' });

  useEffect(() => {
    if (user) loadAllData();
  }, [user, search, selectedCat, onlyLowStock]);

  const loadAllData = async () => {
    const [prodRes, catRes, supRes, trxRes, poRes, statRes] = await Promise.all([
      api.get('/products', { params: { search, categoryId: selectedCat, lowStock: onlyLowStock } }),
      api.get('/categories'),
      api.get('/suppliers'),
      api.get('/transactions'),
      api.get('/purchase-orders'),
      api.get('/stats')
    ]);
    setProducts(prodRes.data);
    setCategories(catRes.data);
    setSuppliers(supRes.data);
    setTransactions(trxRes.data);
    setPurchaseOrders(poRes.data);
    setStats(statRes.data);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/login', authForm);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setUser(res.data.user);
    } catch (err) {
      alert(err.response?.data?.error || 'Login gagal');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
  };

  const handleExportExcel = () => {
    const rows = products.map((p) => ({
      SKU: p.sku,
      'Nama Produk': p.name,
      Kategori: p.category?.name || '-',
      'Harga Beli': Number(p.buyPrice),
      'Harga Jual': Number(p.sellPrice),
      Stok: p.stock,
      'Batas Min': p.minStock
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stok_Barang');
    XLSX.writeFile(wb, `Stok_Toko_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, prodForm);
      } else {
        await api.post('/products', prodForm);
      }
      setProdModalOpen(false);
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menyimpan');
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Hapus produk ini?')) return;
    try {
      await api.delete(`/products/${id}`);
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menghapus');
    }
  };

  const handleAddSupplier = async (e) => {
    e.preventDefault();
    await api.post('/suppliers', newSupplier);
    setNewSupplier({ name: '', phone: '', address: '' });
    loadAllData();
  };

  const addToCart = (product) => {
    if (product.stock <= 0) return alert('Stok habis!');
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) {
        if (found.quantity >= product.stock) return prev;
        return prev.map((i) => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const cartTotal = cart.reduce((sum, i) => sum + Number(i.product.sellPrice) * i.quantity, 0);

  const handleCheckout = async () => {
    try {
      const res = await api.post('/transactions', {
        paymentMethod,
        cashPaid: paymentMethod === 'CASH' ? Number(cashPaid || cartTotal) : cartTotal,
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
      });
      setCart([]);
      setCashPaid('');
      setActiveReceipt(res.data);
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.error || 'Transaksi gagal');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-2xl shadow-sm border w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-bold text-blue-600">TokoPOS Pro</h1>
          <p className="text-sm text-slate-500">Masuk untuk mengelola kasir & stok</p>
          <input type="email" required placeholder="Email" className="w-full border p-2.5 rounded-lg" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
          <input type="password" required placeholder="Password" className="w-full border p-2.5 rounded-lg" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
          <button type="submit" className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700">Login</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b px-6 py-3 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex items-center gap-6 flex-wrap">
          <span className="font-bold text-xl text-blue-600">TokoPOS</span>
          <nav className="flex gap-1.5 flex-wrap">
            {[
              { id: 'pos', label: 'Kasir', icon: ShoppingCart },
              { id: 'inventory', label: 'Stok Barang', icon: Package },
              { id: 'restock', label: 'Barang Masuk & Supplier', icon: Truck },
              { id: 'history', label: 'Riwayat Struk', icon: History },
              { id: 'dashboard', label: 'Statistik', icon: BarChart3 }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} onClick={() => setTab(item.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${tab === item.id ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'}`}>
                  <Icon size={16} /> {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <span>{user.name} <span className="text-xs bg-slate-200 px-2 py-0.5 rounded font-semibold">{user.role}</span></span>
          <button onClick={handleLogout} className="text-red-600 hover:underline flex items-center gap-1"><LogOut size={16} /> Keluar</button>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto p-6 flex-1">
        {tab === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 text-slate-400" size={18} />
                <input type="text" placeholder="Cari nama produk atau scan barcode SKU..." className="w-full pl-10 pr-4 py-2.5 bg-white border rounded-xl" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {products.map((p) => (
                  <button key={p.id} onClick={() => addToCart(p)} disabled={p.stock <= 0} className="bg-white p-4 rounded-xl border text-left hover:border-blue-500 transition disabled:opacity-40">
                    <div className="text-xs text-slate-400 font-mono">{p.sku}</div>
                    <div className="font-semibold truncate mt-0.5">{p.name}</div>
                    <div className="text-blue-600 font-bold mt-2">Rp {Number(p.sellPrice).toLocaleString('id-ID')}</div>
                    <div className={`text-xs mt-1 ${p.stock <= p.minStock ? 'text-red-500 font-semibold' : 'text-slate-500'}`}>Sisa Stok: {p.stock}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border h-fit space-y-4">
              <h2 className="font-bold text-lg border-b pb-2">Keranjang Kasir</h2>
              {cart.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">Klik produk untuk menambahkan</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {cart.map((c) => (
                    <div key={c.product.id} className="flex justify-between items-center text-sm border-b pb-2">
                      <div>
                        <div className="font-medium">{c.product.name}</div>
                        <div className="text-slate-500">Rp {Number(c.product.sellPrice).toLocaleString('id-ID')} x {c.quantity}</div>
                      </div>
                      <button onClick={() => setCart(cart.filter((i) => i.product.id !== c.product.id))} className="text-red-500 text-xs hover:underline">Hapus</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t space-y-3">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total Tagihan</span>
                  <span>Rp {cartTotal.toLocaleString('id-ID')}</span>
                </div>
                <select className="w-full border p-2 rounded-lg text-sm" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="CASH">Tunai (CASH)</option>
                  <option value="QRIS">QRIS</option>
                  <option value="TRANSFER">Transfer Bank</option>
                </select>
                {paymentMethod === 'CASH' && (
                  <input type="number" placeholder="Uang Tunai Diterima (Rp)" className="w-full border p-2 rounded-lg text-sm" value={cashPaid} onChange={(e) => setCashPaid(e.target.value)} />
                )}
                <button onClick={handleCheckout} disabled={cart.length === 0} className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-slate-300">Proses Bayar & Struk</button>
              </div>
            </div>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 justify-between items-center bg-white p-4 rounded-xl border">
              <div className="flex flex-wrap gap-3 items-center">
                <input type="text" placeholder="Cari SKU / Nama..." className="border px-3 py-2 rounded-lg text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
                <select className="border px-3 py-2 rounded-lg text-sm" value={selectedCat} onChange={(e) => setSelectedCat(e.target.value)}>
                  <option value="">Semua Kategori</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={onlyLowStock} onChange={(e) => setOnlyLowStock(e.target.checked)} />
                  Stok Menipis
                </label>
              </div>

              <div className="flex gap-2">
                <button onClick={handleExportExcel} className="flex items-center gap-1.5 bg-emerald-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-emerald-700"><Download size={16} /> Export Excel</button>
                {user.role === 'ADMIN' && (
                  <button onClick={() => { setEditingProduct(null); setProdForm({ sku: '', name: '', categoryId: '', buyPrice: '', sellPrice: '', stock: '', minStock: 5 }); setProdModalOpen(true); }} className="flex items-center gap-1.5 bg-blue-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-blue-700">
                    <Plus size={16} /> Produk Baru
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 text-slate-600 uppercase text-xs">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Nama Produk</th>
                    <th className="p-3">Kategori</th>
                    <th className="p-3">Harga Beli</th>
                    <th className="p-3">Harga Jual</th>
                    <th className="p-3">Stok</th>
                    {user.role === 'ADMIN' && <th className="p-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-xs">{p.sku}</td>
                      <td className="p-3 font-medium">{p.name}</td>
                      <td className="p-3">{p.category?.name || '-'}</td>
                      <td className="p-3">Rp {Number(p.buyPrice).toLocaleString('id-ID')}</td>
                      <td className="p-3 font-semibold">Rp {Number(p.sellPrice).toLocaleString('id-ID')}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.stock <= p.minStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{p.stock} unit</span>
                      </td>
                      {user.role === 'ADMIN' && (
                        <td className="p-3 text-right space-x-2">
                          <button onClick={() => { setEditingProduct(p); setProdForm({ ...p, categoryId: p.categoryId || '' }); setProdModalOpen(true); }} className="text-blue-600"><Pencil size={16} className="inline" /></button>
                          <button onClick={() => handleDeleteProduct(p.id)} className="text-red-600"><Trash2 size={16} className="inline" /></button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'restock' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-lg">Riwayat Barang Masuk (Purchase Order)</h2>
                {user.role === 'ADMIN' && (
                  <button onClick={() => setRestockModalOpen(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5"><Plus size={16} /> Catat Restock Baru</button>
                )}
              </div>

              <div className="bg-white rounded-xl border overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-100 text-xs uppercase">
                    <tr>
                      <th className="p-3">No. PO</th>
                      <th className="p-3">Tanggal</th>
                      <th className="p-3">Supplier</th>
                      <th className="p-3">Total Modal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {purchaseOrders.map((po) => (
                      <tr key={po.id}>
                        <td className="p-3 font-mono text-xs">{po.poNumber}</td>
                        <td className="p-3">{new Date(po.createdAt).toLocaleDateString('id-ID')}</td>
                        <td className="p-3 font-medium">{po.supplier?.name}</td>
                        <td className="p-3 font-semibold">Rp {Number(po.totalCost).toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border h-fit space-y-4">
              <h3 className="font-bold">Daftar Supplier</h3>
              {user.role === 'ADMIN' && (
                <form onSubmit={handleAddSupplier} className="space-y-2 border-b pb-4">
                  <input required placeholder="Nama Supplier / PT" className="w-full border p-2 rounded text-sm" value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} />
                  <input placeholder="No. Telepon" className="w-full border p-2 rounded text-sm" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} />
                  <button type="submit" className="w-full bg-slate-800 text-white py-2 rounded text-sm">+ Simpan Supplier</button>
                </form>
              )}
              <div className="space-y-2 text-sm">
                {suppliers.map((s) => (
                  <div key={s.id} className="p-2.5 bg-slate-50 rounded-lg">
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-xs text-slate-500">{s.phone || 'Tanpa no. telp'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-100 text-xs uppercase">
                <tr>
                  <th className="p-3">No. Invoice</th>
                  <th className="p-3">Waktu</th>
                  <th className="p-3">Kasir</th>
                  <th className="p-3">Metode</th>
                  <th className="p-3">Total</th>
                  <th className="p-3 text-right">Struk</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono text-xs">{t.invoiceNumber}</td>
                    <td className="p-3">{new Date(t.createdAt).toLocaleString('id-ID')}</td>
                    <td className="p-3">{t.user?.name}</td>
                    <td className="p-3">{t.paymentMethod}</td>
                    <td className="p-3 font-bold">Rp {Number(t.totalAmount).toLocaleString('id-ID')}</td>
                    <td className="p-3 text-right">
                      <button onClick={() => setActiveReceipt(t)} className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs font-medium"><Printer size={14} /> Lihat / Cetak</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'dashboard' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border">
                <div className="text-sm text-slate-500">Omzet Hari Ini</div>
                <div className="text-2xl font-bold mt-1">Rp {stats.todayRevenue.toLocaleString('id-ID')}</div>
              </div>
              <div className="bg-white p-5 rounded-xl border">
                <div className="text-sm text-slate-500">Transaksi Hari Ini</div>
                <div className="text-2xl font-bold mt-1">{stats.todayTransactions} Struk</div>
              </div>
              <div className="bg-white p-5 rounded-xl border">
                <div className="text-sm text-slate-500">Total Produk</div>
                <div className="text-2xl font-bold mt-1">{stats.totalProducts} Item</div>
              </div>
              <div className="bg-white p-5 rounded-xl border">
                <div className="text-sm text-slate-500">Perlu Restock</div>
                <div className="text-2xl font-bold text-red-600 mt-1">{stats.lowStockCount} Produk</div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border">
              <h3 className="font-bold mb-4">Grafik Penjualan 7 Hari Terakhir</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.chart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(v) => `Rp ${Number(v).toLocaleString('id-ID')}`} />
                    <Bar dataKey="total" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </main>

      {prodModalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveProduct} className="bg-white rounded-xl p-6 w-full max-w-md space-y-3">
            <h3 className="font-bold text-lg">{editingProduct ? 'Edit Produk' : 'Tambah Produk'}</h3>
            <input required placeholder="Kode SKU" className="w-full border p-2 rounded" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} />
            <input required placeholder="Nama Barang" className="w-full border p-2 rounded" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} />
            <select className="w-full border p-2 rounded" value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}>
              <option value="">-- Kategori --</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" placeholder="Harga Beli" className="border p-2 rounded" value={prodForm.buyPrice} onChange={(e) => setProdForm({ ...prodForm, buyPrice: e.target.value })} />
              <input required type="number" placeholder="Harga Jual" className="border p-2 rounded" value={prodForm.sellPrice} onChange={(e) => setProdForm({ ...prodForm, sellPrice: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" placeholder="Stok" className="border p-2 rounded" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} />
              <input required type="number" placeholder="Min. Stok" className="border p-2 rounded" value={prodForm.minStock} onChange={(e) => setProdForm({ ...prodForm, minStock: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProdModalOpen(false)} className="px-4 py-2 border rounded-lg">Batal</button>
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {restockModalOpen && (
        <RestockModal products={products} suppliers={suppliers} onClose={() => setRestockModalOpen(false)} onSuccess={loadAllData} />
      )}

      <ReceiptModal transaction={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
