import { CATEGORIES } from '../data/options';
import { initialFeed, useApp } from '../lib/context';
import { categoryColor, cc } from '../lib/format';

const EMOJI: Record<string, string> = { 'DEHB': '⚡', 'Anksiyete': '🌊', 'Sınav & Ders': '📚', 'Ebeveyn Deneyimi': '👪', 'Uyku & Günlük Yaşam': '🌙', 'Genel': '💬' };
const FEATURES = [
  ['🔒', 'Güvenli paylaşım', 'Takma adla yaz; hangi verinin kullanılacağına sen karar ver.', '--c5'],
  ['🤝', 'Akran desteği', 'Benzer deneyimleri yaşayanlardan pratik yöntemler öğren.', '--c1'],
  ['🔬', 'Bilime katkı', 'Anketlere katıl, anonim verilerinle araştırmaları destekle.', '--c2'],
];

export function HomePage() {
  const { state, go, setFeed } = useApp();
  const stats = ([['Üye', state.members, '--c1'], ['Paylaşım', state.posts.length, '--c2'], ['Anket', state.surveys.length, '--c4'], ['Araştırma', state.studies.length, '--c5']] as const).filter(s => s[1] > 0);
  return (
    <>
      <div className="big">
        <h1>Yalnız değilsin 💛</h1>
        <p>Nöroçeşitlilik yolculuğunda deneyimlerini paylaş, akranlarından destek al ve bilime katkı ver.</p>
        <button onClick={() => go('/paylas')}>Deneyim paylaş</button>
        <button onClick={() => go('/anketler')}>Anketlere katıl</button>
      </div>
      {stats.length > 0 && <div className="grid" style={{ marginBottom: 16 }}>{stats.map(([label, value, color]) => <div key={label} className="stat" style={cc(color)}><b>{value}</b>{label}</div>)}</div>}
      <h2 style={{ margin: '6px 0 10px' }}>Konulara göz at</h2>
      <div className="grid" style={{ marginBottom: 16 }}>
        {CATEGORIES.map(c => <button key={c} className="tile" style={categoryColor(c)} onClick={() => { setFeed({ ...initialFeed, category: c }); go('/akis'); }}>{EMOJI[c]} {c}</button>)}
      </div>
      <div className="grid">{FEATURES.map(([emoji, title, text, color]) => <div key={title} className="card" style={cc(color)}><h3>{emoji} {title}</h3><p className="meta">{text}</p></div>)}</div>
    </>
  );
}
