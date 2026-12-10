import { useApp } from '../lib/context';

export function NeedProfile() {
  const { go } = useApp();
  return (
    <div className="card">
      <h2>Önce profilini oluştur</h2>
      <p>Paylaşım yapmak, yorum yazmak ve anketlere katılmak için profil gerekiyor.</p>
      <button className="p" onClick={() => go('/profil')}>Profil oluştur</button>
    </div>
  );
}
