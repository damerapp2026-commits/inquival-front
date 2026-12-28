import { api } from '../../../shared/services/api';
import type { PaginatedResponse } from '../../../shared/types';
import type { StockMovement } from '../types';

export const kardexService = {
  getMovements: (params?: any): Promise<PaginatedResponse<StockMovement>> =>
    api.get('/stock-movements', { params }).then(r => r.data.data),
};
