const FORMULA_START = /^[=+\-@]/;

export function csvField(value) {
  let text = value === null || value === undefined ? '' : String(value);
  const trimmedStart = text.replace(/^\s+/u, '');
  if (FORMULA_START.test(trimmedStart)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function resultsToCsv(results) {
  const lines = ['No,Unit Kerja,Nama,Hadiah,Tahun,Waktu'];
  for (const result of results) {
    lines.push(
      [result.turnNo, result.unit, result.name, result.label, result.year, result.drawnAt]
        .map(csvField)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
