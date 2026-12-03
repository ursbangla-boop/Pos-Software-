import type {DB, Sale, Settings} from '../types/pos';
import {fmt, fmtDate} from './storage';

export interface ReceiptLine {
  l?: string;
  r?: string;
  a?: 'c';
  b?: boolean;
  big?: boolean;
  hr?: boolean;
  dbl?: boolean;
}

export const paperCols = (settings: Settings): number => (settings.paper === 80 ? 48 : 32);

export function receiptLines(s: Sale, settings: Settings, currencyLabel: string): ReceiptLine[] {
  const L: ReceiptLine[] = [];
  L.push({a: 'c', b: true, big: true, l: settings.shop});
  if (settings.address) L.push({a: 'c', l: settings.address});
  if (settings.phone) L.push({a: 'c', l: `Tel: ${settings.phone}`});
  L.push({hr: true});
  L.push({l: `Invoice #${s.no}`});
  L.push({l: `Date: ${fmtDate(s.ts)}`});
  if (s.customerName) L.push({l: `Customer: ${s.customerName}`});
  if (s.table) L.push({l: `Table: ${s.table}`});
  L.push({l: `Cashier: ${s.user}`});
  L.push({hr: true});
  for (const it of s.items) {
    L.push({l: it.name});
    L.push({l: `  ${it.qty} x ${fmt(it.price)}`, r: fmt(it.qty * it.price)});
    if (it.disc > 0) L.push({l: '  Discount', r: `-${fmt(it.disc)}`});
  }
  L.push({hr: true});
  L.push({l: 'Subtotal', r: fmt(s.subtotal)});
  if (s.itemDisc > 0) L.push({l: 'Item discount', r: `-${fmt(s.itemDisc)}`});
  if (s.disc > 0) L.push({l: 'Discount', r: `-${fmt(s.disc)}`});
  if (s.vat > 0) L.push({l: `VAT (${s.vatRate}%)`, r: fmt(s.vat)});
  if (s.extra > 0) L.push({l: s.taxName || 'Tax', r: fmt(s.extra)});
  L.push({hr: true, dbl: true});
  L.push({l: `TOTAL ${currencyLabel}`, r: fmt(s.total), b: true, big: true});
  L.push({l: `Paid (${s.method})`, r: fmt(s.paid)});
  if (s.change > 0) L.push({l: 'Change', r: fmt(s.change)});
  if (s.due > 0) L.push({l: 'DUE', r: fmt(s.due), b: true});
  L.push({hr: true});
  if (settings.footer) L.push({a: 'c', l: settings.footer});
  return L;
}

function wrapTxt(t: string, w: number): string[] {
  const str = String(t);
  const ind = (str.match(/^ */) || [''])[0];
  const words = str.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const out: string[] = [];
  let c = ind;
  for (let wd of words) {
    while (wd.length > w - ind.length) {
      if (c.trim()) {
        out.push(c);
        c = ind;
      }
      out.push(ind + wd.slice(0, w - ind.length));
      wd = wd.slice(w - ind.length);
    }
    if (!wd) continue;
    const next = c.trim() ? `${c} ${wd}` : `${c}${wd}`;
    if (next.length > w) {
      out.push(c);
      c = ind + wd;
    } else {
      c = next;
    }
  }
  if (c.trim() || !out.length) out.push(c);
  return out;
}

export function layoutText(line: ReceiptLine, cols: number): string[] {
  const c = line.big ? Math.floor(cols / 2) : cols;
  if (line.hr) return [(line.dbl ? '=' : '-').repeat(cols)];
  if (line.r !== undefined) {
    const l = String(line.l || '');
    const r = String(line.r);
    if (l.length + r.length + 1 <= c) return [l + ' '.repeat(c - l.length - r.length) + r];
    const parts = wrapTxt(l, Math.max(8, c - r.length - 1));
    const last = parts.pop() || '';
    parts.push(last + ' '.repeat(Math.max(1, c - last.length - r.length)) + r);
    return parts;
  }
  const ls = wrapTxt(line.l || '', c);
  if (line.a === 'c') {
    return ls.map((t) => ' '.repeat(Math.max(0, Math.floor((c - t.length) / 2))) + t);
  }
  return ls;
}

export function receiptPreviewRows(s: Sale, settings: Settings): Array<{text: string; bold: boolean; big: boolean}> {
  const cu = settings.printMode === 'image' ? settings.currency || '৳' : settings.currency === '৳' ? 'Tk' : settings.currency || 'Tk';
  const cols = paperCols(settings);
  const rows: Array<{text: string; bold: boolean; big: boolean}> = [];
  for (const line of receiptLines(s, settings, cu)) {
    for (const t of layoutText(line, cols)) {
      rows.push({text: t, bold: !!line.b, big: !!line.big});
    }
  }
  return rows;
}

export function shareText(s: Sale, settings: Settings): string {
  const body = receiptLines(s, settings, settings.currency || '৳')
    .map((l) => layoutText(l, 32).join('\n'))
    .join('\n');
  return '```\n' + body + '\n```';
}

function toAscii(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (code >= 32 && code < 127) out.push(code);
    else if (ch === '৳') out.push(84, 107);
    else out.push(63);
  }
  return out;
}

export function escposText(s: Sale, settings: Settings): Uint8Array {
  const cols = paperCols(settings);
  const out: number[] = [0x1b, 0x40];
  const cu = settings.currency === '৳' ? 'Tk' : settings.currency || 'Tk';
  for (const line of receiptLines(s, settings, cu)) {
    out.push(0x1b, 0x61, 0, 0x1b, 0x45, line.b ? 1 : 0, 0x1d, 0x21, line.big ? 0x11 : 0);
    for (const t of layoutText(line, cols)) {
      out.push(...toAscii(t), 0x0a);
    }
  }
  out.push(0x1d, 0x21, 0, 0x1b, 0x45, 0, 0x1b, 0x64, 4);
  if (settings.paper === 80) out.push(0x1d, 0x56, 0x42, 0x00);
  return new Uint8Array(out);
}

function wrapPx(g: CanvasRenderingContext2D, t: string, w: number): string[] {
  const str = String(t);
  const ind = (str.match(/^ */) || [''])[0];
  const words = str.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const out: string[] = [];
  let c = ind;
  for (const wd of words) {
    const test = c.trim() ? `${c} ${wd}` : `${c}${wd}`;
    if (g.measureText(test).width > w && c.trim()) {
      out.push(c);
      c = ind + wd;
    } else {
      c = test;
    }
  }
  out.push(c);
  return out;
}

function receiptCanvas(s: Sale, settings: Settings): HTMLCanvasElement {
  const W = settings.paper === 80 ? 576 : 384;
  const fs = settings.paper === 80 ? 24 : 22;
  const fam = '"JetBrains Mono","Noto Sans Bengali","Hind Siliguri","Noto Sans",monospace';
  const meas = document.createElement('canvas').getContext('2d')!;
  const rows: Array<{hr?: boolean; dbl?: boolean; h: number; font?: string; l?: string; r?: string; a?: 'c'}> = [];

  for (const line of receiptLines(s, settings, settings.currency || '৳')) {
    if (line.hr) {
      rows.push({hr: true, dbl: line.dbl, h: Math.round(fs * 0.7)});
      continue;
    }
    const size = line.big ? Math.round(fs * 1.5) : fs;
    const font = `${line.b || line.big ? '700 ' : '400 '}${size}px ${fam}`;
    meas.font = font;
    const h = Math.round(size * 1.35);
    if (line.r !== undefined) {
      const rw = meas.measureText(line.r).width;
      const parts = wrapPx(meas, line.l || '', W - rw - 12);
      parts.forEach((p, i) => rows.push({font, l: p, r: i === parts.length - 1 ? line.r : '', h}));
    } else {
      wrapPx(meas, line.l || '', W).forEach((p) => rows.push({font, l: p, a: line.a, h}));
    }
  }

  const H = rows.reduce((a, r) => a + r.h, 0) + Math.round(fs * 4) + 16;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#000';
  g.textBaseline = 'top';
  let y = 8;
  for (const r of rows) {
    if (r.hr) {
      g.fillRect(0, y + Math.floor(r.h / 2), W, r.dbl ? 3 : 2);
      y += r.h;
      continue;
    }
    g.font = r.font!;
    if (r.a === 'c') {
      g.textAlign = 'center';
      g.fillText(r.l || '', W / 2, y);
    } else {
      g.textAlign = 'left';
      g.fillText(r.l || '', 0, y);
      if (r.r) {
        g.textAlign = 'right';
        g.fillText(r.r, W, y);
      }
    }
    y += r.h;
  }
  return cv;
}

function rasterBytes(cv: HTMLCanvasElement): Uint8Array {
  const W = cv.width;
  const H = cv.height;
  const wb = Math.ceil(W / 8);
  const img = cv.getContext('2d')!.getImageData(0, 0, W, H).data;
  const out: number[] = [0x1b, 0x40];
  for (let y0 = 0; y0 < H; y0 += 96) {
    const h = Math.min(96, H - y0);
    out.push(0x1d, 0x76, 0x30, 0x00, wb & 255, wb >> 8, h & 255, h >> 8);
    for (let y = y0; y < y0 + h; y++) {
      for (let xb = 0; xb < wb; xb++) {
        let byte = 0;
        for (let b = 0; b < 8; b++) {
          const x = xb * 8 + b;
          let bit = 0;
          if (x < W) {
            const i = (y * W + x) * 4;
            if (0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2] < 150) bit = 1;
          }
          byte |= bit << (7 - b);
        }
        out.push(byte);
      }
    }
  }
  out.push(0x1b, 0x64, 4);
  return new Uint8Array(out);
}

const BT_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ae30-0000-1000-8000-00805f9b34fb',
];

interface BTDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryServices: () => Promise<Array<{getCharacteristics: () => Promise<BTCharLike[]>}>>;
    }>;
  };
  addEventListener: (evt: string, fn: () => void) => void;
}

interface BTCharLike {
  properties: {write?: boolean; writeWithoutResponse?: boolean};
  writeValue: (data: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
}

const BT: {dev: BTDeviceLike | null; ch: BTCharLike | null} = {dev: null, ch: null};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function btConnect(pick: boolean, onDeviceName: (name: string) => void): Promise<string> {
  const nav = navigator as unknown as {
    bluetooth?: {requestDevice: (opts: unknown) => Promise<BTDeviceLike>};
  };
  if (!nav.bluetooth) throw new Error('nobt');
  if (pick || !BT.dev) {
    BT.dev = await nav.bluetooth.requestDevice({acceptAllDevices: true, optionalServices: BT_SERVICES});
    BT.ch = null;
    BT.dev.addEventListener('gattserverdisconnected', () => {
      BT.ch = null;
    });
  }
  const server = await BT.dev.gatt!.connect();
  if (!BT.ch) {
    const svcs = await server.getPrimaryServices();
    outer: for (const svc of svcs) {
      const chars = await svc.getCharacteristics();
      for (const ch of chars) {
        if (ch.properties.write || ch.properties.writeWithoutResponse) {
          BT.ch = ch;
          break outer;
        }
      }
    }
    if (!BT.ch) throw new Error('nochar');
  }
  const name = BT.dev.name || 'Printer';
  onDeviceName(name);
  return name;
}

export function btMsg(err: unknown): string {
  const e = err as {name?: string; message?: string};
  const nav = navigator as unknown as {bluetooth?: unknown};
  if (!nav.bluetooth) return 'This browser has no Bluetooth printing. Use Chrome on Android.';
  if (e?.name === 'SecurityError') return 'Bluetooth permission was refused or blocked.';
  if (e?.name === 'NotFoundError') return 'No printer selected.';
  if (e?.message === 'nochar') return 'Connected, but this is not a BLE printer. Classic Bluetooth printers need the RawBT app.';
  return `Could not print: ${e?.message || e?.name || 'unknown error'}`;
}

export async function printSale(
  s: Sale,
  db: DB,
  onPrinterName: (name: string) => void,
  onToast: (msg: string) => void,
): Promise<void> {
  try {
    if (!BT.dev) await btConnect(true, onPrinterName);
    onToast('Printing...');
    let bytes: Uint8Array;
    if (db.settings.printMode === 'image') {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      bytes = rasterBytes(receiptCanvas(s, db.settings));
    } else {
      bytes = escposText(s, db.settings);
    }
    await btConnect(false, onPrinterName);
    const ch = BT.ch!;
    const size = 100;
    for (let i = 0; i < bytes.length; i += size) {
      const chunk = bytes.slice(i, i + size);
      if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) {
        await ch.writeValueWithoutResponse(chunk);
      } else {
        await ch.writeValue(chunk);
      }
      await sleep(18);
    }
    onToast('Sent to printer');
  } catch (err) {
    onToast(btMsg(err));
  }
}

export function testSale(userName: string): Sale {
  return {
    id: 'test',
    no: 'TEST',
    ts: Date.now(),
    customerId: '',
    customerName: '',
    table: '',
    user: userName,
    items: [{pid: 'test', name: 'Test item', qty: 2, price: 25, cost: 20, dtype: 'amt', dval: 0, disc: 0}],
    subtotal: 50,
    itemDisc: 0,
    disc: 0,
    vat: 0,
    vatRate: 0,
    extra: 0,
    total: 50,
    paid: 50,
    change: 0,
    due: 0,
    method: 'Cash',
    cost: 40,
    profit: 10,
    void: false,
  };
}

export function rawbtHref(s: Sale, settings: Settings): string {
  if (settings.printMode === 'image') return '';
  const bytes = escposText(s, settings);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `intent:base64,${btoa(bin)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}

export function waHref(no: string, text: string): string {
  let d = String(no || '').replace(/\D/g, '');
  if (/^0\d{10}$/.test(d)) d = '88' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export function msgrHref(u: string): string {
  const clean = String(u || '').trim().replace(/^@/, '');
  return clean ? `https://m.me/${encodeURIComponent(clean)}` : 'https://www.messenger.com/';
}

export async function copyText(t: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
