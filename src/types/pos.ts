export type UserRole = 'admin' | 'cashier';
export type ThemeMode = 'auto' | 'dark' | 'light';
export type PrintMode = 'text' | 'image';
export type DiscountType = 'amt' | 'pct';
export type PeriodKey = 'today' | '7d' | '30d' | 'month' | 'all';
export type TabKey = 'sell' | 'products' | 'customers' | 'orders' | 'reports' | 'settings';

export interface Settings {
  shop: string;
  address: string;
  phone: string;
  footer: string;
  currency: string;
  vatRate: number;
  vatOn: boolean;
  paper: 58 | 80;
  printMode: PrintMode;
  theme: ThemeMode;
  nextOrder: number;
  lowStock: number;
  tables: string[];
  printerName: string;
  lastBackup: number;
}

export interface User {
  id: string;
  name: string;
  username: string;
  pass: string;
  role: UserRole;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost: number;
  price: number;
  stock: number;
  alert: number;
  sample?: boolean;
  ts: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  messenger: string;
  address: string;
  due: number;
  ts: number;
}

export interface SaleItem {
  pid: string;
  name: string;
  qty: number;
  price: number;
  cost: number;
  dtype: DiscountType;
  dval: number;
  disc: number;
}

export interface Sale {
  id: string;
  no: number | string;
  ts: number;
  customerId: string;
  customerName: string;
  table: string;
  user: string;
  items: SaleItem[];
  subtotal: number;
  itemDisc: number;
  disc: number;
  vat: number;
  vatRate: number;
  extra: number;
  taxName?: string;
  total: number;
  paid: number;
  change: number;
  due: number;
  method: string;
  cost: number;
  profit: number;
  void: boolean;
}

export interface Expense {
  id: string;
  ts: number;
  title: string;
  amount: number;
}

export interface Payment {
  id: string;
  ts: number;
  customerId: string;
  amount: number;
  user: string;
}

export interface DB {
  v: number;
  settings: Settings;
  users: User[];
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  expenses: Expense[];
  payments: Payment[];
}

export interface CartItem {
  pid: string;
  qty: number;
  dtype: DiscountType;
  dval: number;
}

export interface CartTax {
  name: string;
  type: DiscountType;
  value: number;
}

export interface Cart {
  items: CartItem[];
  customerId: string;
  table: string;
  disc: {
    type: DiscountType;
    value: number;
  };
  vatOn: boolean | null;
  tax: CartTax | null;
}

export interface CartLineCalc {
  it: CartItem;
  p: Product;
  gross: number;
  d: number;
  net: number;
}

export interface CartCalc {
  lines: CartLineCalc[];
  subtotal: number;
  itemDisc: number;
  disc: number;
  base: number;
  vatOn: boolean;
  vat: number;
  extra: number;
  total: number;
  cost: number;
  profit: number;
}

export type ModalState =
  | {type: 'disc-item'; pid: string}
  | {type: 'disc-cart'}
  | {type: 'tax'}
  | {type: 'checkout'}
  | {type: 'receipt'; id: string; fresh?: boolean}
  | {type: 'product'; id?: string}
  | {type: 'stock'; id: string}
  | {type: 'customer'; id?: string; select?: boolean}
  | {type: 'custview'; id: string}
  | {type: 'expense'}
  | {type: 'user'; id?: string}
  | {type: 'restore'; data: DB}
  | {type: 'apk-export'}
  | null;
