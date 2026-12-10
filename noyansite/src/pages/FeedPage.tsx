import { useState } from 'react';
import { NeedProfile } from '../components/NeedProfile';
import { CATEGORIES } from '../data/options';
import { initialFeed, useApp, useBusy } from '../lib/context';
import { ago, categoryColor, cc, lower } from '../lib/format';

export function FeedPage() {
  const { feed, setFeed } = useApp();
  const accounts = feed.mode === 'acc';
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <input type="search" aria-label="Ara" placeholder={accounts ? 'Hesap ara (takma ad, şehir, rol)…' : 'Gönderilerde ara…'} value={feed.query} onChange={e => setFeed({ ...feed, query: e.target.value, author: null })} />
        <select aria-label="Arama türü" value={feed.mode} onChange={e => setFeed({ ...initialFeed, mode: e.target.value as 'post' | 'acc' })}><option value="post">Gönderi</option><option value="acc">Hesap</option></select>
      </div>
      {!accounts && <div className="chips">
        {['Tümü', ...CATEGORIES].map(c => <button key={c} className={'g' + (feed.category === c ? ' on' : '')} onClick={() => setFeed({ ...feed, category: c })}>{c}</button>)}
        <button className={'g' + (feed.sort === 'top' ? ' on' : '')} onClick={() => setFeed({ ...feed, sort: feed.sort === 'top' ? 'new' : 'top' })}>{feed.sort === 'top' ? '⭐ En beğenilen' : '🕒 En yeni'}</button>
      </div>}
      {accounts ? <AccountList /> : <PostList />}
    </>
  );
}

function PostList() {
  const { state, feed, setFeed, go } = useApp();
  const query = lower(feed.query);
  const list = state.posts.filter(p => (feed.category === 'Tümü' || p.category === feed.category) && (!feed.author || p.authorId === feed.author.id) && lower(`${p.title} ${p.body} ${p.category} ${p.author}`).includes(query));
  if (feed.sort === 'top') list.sort((a, b) => b.likes - a.likes);
  return (
    <>
      {feed.author && <div className="note">{feed.author.nick} kişisinin gönderileri <button className="g" onClick={() => setFeed({ ...feed, author: null })}>Temizle</button></div>}
      {!list.length && <div className="card">{query || feed.author || feed.category !== 'Tümü' ? 'Eşleşen gönderi bulunamadı.' : 'Henüz paylaşım yok. İlk deneyimi sen paylaşabilirsin 🌱'}</div>}
      {list.map(p => (
        <div key={p.id} className="card" style={categoryColor(p.category)}>
          <div className="meta"><span className="tag">{p.category}</span>{p.author} · {ago(p.ts)}</div>
          <h3 style={{ marginTop: 8 }}><button className="link" onClick={() => go('/akis/' + p.id)}>{p.title}</button></h3>
          <p className="body">{p.body.length > 220 ? p.body.slice(0, 220) + '…' : p.body}</p>
          <div className="meta">♥ {p.likes}  ·  💬 {p.comments}</div>
        </div>
      ))}
    </>
  );
}

function AccountList() {
  const { state, feed, setFeed } = useApp();
  const query = lower(feed.query);
  const list = state.accounts.filter(a => lower(`${a.nick} ${a.city} ${a.role} ${a.bio} ${a.interests}`).includes(query));
  if (!list.length) return <div className="card">Eşleşen hesap bulunamadı.</div>;
  return list.map(a => (
    <div key={a.id} className="card" style={cc('--c2')}>
      <h3>👤 {a.nick}</h3>
      <div className="meta">{[a.role, a.city].filter(Boolean).join(' · ')}</div>
      {a.bio && <p className="body">{a.bio}</p>}
      {a.interests && <div className="meta">🎯 {a.interests}</div>}
      <button className="g" style={{ marginTop: 8 }} onClick={() => setFeed({ ...initialFeed, author: { id: a.id, nick: a.nick } })}>Gönderilerini gör</button>
    </div>
  ));
}

export function PostPage({ id }: { id: string }) {
  const { state, go, act } = useApp();
  const { busy, run } = useBusy();
  const [comment, setComment] = useState('');
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const post = state.posts.find(p => p.id === id);
  const back = <button className="g" onClick={() => go('/akis')}>← Akışa dön</button>;
  if (!post) return <>{back}<div className="card" style={{ marginTop: 12 }}>Bu gönderi bulunamadı veya silinmiş.</div></>;
  const comments = state.comments.filter(c => c.postId === id);

  const like = () => state.profile ? run(() => act('like', { postId: id, on: !post.liked })) : alert('Beğenmek için önce profil oluştur.');
  const remove = () => confirm('Bu paylaşım silinsin mi?') && run(async () => { await act('delete-post', { id }); go('/akis'); });
  const send = () => comment.trim() && run(async () => {
    await act('comment', { id: draftId, postId: id, text: comment });
    setComment('');
    setDraftId(crypto.randomUUID());
  });

  return (
    <>
      {back}
      <div className="card" style={{ marginTop: 12, ...categoryColor(post.category) }}>
        <div className="meta"><span className="tag">{post.category}</span>{post.author} · {ago(post.ts)}</div>
        <h2 style={{ marginTop: 8 }}>{post.title}</h2>
        <p className="body">{post.body}</p>
        <div className="row">
          <button className={'g' + (post.liked ? ' on' : '')} aria-label="Beğen" aria-pressed={post.liked} disabled={busy} onClick={like}>♥ {post.likes}</button>
          {post.canDelete && <button className="g" disabled={busy} onClick={remove}>Sil</button>}
        </div>
      </div>
      <div className="card plain">
        <h3>Yorumlar ({comments.length})</h3>
        {comments.map(c => (
          <div key={c.id} className="cm">
            <div className="meta">{c.author} · {ago(c.ts)}{c.canDelete && <> · <button className="link" disabled={busy} onClick={() => confirm('Bu yorum silinsin mi?') && run(() => act('delete-comment', { id: c.id }))}>Sil</button></>}</div>
            <div className="body">{c.text}</div>
          </div>
        ))}
        {state.profile
          ? <><textarea rows={3} maxLength={1500} placeholder="Destekleyici bir yorum yaz…" aria-label="Yorum" value={comment} onChange={e => setComment(e.target.value)} /><button className="p" disabled={busy} onClick={send}>{busy ? 'Bekleniyor…' : 'Yorum yap'}</button></>
          : <NeedProfile />}
      </div>
    </>
  );
}
