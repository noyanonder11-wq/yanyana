import { useRef, useState, type FormEvent } from 'react';
import { Brand } from '../components/Brand';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { HONEYPOT_FIELD, passwordScore, USERNAME_PATTERN } from '../data/options';
import { api } from '../lib/api';
import type { AppState } from '../types';

type Mode = 'in' | 'up' | 'reset';
const SCORE_COLORS = ['#d6455d', '#d6455d', '#f5b82e', '#6cc48b', '#14a098', '#14a098'];
const SCORE_LABELS = ['Çok zayıf', 'Zayıf', 'Orta', 'İyi', 'Güçlü', 'Çok güçlü'];

export function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="card">
      <h2>🔑 Kurtarma kodunu sakla</h2>
      <p>Şifreni unutursan hesabına yalnızca bu kodla dönebilirsin. Kod bir daha gösterilmez; güvenli bir yere not al.</p>
      <div className="code">{code}</div>
      <label className="chk"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} />Kodu kaydettim.</label>
      <button className="p" disabled={!saved} onClick={onDone}>Devam et</button>
    </div>
  );
}

export function AuthPage({ onEnter }: { onEnter: (state: AppState, recoveryCode?: string) => void }) {
  const [mode, setMode] = useState<Mode>('in');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [trap, setTrap] = useState('');
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const startedAt = useRef(Date.now());
  const score = passwordScore(password);

  const change = (next: Mode) => { setMode(next); setError(''); setPassword(''); setRepeat(''); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (mode !== 'in') {
      if (!USERNAME_PATTERN.test(username.trim())) return setError('Kullanıcı adı 3–24 karakter; harf, rakam ve _ kullan.');
      if (password.length < 8 || score < 3) return setError('Şifre en az 8 karakter olmalı; büyük/küçük harf ve rakam içermeli.');
      if (password !== repeat) return setError('Şifreler eşleşmiyor.');
    }
    if (mode === 'up' && !accepted) return setError('Devam etmek için koşulları kabul etmelisin.');
    setError('');
    setBusy(true);
    const route = { in: 'login', up: 'register', reset: 'reset' }[mode];
    const extra = { in: {}, up: { accepted, [HONEYPOT_FIELD]: trap, elapsedMs: Date.now() - startedAt.current }, reset: { code } }[mode];
    try {
      const result = await api<{ state: AppState; recoveryCode?: string }>('auth/' + route, { username, password, ...extra });
      onEnter(result.state, result.recoveryCode);
    } catch (e) {
      setError((e as Error).message);
      if (mode === 'in') setPassword('');
      setBusy(false);
    }
  };

  return (
    <>
      <div className="auth">
        <div className="aside">
          <div className="logo" style={{ color: '#fff', fontSize: 28 }}><Brand white /></div>
          <h2 style={{ color: '#fff', marginTop: 18 }}>Anlaşıldığını hissettiğin yer</h2>
          <p>DEHB, anksiyete ve nöroçeşitlilik yolculuğunda akranlarınla deneyim paylaş.</p>
          <ul><li>Takma adla güvenli paylaşım</li><li>Destekleyici akran topluluğu</li><li>Bilimsel araştırmaya gönüllü katkı</li></ul>
        </div>
        <form className="form" onSubmit={submit}>
          <div className="tabs">
            <button type="button" className={'g' + (mode === 'in' ? ' on' : '')} onClick={() => change('in')}>Giriş yap</button>
            <button type="button" className={'g' + (mode === 'up' ? ' on' : '')} onClick={() => change('up')}>Kayıt ol</button>
          </div>
          <h2>{{ in: 'Tekrar hoş geldin 👋', up: 'Hesap oluştur ✨', reset: 'Yeni şifre belirle 🔑' }[mode]}</h2>
          {mode === 'up' && <p className="meta">Birkaç saniye sürer. Gerçek adını yazman gerekmez.</p>}
          {mode === 'reset' && <p className="meta">Kayıt olurken verilen kurtarma kodunu yaz. Profilin ve paylaşımların silinmez.</p>}
          <label htmlFor="username">Kullanıcı adı</label>
          <input id="username" maxLength={24} placeholder="Kullanıcı adı" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} />
          {mode === 'reset' && <><label htmlFor="code">Kurtarma kodu</label><input id="code" maxLength={40} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></>}
          <label htmlFor="password">Şifre</label>
          <input id="password" type={show ? 'text' : 'password'} maxLength={200} placeholder={mode === 'in' ? 'Şifre' : 'En az 8 karakter'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} />
          {mode !== 'in' && <>
            {password && <><div className="meter"><i style={{ width: score * 20 + '%', background: SCORE_COLORS[score] }} /></div><div className="meta" style={{ margin: '-6px 0 10px' }}>{SCORE_LABELS[score]}</div></>}
            <label htmlFor="repeat">Şifre tekrar</label>
            <input id="repeat" type={show ? 'text' : 'password'} maxLength={200} placeholder="Şifreyi tekrar yaz" autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} />
            <label className="chk"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Şifreyi göster</label>
          </>}
          {mode === 'up' && <>
            <div className="trap" aria-hidden="true"><input name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></div>
            <label className="chk"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span>Kullanım koşullarını ve kişisel verilerin işlenmesine ilişkin aydınlatma metnini okudum, kabul ediyorum. <button type="button" className="link" onClick={() => setTerms(!terms)}>{terms ? 'Metni gizle' : 'Metni oku'}</button></span></label>
          </>}
          {error && <div className="err" role="alert" style={{ margin: '0 0 10px' }}>{error}</div>}
          <button className="p" style={{ width: '100%' }} disabled={busy}>{busy ? 'Bekleniyor…' : { in: 'Giriş yap', up: 'Kayıt ol', reset: 'Şifreyi güncelle' }[mode]}</button>
          {mode === 'in' && <p className="meta" style={{ marginTop: 14 }}>Şifreni mi unuttun? <button type="button" className="link" onClick={() => change('reset')}>Yeni şifre belirle</button></p>}
        </form>
      </div>
      {mode === 'up' && terms && <PrivacyNotice />}
    </>
  );
}
