import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Brand } from './components/Brand';
import { ADMIN_ROLE, PRIVILEGED_ROLES } from './data/options';
import { api, ApiError } from './lib/api';
import { AppContext, initialFeed } from './lib/context';
import { AuthPage, RecoveryCode } from './pages/AuthPage';
import { FeedPage, PostPage } from './pages/FeedPage';
import { HomePage } from './pages/HomePage';
import { NewPostPage } from './pages/NewPostPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResearchPage } from './pages/ResearchPage';
import { SurveyForm, SurveyPage, SurveysPage } from './pages/SurveysPage';
import type { AppState } from './types';

const NAV = [['/', 'Ana sayfa'], ['/akis', 'Akış'], ['/anketler', 'Anketler'], ['/paylas', 'Paylaş'], ['/arastirma', 'Araştırma'], ['/profil', 'Profilim']];
const REFRESH_MS = 45000;

function badge({ me, profile }: AppState) {
  if (me.admin) return '🛡️ Yönetici profili';
  if (!profile) return '';
  if (PRIVILEGED_ROLES.includes(profile.role)) {
    if (!profile.approved) return profile.rejected ? '✖️ Onaylanmadı' : '⏳ Onay bekliyor';
    return profile.role === ADMIN_ROLE ? '🛡️ Yönetici profili' : '🏛️ Üniversite profili';
  }
  return ({ 'Ebeveyn': '👪 Ebeveyn profili', 'Akademisyen / araştırmacı': '🎓 Araştırmacı profili' } as Record<string, string>)[profile.role] || '🌱 Öğrenci/Birey profili';
}

function Page({ path }: { path: string }) {
  const [, section = '', id] = path.split('/');
  switch (section) {
    case '': return <HomePage />;
    case 'akis': return id ? <PostPage key={id} id={id} /> : <FeedPage />;
    case 'anketler': return id === 'yeni' ? <SurveyForm /> : id ? <SurveyPage key={id} id={id} /> : <SurveysPage />;
    case 'paylas': return <NewPostPage />;
    case 'arastirma': return <ResearchPage />;
    case 'profil': return <ProfilePage />;
    default: return <div className="card">Sayfa bulunamadı.</div>;
  }
}

export function App() {
  const [state, setState] = useState<AppState | null | undefined>(undefined);
  const [loadError, setLoadError] = useState('');
  const [recovery, setRecovery] = useState('');
  const [path, setPath] = useState(window.location.pathname);
  const [feed, setFeed] = useState(initialFeed);
  // Yazma sırasında yoldaki eski yenileme yanıtları yok sayılır.
  const version = useRef(0);

  const go = useCallback((target: string) => {
    if (window.location.pathname !== target) window.history.pushState({}, '', target);
    setPath(target);
    window.scrollTo({ top: 0 });
  }, []);

  const handleError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) { version.current++; setState(null); }
  }, []);

  const refresh = useCallback(async () => {
    const started = version.current;
    try {
      const result = await api<{ state: AppState }>('data/state');
      if (started === version.current) { setState(result.state); setLoadError(''); }
    } catch (error) {
      if (started === version.current) { handleError(error); setLoadError((error as Error).message); }
    }
  }, [handleError]);

  const act = useCallback(async (name: string, payload: Record<string, unknown>) => {
    version.current++;
    try {
      const result = await api<{ state: AppState }>('data/' + name, payload);
      version.current++;
      setState(result.state);
    } catch (error) { handleError(error); throw error; }
  }, [handleError]);

  const enter = (next: AppState, code?: string) => {
    version.current++;
    setFeed(initialFeed);
    setState(next);
    setRecovery(code || '');
    if (!next.profile) go('/profil');
  };

  const logout = async () => {
    try { await api('auth/logout', {}); } catch (error) { alert((error as Error).message); return; }
    version.current++;
    setState(null);
    go('/');
  };

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const loggedIn = !!state;
  useEffect(() => {
    if (!loggedIn) return;
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [loggedIn, refresh]);

  const ready = state && !recovery;
  const link = (target: string) => ({
    href: target,
    onClick: (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(target);
    },
  });

  return (
    <>
      <header><div className="bar">
        <span className="logo"><a {...link('/')}><Brand /></a></span>
        <nav>{ready && NAV.map(([target, label]) => <a key={target} {...link(target)} className={'/' + path.split('/')[1] === target ? 'on' : ''}>{label}</a>)}</nav>
        {ready && <><span style={{ fontWeight: 700, color: 'var(--acc)' }}>{badge(state)}</span><button className="g" onClick={logout}>Çıkış</button></>}
      </div></header>
      <main>
        {state === undefined && (loadError
          ? <div className="card"><p>{loadError}</p><button className="p" onClick={() => { setLoadError(''); refresh(); }}>Tekrar dene</button></div>
          : <p className="meta">Yükleniyor…</p>)}
        {state === null && <AuthPage onEnter={enter} />}
        {state && recovery && <RecoveryCode code={recovery} onDone={() => setRecovery('')} />}
        {ready && (
          <AppContext.Provider value={{ state, go, act, feed, setFeed }}>
            <div className="note">Bu platform profesyonel tıbbi destek yerine geçmez. Kendinize zarar verme düşüncesi ya da acil bir durum varsa lütfen hemen 112’yi arayın.</div>
            <Page path={path} />
          </AppContext.Provider>
        )}
      </main>
    </>
  );
}
