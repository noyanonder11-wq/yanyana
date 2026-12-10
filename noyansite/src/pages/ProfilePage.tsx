import { useState, type ReactNode } from 'react';
import { AGES, DIAGNOSES, EDUCATION, ROLES, UNSPECIFIED } from '../data/options';
import { useApp, useBusy } from '../lib/context';
import type { Profile } from '../types';

type Form = Omit<Profile, 'approved' | 'rejected'>;
type TextKey = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form];
type CheckKey = Exclude<keyof Form, TextKey>;

export function ProfilePage() {
  const { state, act, go } = useApp();
  const { busy, run } = useBusy();
  const p = state.profile;
  const [form, setForm] = useState<Form>({
    nick: p?.nick || state.me.username, role: p?.role || ROLES[0], city: p?.city || '', bio: p?.bio || '', interests: p?.interests || '', searchable: p?.searchable ?? true,
    age: p?.age || UNSPECIFIED, diagnosis: p?.diagnosis || UNSPECIFIED, education: p?.education || UNSPECIFIED, name: p?.name || '',
    consentPosts: p?.consentPosts || false, consentSurvey: p?.consentSurvey || false, consentContact: p?.consentContact || false,
  });

  const input = (key: TextKey, label: string, max: number, placeholder: string) => (
    <><label htmlFor={key}>{label}</label><input id={key} maxLength={max} placeholder={placeholder} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></>
  );
  const select = (key: TextKey, label: string, options: string[]) => (
    <><label htmlFor={key}>{label}</label><select id={key} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}>{options.map(o => <option key={o}>{o}</option>)}</select></>
  );
  const check = (key: CheckKey, text: ReactNode) => (
    <label className="chk"><input type="checkbox" checked={form[key]} onChange={e => setForm({ ...form, [key]: e.target.checked })} />{text}</label>
  );
  const save = () => {
    if (form.nick.trim().length < 3) return alert('Takma ad en az 3 karakter olmalı.');
    run(async () => { await act('profile', { ...form }); go('/akis'); });
  };

  return (
    <div className="card">
      <h2>{p ? 'Profilim' : 'Profil oluştur 🌟'}</h2>
      {input('nick', 'Takma ad *', 24, 'Herkese görünen takma ad')}
      {select('role', 'Ben…', ROLES)}
      {select('age', 'Yaş aralığı', AGES)}
      {input('city', 'Şehir', 40, 'Şehir (isteğe bağlı)')}
      {select('diagnosis', 'Tanı durumu (isteğe bağlı)', DIAGNOSES)}
      {select('education', 'Eğitim durumu', EDUCATION)}
      <p className="meta">Yaş, tanı ve eğitim bilgilerin diğer üyelere gösterilmez; yalnızca aşağıdaki istatistik iznini verirsen kaydedilir.</p>
      <label htmlFor="bio">Hakkımda</label>
      <textarea id="bio" rows={3} maxLength={300} placeholder="Kendini kısaca tanıt" value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} />
      {input('interests', 'İlgi alanları', 100, 'Örn: müzik, resim, kodlama')}
      {check('searchable', 'Hesabım arama sonuçlarında görünsün (takma ad, rol, şehir, tanıtım).')}
      <div className="consent">
        <h3>🔒 Verilerin nasıl kullanılacak? (İzin)</h3>
        <p className="meta">Bu proje Pamukkale Üniversitesi iş birliğiyle yürütülen bir araştırmanın parçasıdır. Aşağıdaki izinlerin hiçbiri zorunlu değildir; hiçbirini vermesen de platformu tam kullanabilirsin. Verilerin yalnızca bilimsel analiz için, kimliğin belirtilmeden kullanılır; gerçek adın ve iletişim bilgilerin araştırma sonuçlarında yer almaz. İzinlerini istediğin zaman bu sayfadan değiştirebilir veya geri alabilirsin.</p>
        {check('consentPosts', 'Paylaşımlarım ve yorumlarım, kimliğim belirtilmeden üniversite araştırmalarında analiz edilebilir.')}
        {check('consentSurvey', 'Yaş aralığı, tanı durumu, eğitim durumu ve şehir bilgilerim anonim ve toplu istatistik olarak kullanılabilir.')}
        {check('consentContact', 'Araştırma ekibi, takma adım üzerinden benimle araştırma daveti için iletişime geçebilir.')}
        {input('name', 'Gerçek ad (isteğe bağlı, yalnızca iletişim izni verdiysen kullanılır)', 60, 'İsteğe bağlı; yalnızca araştırma ekibine, izin verirsen')}
      </div>
      <button className="p" disabled={busy} onClick={save}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
    </div>
  );
}
