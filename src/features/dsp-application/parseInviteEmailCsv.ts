const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeCell = (value: string) =>
  value.trim().replace(/^"|"$/g, '').trim();

export const parseInviteEmailCsv = (text: string): string[] => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const emails: string[] = [];

  for (const line of lines) {
    const cell = normalizeCell(line.split(',')[0] ?? '');
    if (!cell) continue;
    if (!emails.length && /^email$/i.test(cell)) continue;
    if (!EMAIL_PATTERN.test(cell)) {
      throw new Error(`Invalid email address: ${cell}`);
    }
    emails.push(cell.toLowerCase());
  }

  return [...new Set(emails)];
};
