import { DEFAULT_BRANCH_ID, getActiveBranchId } from '../shared/utils/branchStorage';
import { getTodayDateString } from '../shared/utils/date.util';
export interface BankAccount {
  bank: string;
  currency: 'PEN' | 'USD';
  accountNumber: string;
  cci?: string;
  holder: string;
}

export interface WalletInfo {
  number: string;
  holder: string;
}

export interface DetraccionAccountInfo {
  bank: string;
  accountNumber: string;
}

export interface CompanyInfo {
  legalName: string;
  ruc?: string;
  address?: string;
  phone?: string;
  email?: string;
  salesEmail?: string;
  website?: string;
  logoUrl: string;
  bankAccounts: BankAccount[];
  detraccionAccount?: DetraccionAccountInfo;
  yape?: WalletInfo;
  plin?: WalletInfo;
}

const DEFAULT_COMPANY_INFO: CompanyInfo = {
  legalName: 'Inquival',
  ruc: '',
  address: '',
  phone: '',
  email: '',
  salesEmail: 'clientesquiven@outlook.es',
  website: '',
  logoUrl: '/pwa-192x192.png',
  bankAccounts: [],
  detraccionAccount: {
    bank: 'Banco de la Nación',
    accountNumber: '00771130054',
  },
  yape: undefined,
  plin: undefined,
};

export const COMPANY_INFO: CompanyInfo = { ...DEFAULT_COMPANY_INFO,
  ...(getActiveBranchId() === DEFAULT_BRANCH_ID ? {} : { legalName: '', salesEmail: '', detraccionAccount: undefined }),
};

/** Christmas logo season for the app menu: December 1 through January 6, Peru time. */
export function isChristmasSeason(): boolean {
  const monthDay = getTodayDateString().slice(5);
  return monthDay >= '12-01' || monthDay <= '01-06';
}

// The app icons carry wide empty margins, so vouchers use the trimmed logo instead.
const BUNDLED_LOGO_URLS = ['/pwa-192x192.png', '/pwa-512x512.png'];

export function getVoucherLogoUrl(): string {
  return BUNDLED_LOGO_URLS.includes(COMPANY_INFO.logoUrl) ? '/branding/logo-inquiven-completo.png' : COMPANY_INFO.logoUrl;
}

export function setCompanyInfo(next: Partial<CompanyInfo>): void {
  Object.assign(COMPANY_INFO, {
    ...DEFAULT_COMPANY_INFO,
    ...next,
    logoUrl: next.logoUrl || DEFAULT_COMPANY_INFO.logoUrl,
    bankAccounts: next.bankAccounts ?? [],
    salesEmail: next.salesEmail || (getActiveBranchId() === DEFAULT_BRANCH_ID ? DEFAULT_COMPANY_INFO.salesEmail : ''),
    detraccionAccount: next.detraccionAccount?.accountNumber
      ? next.detraccionAccount
      : getActiveBranchId() === DEFAULT_BRANCH_ID ? DEFAULT_COMPANY_INFO.detraccionAccount : undefined,
  });
}
