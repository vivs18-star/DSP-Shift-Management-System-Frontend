export function isNumericString(str: string): boolean {
  return /^[0-9]+$/.test(str);
}