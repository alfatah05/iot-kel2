/** Rp550 · Rp1,5rb · Rp2,3jt. Desimal dipotong (tidak dibulatkan ke atas). */
export function rupiahSingkat(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  if (v < 1000) return `Rp${v}`;
  const [bagi, unit] = v >= 1_000_000 ? [1_000_000, 'jt'] : [1000, 'rb'];
  const satuDesimal = Math.floor(v / (bagi / 10)) / 10;
  return `Rp${satuDesimal.toLocaleString('id-ID')}${unit}`;
}
