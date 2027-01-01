/** Isi halaman Aktivitas: kontrol manual, simpan setelan, dan node online/offline. */
export const ACTIVITY_KINDS = ['manual', 'config_saved', 'came_online', 'went_offline'];

const jam = (s) => `${s.on}–${s.off}`;
const aktif = (s) => s.enabled !== false;

/** Bandingkan config lama & baru -> daftar perubahan yang mudah dibaca. */
export function configChanges(prev = {}, next = {}) {
  const out = [];
  if (Array.isArray(next.schedules)) {
    const lama = new Map((prev.schedules || []).map((s) => [s.id, s]));
    next.schedules.forEach((s, i) => {
      const o = lama.get(s.id);
      lama.delete(s.id);
      const nama = `Jadwal ${i + 1}`;
      if (!o) out.push(`${nama} ${jam(s)}${aktif(s) ? '' : ' (nonaktif)'}`);
      else {
        if (jam(o) !== jam(s)) out.push(`${nama} diubah ke ${jam(s)}`);
        if (aktif(o) !== aktif(s)) out.push(`${nama} ${aktif(s) ? 'diaktifkan' : 'dimatikan'}`);
      }
    });
    for (const s of lama.values()) out.push(`Jadwal ${jam(s)} dihapus`);
  }
  const fields = [
    ['watt', 'Daya', (v) => `${v} W`],
    ['hold', 'Tahan gerak', (v) => `${v} dtk`],
    ['brightness', 'Kecerahan', (v) => `${v}%`],
    ['fadeMs', 'Fade', (v) => (v ? `${v} ms` : 'mati')],
  ];
  for (const [key, label, fmt] of fields) {
    if (next[key] !== undefined && next[key] !== prev[key]) out.push(`${label} ${fmt(next[key])}`);
  }
  return out;
}

/** Perintah dari web -> data aktivitas, atau null kalau tidak ada yang berubah. */
export function manualEvent(cmd, dev, mode) {
  if (cmd.action === 'auto') return { type: 'auto' };
  // saklar bypass mengirim "set" dengan keadaan yang sama seperti sekarang
  if (dev && Boolean(dev.on) === cmd.on) return mode === 'manual' ? null : { type: 'bypass' };
  return { type: cmd.on ? 'on' : 'off' };
}

export function describe(kind, data, name) {
  if (kind === 'came_online') return { group: 'status', title: `${name} online`, detail: '' };
  if (kind === 'went_offline') return { group: 'status', title: `${name} offline`, detail: '' };
  if (kind === 'config_saved') {
    const list = data?.changes || [];
    return { group: 'config', title: `Setelan ${name} disimpan`, detail: list.join(', ') || 'Tanpa perubahan' };
  }
  const titles = {
    on: `${name} dinyalakan`,
    off: `${name} dimatikan`,
    auto: `${name} kembali ke mode otomatis`,
    bypass: `Bypass sensor ${name} diaktifkan`,
  };
  return { group: 'manual', title: titles[data?.type] || `${name} diubah manual`, detail: '' };
}
