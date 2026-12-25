// Everything that decides how Street LOOKS and nothing that decides how it plays. An artist's plate is met by changing this file and the shapes in tools/sculpt/shapes.mjs.
// Colours are linear light (0..1 and up), not screen colours. rgb('#...') turns a screen colour into light.
export const rgb = (h, k = 1) => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return k * (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); });
export const LOOK = {
  sky: { zenith: rgb('#0c1a3d', 0.9), horizon: rgb('#35548a', 0.8), glow: rgb('#8a6a5a', 0.10), stars: 1.0, cloud: 0.55 },
  moon: { dir: [-0.40, 0.80, 0.46], colour: rgb('#9fbcf0', 1.5) },
  shade: { up: rgb('#4a72bd', 0.85), down: rgb('#2b3f66', 0.40) },     // light from the sky, light from the ground
  lamp: { colour: rgb('#ffb86e'), light: 42, globe: 11 },
  beam: { colour: rgb('#fff2dc'), light: 2200, lens: 22, rings: 0.10, spill: 0.004, bounce: 0.055 },
  line: { colour: rgb('#ffc873'), core: 18, light: 0.80, tame: 0.32 },
  tide: { hide: rgb('#1a2434'), quill: rgb('#2a3950'), rime: rgb('#d3e4fb', 0.55), eye: rgb('#a8dcff'), eyeDark: 0.75, eyeLit: 9, hot: rgb('#ffd9a0', 5) },
  you: { cloth: rgb('#2b3550'), trim: rgb('#1d2333'), felt: rgb('#232a3d'), leather: rgb('#5a3a22'), brass: rgb('#c08a3e'), iron: rgb('#30343c'), skin: rgb('#b98568'), scarf: rgb('#c4431f'), rim: 0.6 },
  fog: { colour: rgb('#3a5a92', 0.55), thick: 0.0075, low: 0.026, height: 5.0, beam: 0.050, lamp: 0.20, glow: 0.62, reach: 60 },
  stone: { cobble: rgb('#6f7178'), slab: rgb('#8b8982'), wet: 0.55, mirror: 1.0, rime: rgb('#c9dcf5') },
  walls: ['#c98a45', '#b5623c', '#d3a35a', '#a8503a', '#c9b08a', '#b98f6a', '#8f4a38', '#cdb79a', '#bf7a4d', '#a99a86', '#d0a77a', '#7f8a86'].map(h => rgb(h)), trim: rgb('#a79d8c'), plinth: rgb('#5f5d5a'),
  roofs: { tile: rgb('#5a3024'), black: rgb('#1c1f26'), copper: rgb('#4f8f7c') }, frames: ['#3b2a20', '#5c2f22', '#c9c1b0', '#2f4038', '#6b4a2c'].map(h => rgb(h)), door: ['#2c4038', '#4a2618', '#3a2c22', '#23324a'].map(h => rgb(h)),
  window: { warm: [rgb('#ffb45e'), rgb('#ffc98a'), rgb('#ff9a48'), rgb('#ffe0b0')], light: 1.9, share: 0.62, candles: 0.30 },
  snow: { flakes: 3200, size: 0.0105 },
  finish: { exposure: 1.32, bloom: 0.075, vignette: 0.34, grain: 0.022, warm: [1.03, 1.0, 0.97], cool: [0.94, 1.0, 1.09], saturation: 1.06 },
  camera: { back: 5.2, pourBack: 4.5, up: 3.05, look: 1.15, ahead: 5.0, side: 0.50, fov: 52, pourFov: 46, dashFov: 12, follow: 0.045, pressUp: 0.9, pressBack: 0.9, air: 0.62, least: 3.3, rise: 0.42, shake: 1 },
};
