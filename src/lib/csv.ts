/**
 * Türkçe ve İngilizce başlıkların aynı biçimde eşleşmesi için küçük harfe çevirir;
 * Türkçe yerel ayarı "I" harfini "ı" yaptığından ı/i farkı yok sayılır.
 */
export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i");
}

export function findHeaderIndex(header: string[], names: string[]): number {
  const normalizedNames = names.map(normalizeHeader);
  return header.findIndex((h) =>
    normalizedNames.some((n) => h === n || h.includes(n))
  );
}

/**
 * Noktalı virgül (;) veya virgül (,) ayraçlı, tırnak içi kaçışlı ("") CSV ayrıştırıcı.
 */
export function parseCsv(content: string, delimiter = ";"): string[][] {
  const clean = content.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField);
        currentField = "";
      } else if (ch === "\r" && next === "\n") {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n") {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ""));
}
