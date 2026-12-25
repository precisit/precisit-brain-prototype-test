// Everything you'd want to turn in the picture: light, air, the giant's coat, what lies under it, the finish. Nothing here changes how it plays.
// Colours are light as the shaders see it (linear), plain numbers.
export const AIR = { sunPower:20, rayleigh:1, mie:.75, mieG:.78, mieHeight:1.1, lowHaze:2.7 };
export const LIGHT = {
  sun: [58, 21],             // degrees   round from the giant's back (0 = straight on its back, 90 = its right side), height above the horizon
  exposure: .60, tint: [.96, .995, 1.05], clouds: .5,
  bounce: .62,               //           light thrown up from the sea of mist
};
export const MIST = { top: 1.5, thick: 9, dense: .034, billow: 10, haze: .00030, glow: .42 };   // m, m, 1/m, m, 1/m   height of the sea of mist, how softly it ends, how dense, how high it billows, the thin haze above it
export const COAT = {        // what has grown on it
  deep: [.012, .016, .008], moss: [.050, .064, .025], tip: [.126, .138, .058], sage: [.088, .106, .070], rust: [.115, .066, .028], lichen: [.33, .35, .28],
  thick: .80, thin: .34,     // m
  through: .60,              //   light that shines through leaves and moss
};
export const UNDER = {       // what comes to light when it is washed
  pearl: [.66, .53, .42], shade: [.56, .27, .22], line: [1.0, .66, .28], deep: [.10, .25, .30],
  play: .80,                 //   how much the colour turns with the angle, as in a shell
  hue: [.00, .16, .34],      //   which colours it turns through (red, green, blue: where each one peaks)
  glow: [1.0, .43, .13], shine: 1.0,   // the light inside, and how strong it is
  ember: .16,                //   how much of it one always sees, also in the shade
  eye: [1.0, .62, .16], pupil: [.03, .015, .01],
  seep: 2.6,                 //   how much of it wells up through the moss with each breath
  gloss: .15,                //   roughness when wet
};
export const WATER = { colour: [.80, .93, 1.0], mist: .55 };
export const WORKER = { coat: [.86, .46, .018], coat2: [.93, .62, .06], trousers: [.055, .070, .078], accent: [.92, .90, .82], boot: [.045, .050, .055], glove: [.10, .055, .03], helmet: [.90, .88, .82], band: [.80, .13, .04], brass: [.80, .52, .20], hair: [.10, .035, .014], skin: [.62, .34, .23], strap: [.13, .15, .16] };
export const FINISH = { bloom: .036, blur: .36, grain: .012, vignette: .22, contrast: .78, black: .022, saturation: 1.10, rays: .45 };
