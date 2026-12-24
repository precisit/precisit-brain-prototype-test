// Everything you'd want to turn in the picture: light, air, snow, finish. Plain numbers, plain names.
// Each run is a little later than the one before: the day ends while you ski. `sun`: [degrees from north, degrees above the horizon].
// `key` and `keyLight`: another lamp than the sun (the moon). `glow`: extra light from the sky (the aurora).
export const LIGHTS = {
  gold:   { sun:[262, 8.6], power:1, haze:1.0, exposure:1.34, tint:[.885,.985,1.15], clouds:.55, fog:.75, halo:.6, wind:1.0, stars:0, aurora:0, lamps:.35 },
  ember:  { sun:[283, 2.4], power:1.5, haze:1.1, exposure:1.75, tint:[.92,.98,1.12], clouds:.95, fog:.9, halo:.25, wind:.7, stars:0, aurora:0, lamps:.8 },
  aurora: { sun:[322, -4.6], power:2.9, haze:.35, exposure:2.15, contrast:.95, tint:[1,1,1], key:[228, 21], keyLight:[1.25,1.75,2.70], glow:[.012,.035,.11], night:1, clouds:.0, fog:.7, halo:0, wind:.5, stars:1, aurora:1, lamps:1.8 },
  day:    { sun:[231, 17], power:1, haze:.8, exposure:1.0, tint:[.97,1,1.04], clouds:.4, fog:.55, halo:.5, wind:1.4, stars:0, aurora:0, lamps:.08 },
};
export const ORDER = ['gold','ember','aurora','day'];
export const AIR = { sunPower:20, rayleigh:1, mie:.55, mieG:.78, mieHeight:1.1, seaHaze:.9 };   // sea haze = thickening towards sea level
export const SNOW = {
  cord:.028, cordHeight:.0066, comb:1.0, swath:5.4,  // corduroy: metres between ridges (real combs: 2 to 4 cm, so a ski covers several), their height, how uneven the comb is (that is what you see far away), width of one pass of the groomer
  bump:1.0, sparkle:1.0, glow:1.0, blue:1.0,         // strength of small relief, of glitter, of light coming through, of blue in the shade
};
export const FINISH = { bloom:.055, bloomFrom:1.0, blur:.5, grain:.018, vignette:.22, contrast:.56, saturation:1.06 };
export const DETAIL = { leaf:16, quads:24, near:2.6, far:5.0, split:2600 };     // terrain: finest tile (m), squares per tile side, how far each fineness reaches (tiles), where the far picture begins (m)
