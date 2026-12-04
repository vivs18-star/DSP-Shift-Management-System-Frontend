/**
 * Builds downloadable tabular files with one spreadsheet column per field.
 * Excel used to collapse CSV-as-.xls into column A; Excel XML and BOM CSV
 * keep each selected field in its own column.
 */

const CSV_BOM = '\uFEFF';

const isExcelExtension = (extension: string) =>
  extension === 'xls' || extension === 'xlsx';

export const escapeCsvCell = (value: unknown): string => {
  const escaped = `${value ?? ''}`.replace(/"/g, '""');
  return `"${escaped}"`;
};

export const escapeXmlText = (value: unknown): string =>
  `${value ?? ''}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const resolveHeaders = (
  data: Record<string, string>[],
  headers?: string[]
): string[] => {
  if (headers && headers.length > 0) {
    return headers;
  }
  return data[0] ? Object.keys(data[0]) : [];
};

export const buildCsvContent = (
  data: Record<string, string>[],
  headers?: string[]
): string => {
  const headerKeys = resolveHeaders(data, headers);
  const lines = [
    headerKeys.map((header) => escapeCsvCell(header)).join(','),
    ...data.map((row) =>
      headerKeys.map((header) => escapeCsvCell(row[header])).join(',')
    )
  ];
  return `${CSV_BOM}${lines.join('\r\n')}`;
};

export const buildExcelXmlContent = (
  data: Record<string, string>[],
  headers?: string[]
): string => {
  const headerKeys = resolveHeaders(data, headers);
  const headerRow = `<Row>${headerKeys
    .map(
      (header) =>
        `<Cell><Data ss:Type="String">${escapeXmlText(header)}</Data></Cell>`
    )
    .join('')}</Row>`;
  const bodyRows = data
    .map(
      (row) =>
        `<Row>${headerKeys
          .map(
            (header) =>
              `<Cell><Data ss:Type="String">${escapeXmlText(row[header])}</Data></Cell>`
          )
          .join('')}</Row>`
    )
    .join('');

  return [
    '<?xml version="1.0"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
    ' xmlns:o="urn:schemas-microsoft-com:office:office"',
    ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
    ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    ' <Worksheet ss:Name="Report">',
    '  <Table>',
    `   ${headerRow}`,
    `   ${bodyRows}`,
    '  </Table>',
    ' </Worksheet>',
    '</Workbook>'
  ].join('\n');
};

/**
 * Exports data to a CSV or Excel file with one column per field.
 * @param data Array of objects to export.
 * @param filename Name of the file to download (without extension).
 * @param headers Optional column order. If omitted, keys of the first object are used.
 * @param extension File extension to use (default: csv).
 */
export const downloadTabularData = (
  data: Record<string, string>[],
  filename: string,
  headers?: string[],
  extension: string = 'csv'
) => {
  if (!data || !data.length) {
    return;
  }

  const excel = isExcelExtension(extension);
  const content = excel
    ? buildExcelXmlContent(data, headers)
    : buildCsvContent(data, headers);
  const downloadExtension = excel ? 'xls' : 'csv';
  const blob = new Blob([content], {
    type: excel
      ? 'application/vnd.ms-excel;charset=utf-8;'
      : 'text/csv;charset=utf-8;'
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.${downloadExtension}`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
