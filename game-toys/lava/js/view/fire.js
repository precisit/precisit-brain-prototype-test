// The clock in the skin. Lava that has just met the air is 1140 degrees and blinding; its skin loses heat so fast that a piece ten seconds old gives a hundredth of the light, and after three minutes it is black, over the same molten rock.
// So brightness is age, and nothing else. Numbers: heat conduction with radiation from the surface, checked against radiometer readings of real sheet flows (700 degrees after 1 minute, 550 after 3, 450 after 5), then Planck's law in linear sRGB. See docs/LOOK-2.md.
export const FIRE = /* glsl */`
uniform float uFire;
// light given by skin that is \`a\` seconds old. The fit is of ln(light) against log10(age)
vec3 fireAt(float a){ float x = log(max(a,.04))*.4342945, L = -(1.77+x*(1.85+x*(.75+x*.15))); return uFire*exp(L)*vec3(1.,.150*exp(.20*L),.0022*exp(.45*L)); }
// How old is the skin at a spot? m = the share of the surface younger than 3, 20 and 150 seconds; rank 0..1 = this spot's place in the order in which the skin breaks; old = age of the oldest plates.
// Where the skin is pulled apart at rate e, a share e*t of it is younger than t seconds. That rule alone gives thin bright cracks in slow lava and thin dark threads in fast lava.
float skinAge(float rank, vec3 m, float old){ float a = 3.*rank/max(m.x,1e-4); if(rank>m.x) a = 3.*pow(6.67,(rank-m.x)/max(m.y-m.x,1e-4)); if(rank>m.y) a = 20.*pow(7.5,(rank-m.y)/max(m.z-m.y,1e-4)); if(rank>m.z) a = 150.*pow(max(old,151.)/150.,(rank-m.z)/max(1.-m.z,1e-4)); return a; }
// Skin does not give way evenly but in jerks: it holds, then tears open within a second and lies still again. So a whole strip is born at once, is equally bright all over, has a sharp edge, and dims together.
float jerks(float a, float t, float slow){ float u = t/slow, f = fract(u), g = 1.-pow(1.-min(f*3.5,1.),2.), x = a/slow-g, c = floor(x)+smoothstep(.0,.22,fract(x)); return slow*(f+max(c,step(0.,x)*smoothstep(0.,.22,x)))+.02; }
vec3 fireMean(vec3 m){ vec3 s = vec3(0.); for(int i=0;i<8;i++){ float n = (float(i)+.5)/8.; n *= n; s += fireAt(skinAge(n,m,900.))*(float(i)+.5)*2./8.; } return s/8.; } // light from a whole patch, for the far view and for all it shines on
`;
