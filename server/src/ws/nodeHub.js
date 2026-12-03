/**
 * @deprecated Stage 0 memakai HTTP polling (lihat src/http/nodeRoutes.js).
 * File ini dibiarkan kosong agar import lama tidak membingungkan; jangan dipakai.
 */
export function registerNodeHub() {
  throw new Error('WebSocket node hub removed — use POST /api/node/poll');
}
