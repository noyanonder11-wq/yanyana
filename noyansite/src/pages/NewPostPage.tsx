import { useState } from 'react';
import { NeedProfile } from '../components/NeedProfile';
import { CATEGORIES } from '../data/options';
import { initialFeed, useApp, useBusy } from '../lib/context';

export function NewPostPage() {
  const { state, act, go, setFeed } = useApp();
  const { busy, run } = useBusy();
  const [id] = useState(() => crypto.randomUUID());
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  if (!state.profile) return <NeedProfile />;

  const publish = () => {
    if (!title.trim() || !body.trim()) return alert('Başlık ve metin gerekli.');
    run(async () => { await act('post', { id, title, body, category }); setFeed(initialFeed); go('/akis'); });
  };

  return (
    <div className="card">
      <h2>Deneyimini paylaş ✍️</h2>
      <label htmlFor="cat">Kategori</label>
      <select id="cat" value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      <label htmlFor="title">Başlık</label>
      <input id="title" maxLength={120} placeholder="Başlık" value={title} onChange={e => setTitle(e.target.value)} />
      <label htmlFor="body">Deneyimin</label>
      <textarea id="body" rows={8} maxLength={5000} placeholder="Deneyimini, zorlandıklarını ya da işe yarayan yöntemleri anlat…" value={body} onChange={e => setBody(e.target.value)} />
      <p className="meta">{state.profile.consentPosts ? 'Araştırma izni verdiğin için bu paylaşım anonim olarak akademik analizlere dahil edilebilir.' : 'Araştırma izni vermediğin için bu paylaşım analize dahil edilmez.'}</p>
      <button className="p" disabled={busy} onClick={publish}>{busy ? 'Yayınlanıyor…' : 'Yayınla'}</button>
    </div>
  );
}
