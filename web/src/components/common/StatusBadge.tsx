import React from 'react';
import type { Lang, OrderStatus } from '../../types';
import { statusLabel } from '../../i18n/translations';
import { CheckCircle2, Clock, PackageCheck, Truck } from 'lucide-react';

export const OrderStatusBadge: React.FC<{ status: OrderStatus; lang: Lang }> = ({ status, lang }) => {
  const styles: Record<OrderStatus, string> = {
    ordered: 'bg-amber-100 text-amber-800 border-amber-200',
    arriving: 'bg-blue-100 text-blue-800 border-blue-200',
    received: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dispatched: 'bg-purple-100 text-purple-800 border-purple-200',
  };

  const icons: Record<OrderStatus, React.ReactNode> = {
    ordered: <Clock className="w-3.5 h-3.5" />,
    arriving: <Clock className="w-3.5 h-3.5" />,
    received: <PackageCheck className="w-3.5 h-3.5" />,
    dispatched: <Truck className="w-3.5 h-3.5" />,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${styles[status] || styles.ordered}`}>
      {icons[status]}
      {statusLabel(status, lang)}
    </span>
  );
};

export const OrderTimeline: React.FC<{
  status: OrderStatus;
  expectedArrivalDate?: string;
  transportDetails?: string;
  lang: Lang;
}> = ({ status, expectedArrivalDate, transportDetails, lang }) => {
  const steps: Array<{ key: OrderStatus; label: string; date?: string }> = [
    { key: 'ordered', label: statusLabel('ordered', lang) },
    {
      key: 'arriving',
      label: statusLabel('arriving', lang),
      date: expectedArrivalDate || undefined,
    },
    { key: 'received', label: statusLabel('received', lang) },
    { key: 'dispatched', label: statusLabel('dispatched', lang) },
  ];

  const orderIndex: Record<OrderStatus, number> = {
    ordered: 0,
    arriving: 1,
    received: 2,
    dispatched: 3,
  };
  const currentIdx = orderIndex[status] ?? 0;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((s, idx) => {
          const done = idx <= currentIdx;
          return (
            <div
              key={s.key}
              className={`flex items-start gap-2 p-2 rounded-lg border text-xs ${
                done
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 font-medium'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${done ? 'text-emerald-600' : 'text-slate-300'}`} />
              <span className="leading-tight">
                {s.label}
                {s.date && <span className="block whitespace-nowrap font-bold">{s.date}</span>}
              </span>
            </div>
          );
        })}
      </div>
      {transportDetails && (
        <div className="mt-2 flex items-center gap-2 text-xs bg-purple-50 text-purple-900 border border-purple-200 rounded-lg px-3 py-2">
          <Truck className="w-4 h-4 shrink-0 text-purple-700" />
          <span>
            <strong>{lang === 'te' ? 'రవాణా వివరాలు:' : 'Transport:'}</strong> {transportDetails}
          </span>
        </div>
      )}
    </div>
  );
};
