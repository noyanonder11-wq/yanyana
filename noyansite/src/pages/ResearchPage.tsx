import { useState } from 'react';
import { Chart, type ChartType } from '../components/Chart';
import { useApp, useBusy } from '../lib/context';
import { cc } from '../lib/format';

const CHARTS: [ChartType, string][] = [['bar', 'Çubuk'], ['line', 'Çizgi'], ['pie', 'Pasta'], ['donut', 'Halka']];

export function ResearchPage() {
  const { state, act } = useApp();
  const { busy, run } = useBusy();
  const [selected, setSelected] = useState('');
  const [type, setType] = useState<ChartType>('bar');
  const study = state.studies.find(s => s.id === selected) || state.studies[0];
  return (
    <>
      <div className="hero"><h1>Araştırma bulguları 📊</h1><p>Anlaşmalı üniversitelerin anonim analiz sonuçları. Çalışmayı ve grafik türünü sen seç.</p></div>
      <div className="card" style={cc('--c4')}><b>{state.contributions} </b>paylaşım, sahibinin izniyle anonim araştırmaya katkı veriyor.</div>
      {!study ? <p className="meta">Henüz yayınlanmış bir araştırma sonucu yok.</p> : (
        <div className="card plain">
          <label htmlFor="study">Araştırma seç</label>
          <select id="study" value={study.id} onChange={e => setSelected(e.target.value)}>{state.studies.map(s => <option key={s.id} value={s.id}>{[s.title, s.university].filter(Boolean).join(' – ')}</option>)}</select>
          <label>Grafik türü</label>
          <div className="chips">{CHARTS.map(([key, label]) => <button key={key} className={'g' + (type === key ? ' on' : '')} onClick={() => setType(key)}>{label}</button>)}</div>
          <h2>{study.title}</h2>
          <div className="meta">{study.university}</div>
          <p className="body">{study.summary}</p>
          <Chart type={type} labels={study.labels} values={study.values} unit={study.unit} />
          {state.me.admin && <button className="g" disabled={busy} onClick={() => confirm('Bu araştırma silinsin mi?') && run(() => act('delete-study', { id: study.id }))}>Bu araştırmayı sil</button>}
        </div>
      )}
      {state.me.admin && <><Approvals /><StudyForm /></>}
    </>
  );
}

function Approvals() {
  const { state, act } = useApp();
  const { busy, run } = useBusy();
  return (
    <div className="card" style={cc('--c2')}>
      <h3>🔐 Onay bekleyen üniversite / yönetici hesapları</h3>
      {!state.pending.length && <p className="meta">Bekleyen talep yok.</p>}
      {state.pending.map(r => (
        <div key={r.id} className="row" style={{ margin: '8px 0' }}>
          <span>{r.nick} – {r.role}</span>
          <button className="g" disabled={busy} onClick={() => run(() => act('approve', { id: r.id, role: r.role, ok: true }))}>Onayla</button>
          <button className="g" disabled={busy} onClick={() => run(() => act('approve', { id: r.id, role: r.role, ok: false }))}>Reddet</button>
        </div>
      ))}
    </div>
  );
}

const EMPTY = { title: '', university: '', summary: '', unit: '', data: '' };
function StudyForm() {
  const { act } = useApp();
  const { busy, run } = useBusy();
  const [id, setId] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(EMPTY);
  const bind = (key: keyof typeof EMPTY) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  const publish = () => {
    const rows = form.data.split('\n').map(line => {
      const at = line.lastIndexOf(':');
      return { label: line.slice(0, at).trim(), value: parseFloat(line.slice(at + 1).trim().replace(',', '.')), ok: at > 0 };
    }).filter(row => row.ok && row.label && Number.isFinite(row.value));
    if (!form.title.trim() || rows.length < 2) return alert('Başlık ve en az 2 geçerli veri satırı gerekli.');
    run(async () => {
      await act('study', { id, title: form.title, university: form.university, summary: form.summary, unit: form.unit, labels: rows.map(r => r.label), values: rows.map(r => r.value) });
      setForm(EMPTY);
      setId(crypto.randomUUID());
    });
  };
  return (
    <div className="card" style={cc('--c3')}>
      <h3>➕ Araştırma sonucu ekle (yalnızca yönetici)</h3>
      <input placeholder="Araştırma başlığı" maxLength={150} {...bind('title')} />
      <input placeholder="Üniversite / kurum" maxLength={150} {...bind('university')} />
      <textarea rows={3} placeholder="Kısa özet ve yöntem" maxLength={3000} {...bind('summary')} />
      <input placeholder="Birim (örn: %, puan, saat)" maxLength={20} {...bind('unit')} />
      <textarea rows={5} placeholder={'Her satıra bir veri: etiket: değer\nÖrn:\nBaşlangıç: 60\n8. hafta: 39'} {...bind('data')} />
      <button className="p" disabled={busy} onClick={publish}>Yayınla</button>
    </div>
  );
}
