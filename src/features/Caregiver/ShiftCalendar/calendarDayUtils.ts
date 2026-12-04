export function isPastCalendarDay(date: Date, today = new Date()): boolean {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return day.getTime() < now.getTime();
}
