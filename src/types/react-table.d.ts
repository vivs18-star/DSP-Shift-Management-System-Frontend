import '@tanstack/react-table';

/**
 * Extra per-column styling hooks read by `@lib/Common/Table`. Declared here so
 * every `columns` definition across the app gets them type-checked.
 */
declare module '@tanstack/react-table' {
  // Type params are required to match the original declaration for merging.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<_TData extends RowData, _TValue> {
    headerClassName?: string;
    sortingThClassName?: string;
    cellClassName?: string;
  }
}
