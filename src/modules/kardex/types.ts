export interface StockMovement {
  id: string;
  productId: string;
  companyId: string;
  movementType: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  unitPrice?: number;
  referenceId?: string;
  referenceType?: string;
  description: string;
  displayDescription?: string;
  saleCancellation?: {
    saleNumber?: string;
    clientName?: string;
    sellerName?: string;
    reason?: string;
  };
  date: string;
}
