import { useEffect, useState } from 'react';
import { Chart } from '../components/Chart';
import { NeedProfile } from '../components/NeedProfile';
import { SCALE } from '../data/options';
import { api } from '../lib/api';
import { useApp, useBusy } from '../lib/context';
import { ago, cc } from '../lib/format';
import type { Question, Survey, SurveyResults } from '../types';

const FILTERS = [['all', 'Tümü'], ['off', '🏛️ Resmî'], ['com', '👥 Topluluk'], ['todo', 'Yanıtlamadıklarım']];
const kindTag = (s: Survey) => <span className="tag">{s.official ? '🏛️ Resmî' : '👥 Topluluk'}</span>;
const color = (s: Survey) => cc(s.official ? '--c2' : '--c4');

export function SurveysPage() {
  const { state, go } = useApp();
  const [filter, setFilter] = useState('all');
  const list = state.surveys.filter(s => filter === 'all' || (filter === 'off' && s.official) || (filter === 'com' && !s.official) || (filter === 'todo' && !s.answered));
  return (
    <>
      <div className="hero">
        <h1>Anketler 📝</h1>
        <p>Resmî araştırma anketleri ve topluluk anketleri. Yanıtların anonim toplanır.</p>
        <div className="row" style={{ marginTop: 12 }}>{state.profile ? <button className="p" onClick={() => go('/anketler/yeni')}>+ Anket oluştur</button> : <button className="p" onClick={() => go('/profil')}>Anket açmak için profil oluştur</button>}</div>
      </div>
      <div className="chips">{FILTERS.map(([key, label]) => <button key={key} className={'g' + (filter === key ? ' on' : '')} onClick={() => setFilter(key)}>{label}</button>)}</div>
      {!list.length && <p className="meta">{state.surveys.length ? 'Bu filtrede anket yok.' : 'Henüz anket yok.'}</p>}
      {list.map(s => (
        <div key={s.id} className="card" style={color(s)}>
          <div className="meta">{kindTag(s)}{s.author} · {ago(s.ts)}</div>
          <h3 style={{ marginTop: 8 }}>{s.title}</h3>
          {s.description && <p className="meta">{s.description}</p>}
          <div className="meta" style={{ marginBottom: 10 }}>{s.questions.length} soru · {s.responses} yanıt{s.answered && ' · ✅ Yanıtladın'}</div>
          <button className={s.answered ? 'g' : 'p'} onClick={() => go('/anketler/' + s.id)}>{s.answered ? 'Görüntüle' : 'Ankete katıl'}</button>
        </div>
      ))}
    </>
  );
}

type Draft = { text: string; kind: Question['kind']; options: string };
const emptyQuestion: Draft = { text: '', kind: 'scale', options: '' };

export function SurveyForm() {
  const { state, act, go } = useApp();
  const { busy, run } = useBusy();
  const [id] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState([emptyQuestion]);
  if (!state.profile) return <NeedProfile />;
  const edit = (index: number, change: Partial<Draft>) => setQuestions(questions.map((q, i) => i === index ? { ...q, ...change } : q));

  const publish = () => {
    const list = questions.filter(q => q.text.trim()).map(q => ({ ...q, options: q.kind === 'choice' ? q.options.split(',').map(o => o.trim()).filter(Boolean) : [] }));
    if (!title.trim()) return alert('Anket başlığı gerekli.');
    if (!list.length) return alert('En az bir soru ekle.');
    if (list.some(q => q.kind === 'choice' && q.options.length < 2)) return alert('Çoktan seçmeli sorularda en az 2 seçenek gerekli.');
    run(async () => { await act('survey', { id, title, description, questions: list }); go('/anketler'); });
  };

  return (
    <>
      <div className="bk"><button className="g" onClick={() => go('/anketler')}>← Vazgeç</button></div>
      <div className="card" style={cc('--c3')}>
        <h2>Yeni anket oluştur</h2>
        <p className="meta">{state.me.official ? 'Onaylı hesabınla açtığın anket “Resmî” olarak işaretlenir.' : 'Açtığın anket “Topluluk anketi” olarak yayınlanır; onaylı üniversite ve yöneticiler sonuçları araştırma verisi olarak kullanabilir.'}</p>
        <label htmlFor="st">Başlık</label>
        <input id="st" maxLength={120} placeholder="Örn: Uyku düzeni ve sınav kaygısı" value={title} onChange={e => setTitle(e.target.value)} />
        <label htmlFor="sd">Açıklama</label>
        <input id="sd" maxLength={200} placeholder="Anketin amacı (isteğe bağlı)" value={description} onChange={e => setDescription(e.target.value)} />
      </div>
      {questions.map((q, i) => (
        <div key={i} className="card plain">
          <div className="meta">Soru {i + 1}</div>
          <input placeholder="Soru metni" maxLength={200} value={q.text} onChange={e => edit(i, { text: e.target.value })} />
          <select aria-label="Soru türü" value={q.kind} onChange={e => edit(i, { kind: e.target.value as Question['kind'] })}><option value="scale">1–5 ölçek</option><option value="choice">Çoktan seçmeli</option><option value="text">Açık uçlu yanıt</option></select>
          {q.kind === 'choice' && <input placeholder="Seçenekleri virgülle ayır: Evet, Hayır, Bazen" maxLength={500} value={q.options} onChange={e => edit(i, { options: e.target.value })} />}
          {questions.length > 1 && <button className="g" onClick={() => setQuestions(questions.filter((_, x) => x !== i))}>Soruyu kaldır</button>}
        </div>
      ))}
      <div className="row">
        {questions.length < 10 && <button className="g" onClick={() => setQuestions([...questions, emptyQuestion])}>+ Soru ekle</button>}
        <button className="p" disabled={busy} onClick={publish}>{busy ? 'Yayınlanıyor…' : 'Anketi yayınla'}</button>
      </div>
    </>
  );
}

export function SurveyPage({ id }: { id: string }) {
  const { state, act, go } = useApp();
  const { busy, run } = useBusy();
  const [tab, setTab] = useState<'ans' | 'res'>('ans');
  const survey = state.surveys.find(s => s.id === id);
  const official = state.me.official;
  if (!survey) return <><div className="bk"><button className="g" onClick={() => go('/anketler')}>← Anketlere dön</button></div><div className="card">Bu anket bulunamadı veya silinmiş.</div></>;

  return (
    <>
      <div className="bk">
        <button className="g" onClick={() => go('/anketler')}>← Anketlere dön</button>
        {official && <><button className={'g' + (tab === 'ans' ? ' on' : '')} onClick={() => setTab('ans')}>Yanıtla</button><button className={'g' + (tab === 'res' ? ' on' : '')} onClick={() => setTab('res')}>📈 Sonuçlar ({survey.responses})</button></>}
      </div>
      <div className="card" style={color(survey)}>
        {kindTag(survey)}
        <h2 style={{ marginTop: 8 }}>{survey.title}</h2>
        {survey.description && <p className="meta">{survey.description}</p>}
        <div className="meta">{survey.questions.length} soru · {survey.responses} yanıt · {survey.author}</div>
      </div>
      {official && tab === 'res' ? <Results survey={survey} />
        : survey.answered ? <div className="card" style={cc('--c5')}><h3>✅ Teşekkürler, yanıtın kaydedildi!</h3><p className="meta">{official ? 'Sonuçları üstteki “Sonuçlar” sekmesinde görebilirsin.' : 'Ayrıntılı sonuçları yalnızca onaylı üniversite ve yöneticiler görür.'}</p></div>
        : !state.profile ? <NeedProfile />
        : <AnswerForm survey={survey} />}
      {survey.canDelete && <div style={{ marginTop: 16 }}><button className="g" disabled={busy} onClick={() => confirm('Anket ve tüm yanıtları silinsin mi?') && run(async () => { await act('delete-survey', { id }); go('/anketler'); })}>Anketi sil</button></div>}
    </>
  );
}

function AnswerForm({ survey }: { survey: Survey }) {
  const { act } = useApp();
  const { busy, run } = useBusy();
  const [answers, setAnswers] = useState(() => survey.questions.map(() => ''));
  const set = (index: number, value: string) => setAnswers(answers.map((a, i) => i === index ? value : a));
  const send = () => answers.some(a => a.trim()) ? run(() => act('response', { surveyId: survey.id, answers })) : alert('En az bir soruyu yanıtla.');
  return (
    <>
      {survey.questions.map((q, i) => (
        <div key={i} className="card plain">
          <div className="meta">Soru {i + 1} / {survey.questions.length}</div>
          <h3>{q.text}</h3>
          {q.kind === 'text'
            ? <textarea rows={3} maxLength={1000} placeholder="Yanıtını yaz…" aria-label={q.text} value={answers[i]} onChange={e => set(i, e.target.value)} />
            : <div className="opts">{(q.kind === 'scale' ? SCALE : q.options).map(o => <button key={o} className={'g opt' + (answers[i] === o ? ' on' : '')} aria-pressed={answers[i] === o} onClick={() => set(i, o)}>{o}</button>)}</div>}
          {q.kind === 'scale' && <div className="meta" style={{ marginTop: 6 }}>1 = en düşük · 5 = en yüksek</div>}
        </div>
      ))}
      <button className="p" disabled={busy} onClick={send}>{busy ? 'Gönderiliyor…' : 'Yanıtı gönder'}</button>
    </>
  );
}

const csvCell = (value: string | number) => '"' + String(value).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"';

function Results({ survey }: { survey: Survey }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [error, setError] = useState('');
  const [csvOpen, setCsvOpen] = useState(false);
  useEffect(() => {
    let active = true;
    api<SurveyResults>('data/results?id=' + survey.id).then(r => active && setRows(r.answers), e => active && setError(e.message));
    return () => { active = false; };
  }, [survey.id, survey.responses]);
  if (error) return <div className="card plain">{error}</div>;
  if (!rows) return <p className="meta">Yükleniyor…</p>;
  if (!rows.length) return <div className="card plain">Henüz yanıt yok.</div>;

  const csv = [['Yanıt no', ...survey.questions.map(q => q.text)], ...rows.map((r, n) => [n + 1, ...r])].map(line => line.map(csvCell).join(',')).join('\n');
  return (
    <>
      {survey.questions.map((q, i) => {
        const given = rows.map(r => r[i]).filter(Boolean);
        const labels = q.kind === 'scale' ? SCALE : q.options;
        return (
          <div key={i} className="card plain">
            <div className="meta">Soru {i + 1}</div>
            <h3>{q.text}</h3>
            {q.kind === 'text'
              ? <><div className="meta">{given.length} yanıt</div>{given.map((v, n) => <div key={n} className="cm">{v}</div>)}</>
              : <Chart type="bar" labels={labels} values={labels.map(l => given.filter(v => v === l).length)} unit="kişi" />}
            {q.kind === 'scale' && given.length > 0 && <p className="meta">Ortalama: {(given.reduce((sum, v) => sum + Number(v), 0) / given.length).toFixed(2)} · {given.length} yanıt</p>}
          </div>
        );
      })}
      <div className="card plain">
        <h3>Veriyi dışa aktar</h3>
        <p className="meta">Anonim yanıtlar CSV biçiminde; kopyalayıp Excel’e yapıştırabilirsin.</p>
        <button className="g" onClick={() => { setCsvOpen(true); navigator.clipboard?.writeText(csv).catch(() => {}); }}>CSV göster / kopyala</button>
        {csvOpen && <textarea rows={6} readOnly value={csv} style={{ marginTop: 12 }} />}
      </div>
    </>
  );
}
