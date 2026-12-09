import type { BankAccount } from '../../config/companyInfo';

export interface PaginatedResponse<T> { data: T[]; total: number; }
export interface ApiResponse<T> { data: T; message: string; }

export interface Category { id: string; name: string; description?: string; isActive: boolean; }
export interface Laboratory { id: string; name: string; description?: string; ruc?: string; address?: string; phone?: string; email?: string; isActive: boolean; createdAt?: string; updatedAt?: string; }
export interface Product { id: string; name: string; description?: string; categoryId: string; laboratoryId?: string; unit: string; activeIngredient?: string; taxType?: string; imageUrl?: string; prices: ProductPrice[]; commissions?: ProductCommission[]; tracksLot?: boolean; lastCostPrice?: number; lastCostCurrency?: string; lastSalePrice?: number; lastSaleCurrency?: string; lastPurchaseIssueDate?: string; isActive: boolean; createdAt: string; }
export interface ProductPrice { priceTierId: string; companyId?: string; price: number; }
export interface ProductCommission { workerId: string; type: 'PERCENT' | 'AMOUNT'; value: number; }
export interface Company { id: string; name: string; ruc?: string; address?: string; phone?: string; isActive: boolean; }
export interface PriceTier { id: string; name: string; description?: string; priority: number; isActive: boolean; }
export interface Stock { id: string; productId: string; companyId: string; quantity: number; lastUpdated: string; productName?: string; productIsActive?: boolean; productMissing?: boolean; }
export interface Client { id: string; name: string; documentNumber?: string; phone?: string; email?: string; address?: string; department?: string; province?: string; district?: string; city?: string; hamlet?: string; creditLimit?: number; creditLimitCurrency?: 'PEN' | 'USD'; isActive: boolean; }

export interface PaymentMethod { id: string; name: string; isActive: boolean; }
export interface SalePayment { paymentMethodId: string; paymentMethodName: string; amount: number; amountUsd?: number; }
export interface Sale { id: string; companyId?: string; clientId?: string; clientName?: string; items: SaleItem[]; total: number; voucherType: string; isCredit: boolean; creditName?: string; creditDueDate?: string; payments: SalePayment[]; sellerId?: string; sellerName?: string; createdBy?: string; isCancelled?: boolean; cancelledBy?: string; cancelledAt?: string; cancelReason?: string; date: string; series?: string; number?: number; saleNumber?: string; createdAt: string; creditId?: string; creditStatus?: 'PENDING' | 'PARTIAL' | 'PAID'; creditPaidAmount?: number; creditPendingAmount?: number; creditTotalAmount?: number; isCourtesy?: boolean; currency?: string; exchangeRate?: number; totalUsd?: number; }
export interface SaleItem { productId: string; productName?: string; companyId: string; quantity: number; priceTier: string; unitPrice: number; subtotal: number; unitPriceUsd?: number; subtotalUsd?: number; }
export interface Supplier { id: string; ruc: string; businessName: string; address?: string; phone?: string; isActive: boolean; }
export interface FiscalEntity { id: string; legalName: string; ruc: string; address?: string; bankAccounts?: BankAccount[]; isDefault: boolean; isActive: boolean; createdAt?: string; updatedAt?: string; }
export type PurchaseDocumentType = 'FACTURA' | 'BOLETA' | 'GUIA' | 'NOTA_CREDITO' | 'OTRO';
export interface Purchase { id: string; companyId: string; supplier: string; supplierId?: string; supplierRuc?: string; items: PurchaseItem[]; totalCost: number; totalCostUsd?: number; exchangeRate?: number; paymentType: 'CONTADO' | 'CREDITO' | 'BONIFICACION'; paymentMethodId?: string; paymentMethodName?: string; addToStock?: boolean; paymentScheduleType?: 'SINGLE_DATE' | 'INSTALLMENTS'; dueDate?: string; installments?: { amount: number; dueDate: string; status?: string }[]; date: string; createdAt: string; documentType?: PurchaseDocumentType; documentSeries?: string; documentNumber?: string; issueDate?: string; grSeries?: string; grNumber?: string; grDate?: string; detraccion?: boolean; detraccionAmountPen?: number; detraccionDueDate?: string; fiscalEntityId?: string; }
export interface PurchaseItem { productId: string; companyId?: string; quantity: number; unitCost?: number; unitPriceSinIgv?: number; unitPriceConIgv?: number; flete?: number; otrosCostos?: number; precioVenta?: number; precioMinorista?: number; precioEspecial?: number; markupPercent?: number; taxType?: string; lotNumber?: string; expirationDate?: string; }
export interface PurchaseOrderItem extends Omit<PurchaseItem, 'productId'> { productId?: string; productName?: string; description?: string; unit?: string; }
export type PurchaseOrderStatus = 'PENDING' | 'APPROVED' | 'CANCELLED' | 'CONVERTED';
export interface PurchaseOrder {
  id: string; orderNumber: string; companyId?: string; priceIncludesIgv?: boolean;
  supplier: string; supplierId?: string; supplierRuc?: string; supplierContact?: string; supplierPhone?: string;
  fiscalEntityId?: string; items: PurchaseOrderItem[];
  totalCost: number; totalCostUsd?: number; exchangeRate?: number; currency?: 'PEN' | 'USD';
  paymentType?: 'CONTADO' | 'CREDITO' | 'BONIFICACION'; paymentForm?: 'CONTADO' | 'LETRA' | 'FACTURA'; paymentMethodId?: string;
  paymentScheduleType?: 'SINGLE_DATE' | 'INSTALLMENTS'; creditDays?: number; dueDate?: string;
  installments?: { amount: number; dueDate: string }[];
  documentType?: PurchaseDocumentType; documentSeries?: string; documentNumber?: string;
  issueDate?: string; quotationValidUntil?: string;
  deliveryPlace?: string; deliveryAddress?: string; transport?: string; transportAddress?: string;
  requestedBy?: string; approvedBy?: string; notes?: string;
  status: PurchaseOrderStatus; convertedPurchaseId?: string; convertedAt?: string; createdAt: string; updatedAt?: string;
}
export interface ProductLot { id: string; productId: string; productName?: string; productUnit?: string; companyId: string; companyName?: string; lotNumber: string; expirationDate?: string; initialQuantity: number; currentQuantity: number; purchaseId?: string; receivedAt: string; isActive: boolean; }

export type QuoteStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';
export interface QuoteItem { productId: string; productName?: string; name?: string; unit?: string; taxType?: string; product?: { name?: string; unit?: string; taxType?: string }; companyId: string; quantity: number; priceTier: string; unitPrice: number; subtotal: number; }
export interface QuotePayment { paymentMethodName: string; amount: number; }
export interface QuoteInstallment { amount: number; dueDate: string; }
export interface QuoteIssuer { legalName: string; ruc: string; address?: string; }
export interface Quote { id: string; quoteNumber: string; series: string; number: number; companyId?: string; fiscalEntityId?: string; issuer?: QuoteIssuer; clientId?: string; clientName?: string; clientDocumentType?: 'DNI' | 'RUC' | 'CE' | 'OTRO'; clientDocumentNumber?: string; clientContact?: string; clientEmail?: string; clientPhone?: string; clientAddress?: string; items: QuoteItem[]; total: number; notes?: string; internalNotes?: string; deliveryTime?: string; deliveryPlace?: string; status: QuoteStatus; issueDate: string; validUntil: string; convertedSaleId?: string; createdBy?: string; sellerId?: string; sellerName?: string; participantIds?: string[]; participantNames?: string[]; currency?: 'PEN' | 'USD'; exchangeRate?: number; paymentMethod?: string; creditDays?: number; paymentScheduleType?: 'SINGLE_DATE' | 'INSTALLMENTS'; installments?: QuoteInstallment[]; payments?: QuotePayment[]; createdAt: string; }

export type WorkerExpenseCategory = 'ALOJAMIENTO' | 'TRANSPORTE' | 'COMBUSTIBLE' | 'ALIMENTACION' | 'OTROS';
export type WorkerExpenseReportStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
export interface WorkerExpenseBudget { id?: string; workerId: string; alojamiento: number; transporte: number; combustible: number; alimentacion: number; otros: number; updatedAt?: string; }
export interface WorkerExpenseEntry { date: string; description?: string; invoiceNumber?: string; category: WorkerExpenseCategory; amount: number; }
export interface WorkerExpenseReport { version: number; advanceConfirmedBy?: string; advanceConfirmedAt?: string; history?: { action: string; actorId: string; at: string; note?: string; previousAmount?: number; amount?: number }[]; id: string; workerId: string; workerName?: string; month: number; year: number; depositedAmount?: number; status: WorkerExpenseReportStatus; entries: WorkerExpenseEntry[]; reviewedBy?: string; reviewNotes?: string; submittedAt?: string; reviewedAt?: string; createdAt?: string; updatedAt?: string; }

export interface AccountPayableInstallment { id?: string; amount: number; dueDate: string; status: 'PENDING' | 'PAID'; paidDate?: string; numeroUnico?: string; }
export interface AccountPayablePayment {
  id?: string;
  amount: number;
  currency?: 'PEN' | 'USD';
  paymentCurrency?: 'PEN' | 'USD';
  receivedAmount?: number;
  exchangeRate?: number;
  paymentDate: string;
  codigoTransferencia?: string;
  notes?: string;
  isInitialPayment?: boolean;
  registeredBy?: string;
  registeredByName?: string;
}
export interface AccountPayable { id: string; purchaseId: string; purchaseRef?: string; agreementId?: string; supplier: string; totalAmount: number; paidAmount: number; pendingAmount: number; status: 'PENDING' | 'PARTIAL' | 'PAID' | 'CONSOLIDATED'; paymentScheduleType: 'SINGLE_DATE' | 'INSTALLMENTS'; dueDate?: string; installments: AccountPayableInstallment[]; payments: AccountPayablePayment[]; numeroUnico?: string; currency?: 'PEN' | 'USD'; totalAmountPen?: number; createdBy?: string; createdAt: string; }
export interface APAlerts { overdue: AccountPayable[]; upcoming: AccountPayable[]; summary: { totalPending: number; totalOverdue: number; count: number }; }

export interface AgreementInvoice { apId: string; purchaseRef?: string; amount: number; }
export interface AgreementInstallment { id?: string; amount: number; dueDate: string; status: 'PENDING' | 'PAID'; paidDate?: string; }
export interface AgreementPayment { id?: string; amount: number; paymentDate: string; codigoTransferencia: string; notes?: string; registeredBy?: string; registeredByName?: string; }
export interface PaymentAgreement { id: string; supplier: string; invoices: AgreementInvoice[]; totalAmount: number; paidAmount: number; pendingAmount: number; status: 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED'; paymentScheduleType: 'SINGLE_DATE' | 'INSTALLMENTS'; currency?: 'PEN' | 'USD'; dueDate?: string; installments: AgreementInstallment[]; payments: AgreementPayment[]; notes?: string; cancellationReason?: string; cancelledAt?: string; createdAt: string; }
export type UserRole = 'ADMIN' | 'VENDEDOR' | 'VENDEDOR_CAMPO';
export interface User { id: string; username: string; email?: string; fullName: string; role: UserRole; branchId?: string; isActive?: boolean; createdAt?: string; updatedAt?: string; }
export interface Branch { id: string; name: string; address?: string; phone?: string; isDefault: boolean; isActive: boolean; createdAt?: string; }

export interface StockAdjustment { id: string; productId: string; companyId: string; type: 'INCREASE' | 'DECREASE'; quantity: number; reason: string; previousQuantity: number; newQuantity: number; adjustedBy?: string; date: string; createdAt: string; }

export interface CashRegisterEntry { id: string; type: 'INCOME' | 'EXPENSE'; category: 'SALE' | 'CREDIT_PAYMENT' | 'PURCHASE' | 'ADJUSTMENT' | 'SERVICES' | 'SALARY' | 'SUPPLIES' | 'RENT' | 'TRANSPORT' | 'OTHER'; description: string; amount: number; referenceId?: string; referenceType?: string; clientId?: string; clientName?: string; paymentMethodName?: string; voucherType: string; voucherSeries?: string; voucherNumber?: string; isDeleted: boolean; deletedBy?: string; deletedAt?: string; deleteReason?: string; editHistory: { previousAmount: number; newAmount: number; reason: string; editedBy: string; editedAt: string }[]; createdBy?: string; receivedBy?: string; createdAt?: string; paymentGroupId?: string; paymentGroupTotal?: number; currency?: string; amountUsd?: number; }
export interface CashRegister { id: string; date: string; openingBalance: number; openingBalanceUsd?: number; status: 'OPEN' | 'CLOSED'; entries: CashRegisterEntry[]; closingBalance?: number; closingBalanceUsd?: number; closedBy?: string; closedAt?: string; notes?: string; createdBy?: string; }
export interface CashRegisterMethodTotal { method: string; amountPen: number; amountUsd: number; }
export interface CashRegisterPeriodSummary {
  registerCount: number;
  openCount: number;
  salesPen: number;
  salesUsd: number;
  creditPaymentsPen: number;
  creditPaymentsUsd: number;
  otherIncomePen: number;
  otherIncomeUsd: number;
  totalIncomePen: number;
  totalIncomeUsd: number;
  expensePen: number;
  expenseUsd: number;
  methodTotals: CashRegisterMethodTotal[];
  availableMethods: string[];
  availableResponsibleIds: string[];
  hasUsdEntries: boolean;
}

export interface CreditPayment { id: string; amount: number; currency?: 'PEN' | 'USD'; paymentCurrency?: 'PEN' | 'USD'; receivedAmount?: number; exchangeRate?: number; paymentDate: string; paymentMethodId?: string; paymentMethodName?: string; cashRegisterEntryId?: string; notes?: string; receivedBy?: string; receivedByName?: string; paymentGroupId?: string; returnTransferId?: string; }
export interface CreditSaleDetail { saleId: string; saleNumber?: string; date: string; total: number; currency?: 'PEN' | 'USD'; exchangeRate?: number; totalUsd?: number; items: { productId: string; productName: string; companyId: string; companyName: string; priceTier?: string; quantity: number; unitPrice: number; subtotal: number; unitPriceUsd?: number; subtotalUsd?: number; }[]; }
export interface CreditAccount { id: string; clientId: string; name?: string; saleIds: string[]; saleDetails?: CreditSaleDetail[]; totalAmount: number; paidAmount: number; pendingAmount: number; currency?: 'PEN' | 'USD'; exchangeRate?: number; totalAmountPen?: number; status: 'PENDING' | 'PARTIAL' | 'PAID'; payments: CreditPayment[]; dueDate?: string; createdBy?: string; createdAt: string; }

export interface LoanItem { productId: string; companyId: string; quantity: number; returnedQuantity: number; }
export interface LoanReturnItem { productId: string; companyId: string; quantity: number; }
export interface LoanReturn { id?: string; items: LoanReturnItem[]; notes?: string; returnedBy?: string; date: string; }
export interface Loan { id: string; loanType?: 'OUTGOING' | 'INCOMING'; borrowerName: string; items: LoanItem[]; status: 'ACTIVE' | 'PARTIAL' | 'RETURNED'; returns: LoanReturn[]; notes?: string; date: string; createdBy?: string; createdAt: string; }
