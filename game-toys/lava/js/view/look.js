// Everything that decides how it looks: colours, lights, air, weather. Change it freely, nothing here touches how the machine or the earth behaves (that is ../sim/tuning.js).
// Colours are linear light, not screen colours. The artist's picture replaces this file first.
export const LOOK = {
  moon: { from: [-.40, .42, .80], colour: [.55, .70, 1.0], strength: .62, calm: 2.4 },   // calm = how much more of it one sees on the quiet hill, before there is fire. where it stands, seen from the hill (x = east is negative, y up, z = towards the sea)
  sky: { top: [.0022, .0042, .0098], horizon: [.0075, .0135, .024], ground: [.0020, .0023, .0034], stars: .6 },
  dawn: { from: [.86, .15, .30], colour: [1.0, .62, .36], strength: 5.0,                 // the sun: in the east, low
    first: { top: [.040, .046, .090], horizon: [.150, .100, .125], ground: [.024, .022, .028] }, sun: { top: [.17, .23, .34], horizon: [.80, .52, .38], ground: [.10, .088, .080] } },
  mountain: { colour: [1.0, .20, .03], strength: .0032, high: 230, shines: 1900000, cloud: 3.0, flash: 9 },                          // the glow behind you
  air: { haze: .00078, height: 110, low: .0009 },                                  // how thick the night is; low = mist over the sea
  lamp: { colour: [1.0, .80, .52], strength: 16, wide: .63, soft: .88, haze: .085 }, // the big lamps on the roof. wide, soft = cosines of the outer and inner edge
  back: { colour: [1.0, .70, .40], strength: 5.0 },                               // the small work lamp at the stern
  earth: {
    ash: [.040, .037, .034], ashDry: [.088, .081, .071], moss: [.050, .060, .034], // the skin of the hill
    pale: [.34, .31, .26], red: [.115, .044, .028], deep: [.050, .028, .024],     // pumice, the red earth under it, and the deepest
    rock: [.030, .031, .036], wet: .55,                                           // wet = how much darker freshly turned earth is
  },
  grass: { dry: [.235, .190, .100], green: [.074, .095, .040], heath: [.082, .062, .040] },
  machine: { hull: [.055, .115, .135], hullLow: [.24, .042, .026], house: [.44, .41, .34], steel: [.17, .17, .175], dark: [.022, .022, .025], blade: [.30, .29, .27], brass: [.52, .30, .09], window: [1.0, .56, .20] },
  sea: { colour: [.004, .010, .018] },
  town: { light: [1.0, .50, .16], strength: 2.6 },
  lava: { crust: [.030, .029, .031], strength: 21, throws: 13 },                              // strength = how far beyond white the freshest lava is. The colours follow from its heat (fire.js). throws = how much stronger its light falls on dark ground than it should: the eye opens up beside it
  fume: { thick: .0085, high: 6, reach: 170 },                                      // the thin smoke over the lava: how thick, how high (m), how far off it is drawn
  eye: { least: .36, most: 4.8, grey: .092, quick: 1.6, slow: .5 },                   // how far the eye opens in the dark and closes in front of fire, and how many times a second it follows (closing, opening)
  picture: { exposure: 1.18, bloom: .10, vignette: .42, grain: .018, saturation: 1.05 },
};
