interface SaleCurrency { currency?: string; exchangeRate?: number; }
const round = (amount: number) => Math.round(amount * 100) / 100;

function fromPen(sale: SaleCurrency, amount: number): number {
  return sale.currency === 'USD' && sale.exchangeRate && sale.exchangeRate > 0 ? round(amount / sale.exchangeRate) : amount;
}

export function saleDisplayTotal(sale: SaleCurrency & { total: number; totalUsd?: number }): number {
  return sale.currency === 'USD' ? sale.totalUsd ?? fromPen(sale, sale.total) : sale.total;
}

export function saleItemPrice(sale: SaleCurrency, item: { unitPrice: number; unitPriceUsd?: number }): number {
  return sale.currency === 'USD' ? item.unitPriceUsd ?? fromPen(sale, item.unitPrice) : item.unitPrice;
}

export function saleItemSubtotal(sale: SaleCurrency, item: { quantity: number; unitPrice: number; subtotal: number; unitPriceUsd?: number; subtotalUsd?: number }): number {
  return sale.currency === 'USD' ? item.subtotalUsd ?? round(item.quantity * saleItemPrice(sale, item)) : item.subtotal;
}

export function salePaymentAmount(sale: SaleCurrency, payment: { amount: number; amountUsd?: number }): number {
  return sale.currency === 'USD' ? payment.amountUsd ?? fromPen(sale, payment.amount) : payment.amount;
}

export function saleDisplayTaxAmounts(
  sale: SaleCurrency & { total: number; totalUsd?: number; items: { productId: string; quantity: number; unitPrice: number; subtotal: number; unitPriceUsd?: number; subtotalUsd?: number }[] },
  taxTypeFor: (productId: string) => string | undefined,
) {
  const baseImponible = round(sale.items.reduce((sum, item) => {
    const subtotal = saleItemSubtotal(sale, item);
    return sum + ((taxTypeFor(item.productId) || 'GRAVADO') === 'GRAVADO' ? subtotal / 1.18 : subtotal);
  }, 0));
  return { baseImponible, igv: round(saleDisplayTotal(sale) - baseImponible) };
}
