# Project rules
- Keep spreadsheet parsing and validation in `src/utils/transactionImport.ts` so CSV and Excel use the same validated transaction mapping.
- Import data through the reducer's `IMPORT_CATEGORIES` and `IMPORT_TRANSACTIONS` actions; unsupported actions silently leave state unchanged.
