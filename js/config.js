/**
 * Central configuration and dark subterranean fungal-grove theme palette.
 */
export const CONFIG = {
  title: 'Mycelium Alembic',
  theme: {
    abyss: '#070a09',
    cavernInner: '#101a16',
    cavernOuter: '#060908',
    gridLine: 'rgba(61, 214, 181, 0.045)',
    sporeGlow: 'rgba(61, 214, 181, 0.16)',
    amberGlow: 'rgba(217, 155, 67, 0.12)',
    textMuted: '#7a9188',
  },
  canvas: {
    gridSpacing: 48,
    maxDpr: 2,
  },
  vapors: {
    ether: { label: 'Spore Ether', color: '#3dd6b5', compatibleWith: ['ether', 'mist'] },
    mist: { label: 'Grove Mist', color: '#5ec2f0', compatibleWith: ['ether', 'mist'] },
    amber: { label: 'Resin Fume', color: '#d99b43', compatibleWith: ['amber'] },
  },
};
