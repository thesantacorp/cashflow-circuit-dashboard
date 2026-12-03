import * as XLSX from 'xlsx';
import type { Category, EmotionalState, Transaction } from '@/types';

const emotions: EmotionalState[] = ['happy', 'stressed', 'bored', 'excited', 'sad', 'neutral', 'hopeful', 'relieved'];
const aliases: Record<string, string> = { 'transaction type': 'type', value: 'amount', note: 'description', notes: 'description', 'emotional state': 'emotion' };
const header = (value: unknown) => {
  const key = String(value ?? '').replace(/^\uFEFF/, '').trim().toLowerCase();
  return aliases[key] || key;
};

function dateValue(value: unknown): string | null {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return null;
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}T00:00:00.000Z`;
  }
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return null;
    return dateValue(`${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`);
  }
  const text = String(value ?? '').trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(text);
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const parts = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : slash ? [Number(slash[3]), Number(slash[1]), Number(slash[2])] : null;
  if (!parts) return null;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return date.toISOString();
}

export function parseTransactionFile(data: ArrayBuffer | string, name: string, categories: Category[]): Transaction[] {
  const excel = /\.xlsx?$/i.test(name);
  if (!excel && !/\.csv$/i.test(name)) throw new Error('Please select a CSV or Excel file.');
  const workbook = XLSX.read(data, { type: typeof data === 'string' ? 'string' : 'array', cellDates: excel, raw: !excel });
  const names = [...workbook.SheetNames].sort((a, b) => Number(b.toLowerCase() === 'transactions') - Number(a.toLowerCase() === 'transactions'));
  for (const name of names) {
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, defval: '', blankrows: true });
    const start = matrix.findIndex(row => ['type', 'amount', 'date'].every(key => row.map(header).includes(key)));
    if (start < 0) continue;
    const headers = matrix[start].map(header);
    const transactions: Transaction[] = [];
    for (let i = start + 1; i < matrix.length; i++) {
      const values = matrix[i];
      if (!values.some(v => String(v ?? '').trim())) continue;
      const row = Object.fromEntries(headers.map((key, index) => [key, values[index]]));
      const fail = (message: string): never => { throw new Error(`Row ${i + 1}: ${message} Nothing has been imported.`); };
      const type = String(row.type ?? '').trim().toLowerCase();
      if (type !== 'income' && type !== 'expense') fail('Type must be income or expense.');
      const amountText = String(row.amount ?? '').trim().replace(/[$£€₦\s]/g, '');
      if (!/^(?:-?\d+(?:,\d{3})*(?:\.\d+)?|\(\d+(?:,\d{3})*(?:\.\d+)?\))$/.test(amountText)) fail('Enter a valid amount, such as 1,234.50.');
      const amount = Math.abs(Number(amountText.replace(/[(),]/g, '')));
      if (!Number.isFinite(amount) || amount <= 0) fail('Amount must be greater than zero.');
      const date = dateValue(row.date);
      if (!date) fail('Enter a valid date (YYYY-MM-DD) or an Excel date.');
      const categoryName = String(row.category ?? '').trim();
      const category = categories.find(c => c.type === type && c.name.trim().toLowerCase() === categoryName.toLowerCase());
      if (!category) fail(`Add the ${type} category “${categoryName || '(blank)'}” in Stack’d first, or choose an existing category.`);
      const emotion = String(row.emotion ?? '').trim().toLowerCase() || 'neutral';
      const emotionalState = emotions.find(e => e === emotion);
      if (!emotionalState) fail('Choose a valid emotion or leave it blank.');
      if (!category || !date || !emotionalState || (type !== 'income' && type !== 'expense')) continue;
      transactions.push({ id: String(row.id ?? '').trim() || crypto.randomUUID(), type, amount, date, categoryId: category.id, description: String(row.description ?? ''), emotionalState });
    }
    if (!transactions.length) throw new Error('No transactions found. Fill in the Transactions sheet first.');
    return transactions;
  }
  throw new Error('Required columns not found: Type, Amount and Date. Use the Transactions sheet in your template.');
}

export const csvCell = (value: unknown): string => `"${String(value ?? '').replace(/"/g, '""')}"`;
