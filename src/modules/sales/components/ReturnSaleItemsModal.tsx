import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Plus, Trash2, Undo2 } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { SearchableSelect } from '../../../shared/components/SearchableSelect';
import { useReturnSaleItems } from '../hooks/useSales';
import { useCreditById, useOpenClientCredits } from '../../credits/hooks/useCredits';
import { creditAccountLabel } from '../../credits/utils/creditReference';
import type { Company, CreditAccount, PriceTier, Product, ProductPrice, Sale } from '../../../shared/types';

interface ReturnSaleItemsModalProps {
  sale: Sale | null;
  onClose: () => void;
  products: Product[];
  companies: Company[];
  priceTiers: PriceTier[];
  stockByCompanyMap: Record<string, Map<string, number>>;
}

interface ReplacementDraft {
  productId: string;
  priceTier: string;
  quantity: number;
  unitPrice: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => `S/ ${n.toFixed(2)}`;
const emptyReplacement = (): ReplacementDraft => ({ productId: '', priceTier: '', quantity: 0, unitPrice: 0 });

/**
 * Product return on a credit sale, with an optional exchange for other products.
 * Nothing is refunded in cash: a paid surplus goes to the client's other open accounts.
 */
export function ReturnSaleItemsModal({ sale, onClose, products, companies, priceTiers, stockByCompanyMap }: ReturnSaleItemsModalProps) {
  const [returned, setReturned] = useState<number[]>([]);
  const [replacements, setReplacements] = useState<ReplacementDraft[]>([]);
  const [reason, setReason] = useState('');
  const returnMutation = useReturnSaleItems();
  const { data: credit, isLoading: creditLoading } = useCreditById(sale?.creditId || '');
  const { data: openCreditsData } = useOpenClientCredits(sale?.clientId || '');

  useEffect(() => {
    if (!sale) return;
    setReturned(sale.items.map(() => 0));
    setReplacements([]);
    setReason('');
  }, [sale?.id]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  // Stock is handled in general: the total across warehouses, without asking which one.
  const totalStock = useMemo(() => {
    const totals = new Map<string, number>();
    for (const company of companies) {
      stockByCompanyMap[company.id]?.forEach((quantity, productId) => {
        if (quantity > 0) totals.set(productId, round2((totals.get(productId) || 0) + quantity));
      });
    }
    return totals;
  }, [companies, stockByCompanyMap]);
  const productsWithStock = useMemo(() => products.filter((p) => (totalStock.get(p.id) || 0) > 0), [products, totalStock]);

  const otherOpenCredits: CreditAccount[] = useMemo(() => {
    const list: CreditAccount[] = Array.isArray(openCreditsData) ? openCreditsData : [];
    return list.filter((c) => c.id !== sale?.creditId && (c.currency || 'PEN') === 'PEN' && c.pendingAmount > 0);
  }, [openCreditsData, sale?.creditId]);

  const summary = useMemo(() => {
    if (!sale) return null;
    const returnedValue = round2(sale.items.reduce((sum, item, idx) => sum + (returned[idx] || 0) * item.unitPrice, 0));
    const replacementValue = round2(replacements.reduce((sum, r) => sum + round2(r.quantity * r.unitPrice), 0));
    const keptTotal = round2(sale.items.reduce((sum, item, idx) => {
      const back = returned[idx] || 0;
      return sum + (back > 0 ? round2((item.quantity - back) * item.unitPrice) : item.subtotal);
    }, 0));
    const newTotal = round2(keptTotal + replacementValue);
    const creditTotal = credit?.totalAmount ?? sale.creditTotalAmount ?? sale.total;
    const paid = credit?.paidAmount ?? sale.creditPaidAmount ?? 0;
    const newCreditTotal = round2(creditTotal + (newTotal - sale.total));
    const surplus = round2(Math.max(0, paid - newCreditTotal));
    const newPending = round2(Math.max(0, newCreditTotal - paid));

    // Oldest account first, the same order the server uses.
    const allocations: { credit: CreditAccount; amount: number }[] = [];
    let remaining = surplus;
    for (const target of otherOpenCredits) {
      if (remaining <= 0) break;
      const amount = round2(Math.min(remaining, target.pendingAmount));
      allocations.push({ credit: target, amount });
      remaining = round2(remaining - amount);
    }
    return { returnedValue, replacementValue, newTotal, paid, newCreditTotal, surplus, newPending, allocations, uncovered: remaining };
  }, [sale, returned, replacements, credit, otherOpenCredits]);

  if (!sale || !summary) return null;

  const priceFor = (productId: string, tierId: string): number | undefined =>
    productById.get(productId)?.prices?.find((p: ProductPrice) => p.priceTierId === tierId && !p.companyId)?.price;

  const updateReplacement = (idx: number, patch: Partial<ReplacementDraft>) => {
    setReplacements((prev) => prev.map((row, i) => {
      if (i !== idx) return row;
      const next = { ...row, ...patch };
      if (('productId' in patch || 'priceTier' in patch) && next.productId && next.priceTier) {
        const price = priceFor(next.productId, next.priceTier);
        if (price !== undefined) next.unitPrice = price;
      }
      return next;
    }));
  };

  const stockOf = (row: ReplacementDraft) => totalStock.get(row.productId) || 0;
  const requestedOf = (productId: string) => round2(replacements.reduce((sum, r) => sum + (r.productId === productId ? r.quantity : 0), 0));

  /** Takes each exchanged product from the warehouses that hold it, fullest first. */
  const splitByWarehouse = () => {
    const left = new Map<string, number>();
    const lines: { productId: string; companyId: string; priceTier: string; quantity: number; unitPrice: number }[] = [];
    for (const row of replacements) {
      const sources = companies
        .map((c) => {
          const key = `${row.productId}:${c.id}`;
          if (!left.has(key)) left.set(key, stockByCompanyMap[c.id]?.get(row.productId) || 0);
          return { companyId: c.id, key };
        })
        .sort((a, b) => (left.get(b.key) || 0) - (left.get(a.key) || 0));
      let pending = Number(row.quantity);
      for (const source of sources) {
        const available = left.get(source.key) || 0;
        if (pending <= 0 || available <= 0) continue;
        const quantity = round2(Math.min(pending, available));
        lines.push({ productId: row.productId, companyId: source.companyId, priceTier: row.priceTier, quantity, unitPrice: Number(row.unitPrice) });
        left.set(source.key, round2(available - quantity));
        pending = round2(pending - quantity);
      }
    }
    return lines;
  };

  const anyReturned = returned.some((q) => q > 0);
  const returnsEverything = sale.items.every((item, idx) => (returned[idx] || 0) >= item.quantity) && replacements.length === 0;
  const invalidReturn = sale.items.some((item, idx) => (returned[idx] || 0) < 0 || (returned[idx] || 0) > item.quantity);
  const incompleteReplacement = replacements.some((r) => !r.productId || !r.priceTier || r.quantity <= 0 || r.unitPrice < 0);
  const overStock = replacements.some((r) => r.productId && requestedOf(r.productId) > stockOf(r));
  const creditMissing = !sale.creditId || (!creditLoading && !credit);
  const reasonOk = reason.trim().length >= 5;
  const canSave = anyReturned && !returnsEverything && !invalidReturn && !incompleteReplacement && !overStock
    && !creditMissing && !creditLoading && summary.newCreditTotal >= 0 && summary.uncovered <= 0 && reasonOk && !returnMutation.isPending;

  const handleSave = async () => {
    if (!canSave) return;
    try {
      await returnMutation.mutateAsync({
        id: sale.id,
        returns: returned.map((quantity, originalIndex) => ({ originalIndex, quantity })).filter((r) => r.quantity > 0),
        replacements: splitByWarehouse(),
        surplusAllocations: summary.allocations.map((a) => ({ creditId: a.credit.id, amount: a.amount })),
        reason: reason.trim(),
      });
      onClose();
    } catch {
      // The hook already shows the server message.
    }
  };

  const inputClass = 'w-full px-2 py-1.5 border border-gray-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-200';

  return (
    <Modal isOpen={!!sale} onClose={onClose} title={`Devolución / cambio — ${sale.saleNumber || 'Venta'}`} size="xl">
      <div className="space-y-5">
        <p className="text-sm text-gray-600">
          Cliente: <span className="font-medium text-gray-900">{sale.clientName || '—'}</span>. No se devuelve dinero: lo que sobre se aplica a otras cuentas pendientes del cliente.
        </p>

        <section>
          <h3 className="text-sm font-semibold text-gray-800 mb-2">1. ¿Qué devolvió el cliente?</h3>
          <div className="border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 font-medium text-right">Vendido</th>
                  <th className="px-3 py-2 font-medium text-right">P. unit.</th>
                  <th className="px-3 py-2 font-medium w-40">Devuelve</th>
                  <th className="px-3 py-2 font-medium text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sale.items.map((item, idx) => {
                  const back = returned[idx] || 0;
                  const invalid = back < 0 || back > item.quantity;
                  return (
                    <tr key={idx} className={back > 0 ? 'bg-amber-50/60' : ''}>
                      <td className="px-3 py-2 font-medium text-gray-800">{item.productName || productById.get(item.productId)?.name || 'Producto'}</td>
                      <td className="px-3 py-2 text-right text-gray-600">{item.quantity}</td>
                      <td className="px-3 py-2 text-right text-gray-600 whitespace-nowrap">{money(item.unitPrice)}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max={item.quantity}
                            step="0.01"
                            value={back || ''}
                            placeholder="0"
                            onChange={(e) => setReturned((prev) => prev.map((q, i) => (i === idx ? parseFloat(e.target.value) || 0 : q)))}
                            className={`w-20 px-2 py-1 border rounded text-sm focus:outline-none focus:ring-2 ${invalid ? 'border-red-300 focus:ring-red-200' : 'border-gray-200 focus:ring-primary-200'}`}
                          />
                          <button
                            type="button"
                            onClick={() => setReturned((prev) => prev.map((q, i) => (i === idx ? (q >= item.quantity ? 0 : item.quantity) : q)))}
                            className="text-xs font-medium text-primary-600 hover:text-primary-800"
                          >
                            {back >= item.quantity ? 'Quitar' : 'Todo'}
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-gray-800 whitespace-nowrap">{back > 0 ? money(round2(back * item.unitPrice)) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-800">2. ¿Se lleva otro producto a cambio? <span className="font-normal text-gray-500">(opcional)</span></h3>
            <button
              type="button"
              onClick={() => setReplacements((prev) => [...prev, emptyReplacement()])}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-800 whitespace-nowrap"
            >
              <Plus size={14} /> Agregar producto
            </button>
          </div>
          {replacements.length === 0 ? (
            <div className="text-xs text-gray-500 border border-dashed border-gray-200 rounded-lg px-3 py-3">
              Sin cambio. El valor devuelto se descuenta de esta nota.
            </div>
          ) : (
            <div className="space-y-2">
              {replacements.map((row, idx) => {
                const available = stockOf(row);
                const exceeds = !!row.productId && requestedOf(row.productId) > available;
                return (
                  <div key={idx} className="border border-gray-200 rounded-lg p-3 bg-gray-50/60">
                    <div className="mb-2">
                      <label className="block text-xs text-gray-500 mb-1">Producto</label>
                      <SearchableSelect
                        options={productsWithStock.map((p) => ({ value: p.id, label: p.name, sublabel: p.activeIngredient }))}
                        value={row.productId}
                        onChange={(v) => updateReplacement(idx, { productId: v })}
                        placeholder="Buscar producto o ingrediente..."
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 items-end">
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Rango precio</label>
                        <select value={row.priceTier} onChange={(e) => updateReplacement(idx, { priceTier: e.target.value })} className={`${inputClass} bg-white`}>
                          <option value="">Seleccionar...</option>
                          {priceTiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Cantidad{row.productId ? ` (hay ${available})` : ''}</label>
                        <input type="number" min="0.01" step="0.01" value={row.quantity || ''} onChange={(e) => updateReplacement(idx, { quantity: parseFloat(e.target.value) || 0 })} className={`${inputClass} bg-white ${exceeds ? 'border-red-300' : ''}`} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Precio unit.</label>
                        <input type="number" min="0" step="0.01" value={row.unitPrice || ''} onChange={(e) => updateReplacement(idx, { unitPrice: parseFloat(e.target.value) || 0 })} className={`${inputClass} bg-white`} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Subtotal</label>
                        <div className="px-2 py-1.5 border border-gray-200 rounded text-sm font-medium bg-white text-gray-700">{money(round2(row.quantity * row.unitPrice))}</div>
                      </div>
                      <button type="button" onClick={() => setReplacements((prev) => prev.filter((_, i) => i !== idx))} className="p-2 text-red-400 hover:text-red-600" title="Quitar producto">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {exceeds && <p className="mt-1 text-xs text-red-600">Solo hay {available} en stock.</p>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="border border-gray-200 rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">3. Cómo queda</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-amber-50 rounded-lg p-3">
              <div className="text-xs text-amber-700 uppercase tracking-wide">Devuelve</div>
              <div className="text-lg font-semibold text-amber-700">{money(summary.returnedValue)}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-xs text-gray-500 uppercase tracking-wide">Se lleva a cambio</div>
              <div className="text-lg font-semibold text-gray-800">{money(summary.replacementValue)}</div>
            </div>
            <div className="bg-primary-50 rounded-lg p-3">
              <div className="text-xs text-primary-700 uppercase tracking-wide">Total de la nota</div>
              <div className="text-lg font-bold text-primary-700 flex items-center gap-1 flex-wrap">
                <span className="text-sm font-medium text-gray-400 line-through">{money(sale.total)}</span>
                <ArrowRight size={14} className="text-gray-400" />
                {money(summary.newTotal)}
              </div>
            </div>
            <div className={`rounded-lg p-3 ${summary.newPending > 0 ? 'bg-orange-50' : 'bg-emerald-50'}`}>
              <div className={`text-xs uppercase tracking-wide ${summary.newPending > 0 ? 'text-orange-700' : 'text-emerald-700'}`}>Debe de esta nota</div>
              <div className={`text-lg font-bold ${summary.newPending > 0 ? 'text-orange-700' : 'text-emerald-700'}`}>{money(summary.newPending)}</div>
              <div className="text-xs text-gray-500">Pagado: {money(Math.min(summary.paid, Math.max(summary.newCreditTotal, 0)))}</div>
            </div>
          </div>

          {summary.surplus > 0 && (
            <div className={`rounded-lg border p-3 text-sm ${summary.uncovered > 0 ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
              <div className={`font-semibold ${summary.uncovered > 0 ? 'text-red-700' : 'text-emerald-800'}`}>
                Saldo a favor del cliente: {money(summary.surplus)}
              </div>
              {summary.allocations.length > 0 && (
                <ul className="mt-2 space-y-1 text-gray-700">
                  {summary.allocations.map((a) => (
                    <li key={a.credit.id} className="flex items-center justify-between gap-3">
                      <span>
                        Se abona a <span className="font-medium">{creditAccountLabel(a.credit)}</span>
                        <span className="text-gray-500"> (debe {money(a.credit.pendingAmount)}{a.credit.createdAt ? `, del ${new Date(a.credit.createdAt).toLocaleDateString('es-PE')}` : ''})</span>
                      </span>
                      <span className="font-semibold whitespace-nowrap">{money(a.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {summary.uncovered > 0 && (
                <p className="mt-2 flex items-start gap-2 text-red-700">
                  <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                  <span>
                    {summary.allocations.length > 0
                      ? `Sobran ${money(summary.uncovered)} que no tienen dónde aplicarse.`
                      : 'El cliente no tiene otras cuentas pendientes donde aplicar este saldo.'}{' '}
                    Agrega un producto de cambio para cubrirlo.
                  </span>
                </p>
              )}
            </div>
          )}

          {summary.newCreditTotal < 0 && (
            <p className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              La devolución supera lo financiado en esta venta porque tuvo un adelanto. Anula la venta y regístrala de nuevo.
            </p>
          )}
          {returnsEverything && (
            <p className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              Si el cliente devolvió todo y no se lleva nada, anula la venta.
            </p>
          )}
          {creditMissing && (
            <p className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              No se encontró la cuenta de crédito de esta venta.
            </p>
          )}
        </section>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Motivo de la devolución</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: el cliente devolvió Itazole porque no lo usó"
            className={inputClass}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors ${canSave ? 'bg-primary-600 hover:bg-primary-700' : 'bg-gray-400 cursor-not-allowed'}`}
          >
            <Undo2 size={15} />
            {returnMutation.isPending ? 'Guardando…' : 'Registrar devolución'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
