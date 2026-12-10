import type { CSSProperties } from 'react';

const COLORS: Record<string, string> = { 'DEHB': '--c1', 'Anksiyete': '--c2', 'Sınav & Ders': '--c3', 'Ebeveyn Deneyimi': '--c6', 'Uyku & Günlük Yaşam': '--c4', 'Genel': '--c5' };
export const cc = (variable: string) => ({ '--cc': `var(${variable})` }) as CSSProperties;
export const categoryColor = (category: string) => cc(COLORS[category] || '--acc');
export const lower = (text: string) => text.trim().toLocaleLowerCase('tr');

export function ago(ts: number) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'az önce';
  if (d < 3600) return Math.floor(d / 60) + ' dk önce';
  if (d < 86400) return Math.floor(d / 3600) + ' sa önce';
  return Math.floor(d / 86400) + ' gün önce';
}
