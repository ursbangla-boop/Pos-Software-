import type {Cart, CartCalc, CartLineCalc, DB, Product} from '../types/pos';

export const DB_KEY = 'dokan.pos.v1';
export const SESSION_KEY = 'dokan.pos.session';
export const CART_KEY = 'dokan.pos.cart';

export let storageOK = true;

export function lsGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    storageOK = false;
    return null;
  }
}

export function lsSet(k: string, v: string): void {
  try {
    localStorage.setItem(k, v);
  } catch {
    storageOK = false;
  }
}

export function lsDel(k: string): void {
  try {
    localStorage.removeItem(k);
  } catch {
    // ignore
  }
}

export const uid = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const num = (v: string | number | null | undefined): number => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const fmt = (n: number): string =>
  (+n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});

const p2 = (n: number): string => String(n).padStart(2, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(ts: number): string {
  const d = new Date(ts);
  return `${p2(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}  ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

const SAMPLE_DEFS: Array<[string, string, number, number, number]> = [
  ['Cocacola 200ml', 'Drinks', 20, 25, 48],
  ['Mineral Water 500ml', 'Drinks', 12, 20, 60],
  ['Lays Classic 50g', 'Snacks', 18, 25, 30],
  ['Biscuit Pack', 'Snacks', 8, 12, 80],
  ['Milk 500ml', 'Dairy', 45, 55, 20],
];

export function createSampleProducts(): Product[] {
  const now = Date.now();
  return SAMPLE_DEFS.map((a, i) => ({
    id: `smp${i}`,
    name: a[0],
    sku: `SMP${100 + i}`,
    category: a[1],
    unit: 'pcs',
    cost: a[2],
    price: a[3],
    stock: a[4],
    alert: 5,
    sample: true,
    ts: now,
  }));
}

export function defaultDB(withSamples = true): DB {
  return {
    v: 1,
    settings: {
      shop: 'My Shop',
      address: '',
      phone: '',
      footer: 'Thank you! Please come again.',
      currency: '৳',
      vatRate: 0,
      vatOn: true,
      paper: 58,
      printMode: 'text',
      theme: 'auto',
      nextOrder: 1001,
      lowStock: 5,
      tables: [],
      printerName: '',
      lastBackup: 0,
    },
    users: [{id: 'u_admin', name: 'Admin', username: 'admin', pass: '', role: 'admin', active: true}],
    products: withSamples ? createSampleProducts() : [],
    customers: [],
    sales: [],
    expenses: [],
    payments: [],
  };
}

export function normalizeDB(raw: unknown): DB {
  const def = defaultDB();
  if (!raw || typeof raw !== 'object') return def;
  const d = raw as Partial<DB>;
  if (!d.settings) return def;
  return {
    v: typeof d.v === 'number' ? d.v : 1,
    settings: {...def.settings, ...d.settings, paper: d.settings.paper === 80 ? 80 : 58},
    users: Array.isArray(d.users) && d.users.length ? d.users : def.users,
    products: Array.isArray(d.products) ? d.products : def.products,
    customers: Array.isArray(d.customers) ? d.customers : [],
    sales: Array.isArray(d.sales) ? d.sales : [],
    expenses: Array.isArray(d.expenses) ? d.expenses : [],
    payments: Array.isArray(d.payments) ? d.payments : [],
  };
}

export function loadDB(): DB {
  const raw = lsGet(DB_KEY);
  if (!raw) return defaultDB();
  try {
    return normalizeDB(JSON.parse(raw));
  } catch {
    return defaultDB();
  }
}

export function saveDB(db: DB): void {
  lsSet(DB_KEY, JSON.stringify(db));
}

export function emptyCart(): Cart {
  return {items: [], customerId: '', table: '', disc: {type: 'amt', value: 0}, vatOn: null, tax: null};
}

export function loadCart(): Cart {
  const raw = lsGet(CART_KEY);
  if (!raw) return emptyCart();
  try {
    return {...emptyCart(), ...JSON.parse(raw)};
  } catch {
    return emptyCart();
  }
}

export function saveCart(c: Cart): void {
  lsSet(CART_KEY, JSON.stringify(c));
}

function hash0(s: string): string {
  let h = 5381;
  const t = 'dokan:' + s;
  for (let i = 0; i < t.length; i++) {
    h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  }
  return 'h0:' + (h >>> 0).toString(16);
}

async function hash1(s: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dokan:' + s));
  return (
    'h1:' +
    Array.from(new Uint8Array(b))
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export async function hashPw(s: string): Promise<string> {
  try {
    return await hash1(s);
  } catch {
    return hash0(s);
  }
}

export async function verifyPw(stored: string, s: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith('h0:')) return stored === hash0(s);
  try {
    return stored === (await hash1(s));
  } catch {
    return false;
  }
}

export function calcCart(cart: Cart, db: DB): CartCalc {
  let subtotal = 0;
  let itemDisc = 0;
  let cost = 0;
  const lines: CartLineCalc[] = [];

  for (const it of cart.items) {
    const p = db.products.find((x) => x.id === it.pid);
    if (!p) continue;
    const gross = r2(p.price * it.qty);
    const d = r2(it.dtype === 'pct' ? (gross * Math.min(it.dval, 100)) / 100 : Math.min(it.dval, gross));
    lines.push({it, p, gross, d, net: r2(gross - d)});
    subtotal += gross;
    itemDisc += d;
    cost += p.cost * it.qty;
  }

  subtotal = r2(subtotal);
  itemDisc = r2(itemDisc);
  const after = r2(subtotal - itemDisc);
  const disc = r2(
    cart.disc.type === 'pct' ? (after * Math.min(cart.disc.value, 100)) / 100 : Math.min(cart.disc.value, after),
  );
  const base = r2(after - disc);
  const vatOn = cart.vatOn === null ? db.settings.vatOn : cart.vatOn;
  const vat = vatOn ? r2((base * db.settings.vatRate) / 100) : 0;
  let extra = 0;
  if (cart.tax) {
    extra = cart.tax.type === 'pct' ? r2((base * cart.tax.value) / 100) : r2(cart.tax.value);
  }
  const total = r2(base + vat + extra);
  return {
    lines,
    subtotal,
    itemDisc,
    disc,
    base,
    vatOn,
    vat,
    extra,
    total,
    cost: r2(cost),
    profit: r2(base - cost),
  };
}

export function parseBackup(text: string): DB | null {
  try {
    const o = JSON.parse(text);
    const d = o && o.data ? o.data : o;
    if (!d || !Array.isArray(d.products) || !d.settings) return null;
    return normalizeDB(d);
  } catch {
    return null;
  }
}

export function backupFileName(): string {
  const d = new Date();
  return `dokan-backup-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
}
