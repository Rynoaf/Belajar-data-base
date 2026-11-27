import React from 'react';
import { Printer, X } from 'lucide-react';

export default function ReceiptModal({ transaction, onClose }) {
  if (!transaction) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-xs w-full overflow-hidden">
        <div id="thermal-receipt" className="p-5 font-mono text-xs text-black space-y-2">
          <div className="text-center border-b border-dashed border-black pb-2">
            <div className="font-bold text-sm">TOKO MAJU JAYA</div>
            <div>Jl. Sudirman No. 12, Jakarta</div>
            <div>Telp: 0812-3456-7890</div>
          </div>

          <div className="border-b border-dashed border-black pb-2 space-y-0.5">
            <div>No   : {transaction.invoiceNumber}</div>
            <div>Tgl  : {new Date(transaction.createdAt).toLocaleString('id-ID')}</div>
            <div>Kasir: {transaction.user?.name || '-'}</div>
            <div>Bayar: {transaction.paymentMethod}</div>
          </div>

          <div className="border-b border-dashed border-black pb-2 space-y-1.5">
            {transaction.items.map((item, idx) => (
              <div key={idx}>
                <div className="font-semibold">{item.product?.name}</div>
                <div className="flex justify-between">
                  <span>{item.quantity} x {Number(item.unitPrice).toLocaleString('id-ID')}</span>
                  <span>{Number(item.subtotal).toLocaleString('id-ID')}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 pt-1">
            <div className="flex justify-between font-bold text-sm">
              <span>TOTAL</span>
              <span>Rp {Number(transaction.totalAmount).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between">
              <span>TUNAI</span>
              <span>Rp {Number(transaction.cashPaid).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between">
              <span>KEMBALI</span>
              <span>Rp {Number(transaction.changeAmount).toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div className="text-center pt-3 border-t border-dashed border-black">
            <div>Terima Kasih Atas Kunjungan Anda</div>
            <div>Barang yang sudah dibeli tidak dapat ditukar</div>
          </div>
        </div>

        <div className="no-print bg-slate-100 p-3 flex gap-2">
          <button
            onClick={() => window.print()}
            className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-blue-700"
          >
            <Printer size={16} /> Cetak Struk
          </button>
          <button
            onClick={onClose}
            className="px-3 py-2 bg-white border rounded-lg text-sm hover:bg-slate-50"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
