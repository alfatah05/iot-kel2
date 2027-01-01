/** kWh -> teks Wh, 1 desimal. */
export function fmtWh(kwh) {
  return ((Number(kwh) || 0) * 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 });
}
