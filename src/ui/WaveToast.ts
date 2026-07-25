export function waveToastMessage(wave: number, kind: 'prep' | 'clear' | 'boss'): string {
  if (kind === 'prep') return `WAVE ${wave} — PREP`;
  if (kind === 'boss') return wave === 5 ? 'THE STATIC APPROACHES' : 'THE CASCADE ANCHORS';
  return `WAVE ${wave} CLEAR`;
}
