export function Brand({ white = false }: { white?: boolean }) {
  const [a, b, c, z] = white ? ['#fff', '#ffe3a3', '#ffd166', 34] as const : ['#ff8a65', '#14a098', '#f5b82e', 26] as const;
  return (
    <>
      <svg width={z * 1.25} height={z} viewBox="0 0 64 52" style={{ verticalAlign: -6 }} aria-hidden="true">
        <circle cx="20" cy="11" r="8" fill={a} /><circle cx="44" cy="11" r="8" fill={b} />
        <path d="M8 50V31a12 12 0 0 1 12-12a12 12 0 0 1 12 12v19z" fill={a} />
        <path d="M32 50V31a12 12 0 0 1 12-12a12 12 0 0 1 12 12v19z" fill={b} />
        <path d="M25 33q7 7 14 0" stroke={c} strokeWidth="5" fill="none" strokeLinecap="round" />
      </svg>{' '}Yanyana
    </>
  );
}
