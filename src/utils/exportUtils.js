/**
 * exportUtils.js - Data Export Utilities
 * Converts structured tabular data into downloadable CSV files for bookkeeping and offline analysis.
 */

/**
 * Generates and triggers a browser download for a CSV file.
 * 
 * @param {string} filename - Desired name for download file e.g. "invoices_export.csv"
 * @param {Array<{ label: string, key: string|Function }>} columns - Column definitions
 * @param {Array<Object>} rows - Data rows to export
 */
export const exportToCSV = (filename, columns, rows) => {
  if (!rows || rows.length === 0) {
    alert('No data available to export');
    return;
  }

  // Header line
  const headers = columns.map(col => `"${col.label.replace(/"/g, '""')}"`).join(',');

  // Data lines
  const dataLines = rows.map(row => {
    return columns.map(col => {
      let value = '';
      if (typeof col.key === 'function') {
        value = col.key(row);
      } else {
        value = row[col.key];
      }

      if (value === null || value === undefined) {
        value = '';
      } else {
        value = String(value);
      }

      // Escape quotes and wrap in quotes
      return `"${value.replace(/"/g, '""')}"`;
    }).join(',');
  });

  const csvContent = '\uFEFF' + [headers, ...dataLines].join('\r\n'); // Include UTF-8 BOM
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
