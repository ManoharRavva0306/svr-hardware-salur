import React from 'react';
import type { Bill, Lang } from '../../types';
import { Printer, X, Share2 } from 'lucide-react';

interface Props {
  bill: Bill | null;
  lang: Lang;
  onClose: () => void;
}

export const BillReceiptModal: React.FC<Props> = ({ bill, lang, onClose }) => {
  if (!bill) return null;

  const formatINR = (val: number) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handlePrint = () => {
    window.print();
  };

  const whatsappText =
    `Sri Venkata Ramana Hardware & Plastic Ropes\n` +
    `Bill No: ${bill.billNumber}\n` +
    `Customer: ${bill.customerName} (${bill.customerCode})\n` +
    `Date: ${bill.billDate.slice(0, 10)}\n` +
    `Person Who Took: ${bill.personWhoTook || '-'}\n` +
    `Total: ${formatINR(bill.totalAmount)} | Paid: ${formatINR(bill.paidAmount)} | Net Credit: ${formatINR(bill.creditAdded)}\n` +
    (bill.description ? `Notes: ${bill.description}` : '');

  const waUrl = bill.customerPhone
    ? `https://wa.me/91${bill.customerPhone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(whatsappText)}`
    : `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50 rounded-t-2xl">
          <span className="font-bold text-slate-800">
            {lang === 'te' ? 'బిల్లు రసీదు' : 'Digital Bill Receipt'} — {bill.billNumber}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-semibold hover:bg-brand-blue"
            >
              <Printer className="w-3.5 h-3.5" />
              {lang === 'te' ? 'ప్రింట్ / PDF' : 'Print / PDF'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-center border-b border-slate-200 pb-4">
            <img
              src="/logo.jpg"
              alt="Sri Venkata Ramana Hardware and Plastic Ropes"
              className="w-20 h-20 object-contain mx-auto mb-2 rounded-2xl border border-slate-200 bg-white p-1"
            />
            <h2 className="text-xl font-extrabold text-brand-navy">
              Sri Venkata Ramana Hardware and Plastic Ropes
            </h2>
            <p className="text-xs text-slate-500">
              శ్రీ వెంకటరమణ హార్డ్‌వేర్ &amp; ప్లాస్టిక్ రోప్స్
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Opp to Shivaji Statue, Pedda Bazar, Salur - 535591 • 📞 +91 93811 54509
            </p>
            <div className="mt-2 inline-flex items-center gap-3 text-xs font-semibold bg-slate-100 px-3 py-1 rounded-full text-slate-700">
              <span>Bill #: {bill.billNumber}</span>
              <span>•</span>
              <span>{bill.billDate.slice(0, 10)}</span>
              <span>•</span>
              <span className="uppercase">{bill.billType.replace('_', ' ')}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <div className="text-xs text-slate-500">{lang === 'te' ? 'కస్టమర్' : 'Customer'}</div>
              <div className="font-bold text-slate-900">
                {bill.customerName} <span className="text-brand-blue">({bill.customerCode})</span>
              </div>
              <div className="text-xs text-slate-600">{bill.customerType} • {bill.customerPhone}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">
                {lang === 'te' ? 'సరుకు తీసుకున్న వ్యక్తి' : 'Person Who Took It'}
              </div>
              <div className="font-semibold text-slate-900">{bill.personWhoTook || '—'}</div>
              <div className="text-xs text-slate-600 capitalize">
                {lang === 'te' ? 'చెల్లింపు' : 'Mode'}: {bill.paymentMode}
              </div>
            </div>
          </div>

          {bill.items && bill.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-left text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">{lang === 'te' ? 'వస్తువు' : 'Item'}</th>
                    <th className="py-2 px-2">{lang === 'te' ? 'సైజు / బరువు' : 'Size / Wt'}</th>
                    <th className="py-2 px-2 text-right">{lang === 'te' ? 'పరిమాణం' : 'Qty'}</th>
                    <th className="py-2 px-2 text-right">{lang === 'te' ? 'ధర' : 'Rate'}</th>
                    <th className="py-2 pl-2 text-right">{lang === 'te' ? 'మొత్తం' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bill.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-800">{it.productName}</div>
                        {it.pricingNote && <div className="text-xs text-slate-500">{it.pricingNote}</div>}
                      </td>
                      <td className="py-2.5 px-2 text-xs text-slate-600">
                        {it.variantLabel || '—'}
                        {it.weightKg > 0 ? ` (${it.weightKg} kg)` : ''}
                      </td>
                      <td className="py-2.5 px-2 text-right">{it.quantity}</td>
                      <td className="py-2.5 px-2 text-right text-xs">
                        {it.perKgPrice > 0 ? `${formatINR(it.perKgPrice)}/kg` : formatINR(it.unitPrice)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-semibold">{formatINR(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {bill.description && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-950">
              <div className="text-xs font-bold uppercase text-amber-800 mb-0.5">
                {lang === 'te' ? 'వివరాలు / నోట్స్' : 'Description / Notes'}
              </div>
              {bill.description}
            </div>
          )}

          <div className="border-t-2 border-slate-200 pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'te' ? 'మొత్తం బిల్లు' : 'Total Amount'}</span>
              <span className="font-bold text-slate-900">{formatINR(bill.totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{lang === 'te' ? 'చెల్లించిన మొత్తం' : 'Paid Amount'}</span>
              <span className="font-semibold text-emerald-700">{formatINR(bill.paidAmount)}</span>
            </div>
            <div className="flex justify-between text-base pt-2 border-t border-slate-100">
              <span className="font-bold text-slate-900">
                {bill.creditAdded < 0
                  ? (lang === 'te' ? 'ఖాతాలో జమ చేసినది' : 'Credited / Settled')
                  : (lang === 'te' ? 'బాకీలో కలిసిన మొత్తం' : 'Credit Added to Account')}
              </span>
              <span className={`font-extrabold ${bill.creditAdded > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {formatINR(Math.abs(bill.creditAdded))}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
