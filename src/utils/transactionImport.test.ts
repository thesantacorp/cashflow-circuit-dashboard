import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { parseTransactionFile, csvCell } from './transactionImport';
import { useDataOperations } from '../context/transaction/hooks/useDataOperations';
import { transactionReducer, initialState } from '../context/transaction/reducer';
import type { Category } from '../types';

const categories: Category[] = [{ id: 'food', name: 'Food & Drinks', type: 'expense' }, { id: 'salary', name: 'Salary', type: 'income' }];
const csv = (date = '2026-10-24', type = 'expense', category = 'Food & Drinks', amount = '45.50') => `Date,Type,Category,Amount,Description,Emotion\n${date},${type},${category},${amount},Lunch,`;

test('xlsx imports income and expense from Transactions rather than Instructions', () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Instructions']]), 'Instructions');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['Date', 'Type', 'Category', 'Amount', 'Description', 'Emotion'],
    [new Date(2026, 9, 24), 'expense', 'Food & Drinks', 45.5, 'Lunch', 'happy'],
    [new Date(2026, 9, 23), 'income', 'Salary', 3000, 'Pay', ''],
  ]), 'Transactions');
  const rows = parseTransactionFile(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'template.xlsx', categories);
  assert.deepEqual(rows.map(t => [t.type, t.categoryId, t.amount, t.date]), [
    ['expense', 'food', 45.5, '2026-10-24T00:00:00.000Z'], ['income', 'salary', 3000, '2026-10-23T00:00:00.000Z'],
  ]);
});
test('CSV preserves quoted commas, quotes and multiline descriptions', () => {
  const description = 'Lunch, with "friends"\nSecond line';
  const rows = parseTransactionFile(`\uFEFFDate,Type,Category,Amount,Description\r\n2026-10-24,expense,Food & Drinks,"1,234.50",${csvCell(description)}`, 'export.csv', categories);
  assert.equal(rows[0].description, description);
  assert.equal(rows[0].amount, 1234.5);
});
test('invalid dates reject the file rather than skipping entries', () => assert.throws(() => parseTransactionFile(csv('2026-02-30'), 'bad.csv', categories), /Row 2/));
test('unknown categories never silently become another category', () => assert.throws(() => parseTransactionFile(csv(undefined, undefined, 'Unknown'), 'bad.csv', categories), /Unknown/));
test('income category cannot be assigned to an expense', () => assert.throws(() => parseTransactionFile(csv(undefined, 'expense', 'Salary'), 'bad.csv', categories), /Salary/));
test('invalid transaction types cannot silently become expenses', () => assert.throws(() => parseTransactionFile(csv(undefined, 'invalid'), 'bad.csv', categories), /Type/));
test('missing or malformed amounts are rejected', () => {
  for (const value of ['', 'NaN', '12abc', '0']) assert.throws(() => parseTransactionFile(csv(undefined, undefined, undefined, value), 'bad.csv', categories));
});
test('Add to Existing reaches reducer and retains existing entries', () => {
  const imported = parseTransactionFile(csv(), 'import.csv', categories);
  let state = { ...initialState, categories, transactions: [{ ...imported[0], id: 'existing' }] };
  const operations = useDataOperations(state, action => { state = transactionReducer(state, action); });
  operations.importData({ transactions: imported, categories });
  assert.equal(state.transactions.length, 2);
  assert.equal(state.transactions[1].categoryId, 'food');
});
