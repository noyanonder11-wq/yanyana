export const CATEGORIES = ['DEHB', 'Anksiyete', 'Sınav & Ders', 'Ebeveyn Deneyimi', 'Uyku & Günlük Yaşam', 'Genel'];
export const ADMIN_ROLE = 'Yönetici';
export const PRIVILEGED_ROLES = ['Üniversite temsilcisi', ADMIN_ROLE];
export const ROLES = ['Nöroçeşitlilik gösteren birey', 'Ebeveyn', 'Akademisyen / araştırmacı', ...PRIVILEGED_ROLES];
export const UNSPECIFIED = 'Belirtmek istemiyorum';
export const AGES = [UNSPECIFIED, '13–17', '18–24', '25–34', '35–49', '50+'];
export const DIAGNOSES = [UNSPECIFIED, 'DEHB', 'Anksiyete', 'DEHB + Anksiyete', 'Tanı sürecindeyim', 'Diğer'];
export const EDUCATION = [UNSPECIFIED, 'Lise', 'Üniversite', 'Mezun', 'Çalışıyorum'];
export const SCALE = ['1', '2', '3', '4', '5'];
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,24}$/;
export const HONEYPOT_FIELD = 'ref_code';

export function passwordScore(p: string) {
  return [p.length >= 8, p.length >= 12, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
}
