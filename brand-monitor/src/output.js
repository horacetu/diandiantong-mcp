const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
const width = (text) => [...text].reduce((total, char) => total + (WIDE.test(char) ? 2 : 1), 0);

/** 终端里对齐的表格：中文按两格算，数字列右对齐。 */
export function table(header, rows) {
  const lines = [header, ...rows].map((row) => row.map((value) => String(value ?? '')));
  const widths = header.map((_, column) => Math.max(...lines.map((line) => width(line[column]))));
  const numeric = header.map((_, column) => rows.every((row) => row[column] === null || /^[-+\d.%—]+$/.test(String(row[column]))));
  return lines.map((line) => line.map((text, column) => {
    const space = ' '.repeat(widths[column] - width(text));
    return numeric[column] ? space + text : text + space;
  }).join('  ').trimEnd()).join('\n');
}

const cell = (value) => {
  // 以公式符号开头的文字加单引号，避免表格软件当成公式执行；数字不受影响。
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** 带 BOM 的 CSV：Excel 直接打开中文不乱码。 */
export const csv = (header, rows) => `\ufeff${[header, ...rows].map((row) => `${row.map(cell).join(',')}\r\n`).join('')}`;
