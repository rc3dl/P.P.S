/* Cascada de seda · shader de fragmento (WebGL1, sin dependencias).
   Un solo triángulo a pantalla completa. Todo el cálculo es analítico por píxel:
   seis cintas (marino y oro) con pliegues derivados, brillo satinado, sombra entre capas,
   líneas de luz, polvo dorado y bokeh. Sin texturas, sin bucles de más de 7 pasos. */

export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;      // píxeles del búfer
uniform float uTime;    // segundos (envuelto en JS)
uniform vec2 uPtr;      // puntero suavizado, -1..1
uniform float uReveal;  // 0..1: entrada de las cintas
uniform vec4 uView;     // x: píxeles por unidad, y: desplazamiento x, z: desplazamiento y, w: unidad por píxel
uniform float uDust;    // 0..1: cantidad de polvo y bokeh (calidad)

const vec3 GOLD_D = vec3(0.17, 0.095, 0.015);
const vec3 GOLD_M = vec3(0.74, 0.50, 0.11);
const vec3 GOLD_B = vec3(1.00, 0.88, 0.50);
const vec3 NAVY_D = vec3(0.006, 0.011, 0.050);
const vec3 NAVY_M = vec3(0.040, 0.064, 0.185);
const vec3 NAVY_B = vec3(0.200, 0.265, 0.520);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 ramp(float s, vec3 d, vec3 m, vec3 b) {
  vec3 c = mix(d, m, smoothstep(0.05, 0.55, s));
  return mix(c, b, smoothstep(0.55, 1.0, s));
}

/* Eje de la cinta: lo comparten el trazo y el polvo. */
float centre(float x, float y0, float slope, float amp, float k, float ph, float amp2, float k2, float ph2) {
  return y0 + slope * x + amp * sin(k * x + ph) + amp2 * sin(k2 * x + ph2);
}

/* Una cinta de seda. Devuelve color (rgb) y cobertura (a). 'shade' es la sombra que proyecta
   sobre lo que hay detrás; 'glow' la luz de sus hilos dorados. */
vec4 ribbon(vec2 p, float y0, float slope, float amp, float k, float ph, float amp2, float k2, float ph2,
            float w, float wmod, float gold, float t, vec2 L2, out float shade, out float glow) {
  float cy = centre(p.x, y0, slope, amp, k, ph, amp2, k2, ph2);
  float h = w * (1.0 + wmod * sin(p.x * k * 0.85 + ph * 1.7 + 1.3));
  h = max(h, w * 0.28);
  float dy = p.y - cy;
  float v = dy / h;
  float e = (1.0 - abs(v)) * h;           // distancia al borde, en unidades
  float aa = uView.w * 1.4;
  float a = smoothstep(0.0, aa, e);

  // Sombra proyectada: más ancha, desplazada hacia abajo, muy suave.
  float sv = (dy + h * 0.30) / (h * 1.55);
  shade = (1.0 - smoothstep(0.55, 1.0, abs(sv))) * 0.62;

  // Fuera de la cinta no hay iluminación que calcular: solo su sombra (la mayor parte de los píxeles de cada capa).
  if (a <= 0.0) { glow = 0.0; return vec4(0.0); }

  // Pliegues: tres frecuencias longitudinales. Derivadas analíticas.
  float a1 = v * 2.2 + p.x * k * 0.6 + ph * 2.0 + t * 0.30;
  float a2 = v * 7.0 - p.x * k * 0.9 + ph2 + t * 0.45;
  float a3 = v * 15.0 + p.x * 2.0 - t * 0.20 + ph;
  float dv = 1.10 * cos(a1) + 1.26 * cos(a2) + 0.75 * cos(a3) - v * 1.5;
  float dx = 0.66 * k * cos(a1) * 0.5 - 0.16 * k * cos(a2) + 0.10 * cos(a3);
  vec3 N = normalize(vec3(-dx * 0.55, -dv * 0.34, 1.0));

  vec3 Ld = normalize(vec3(-0.42 + L2.x, 0.58 + L2.y, 0.70));
  vec3 H = normalize(Ld + vec3(0.0, 0.0, 1.0));
  float nl = dot(N, Ld) * 0.5 + 0.5;
  float s = nl * nl * 1.05 - 0.10;
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, 46.0) * 1.15 + pow(nh, 9.0) * 0.07;
  // Oscurece las crestas más cerradas (hondonadas entre pliegues).
  float crease = smoothstep(0.35, 1.0, -cos(a2)) * smoothstep(0.2, 0.9, 0.5 + 0.5 * cos(a1 + 1.0));
  s -= crease * 0.18;

  vec3 col = gold > 0.5 ? ramp(s, GOLD_D, GOLD_M, GOLD_B) : ramp(s, NAVY_D, NAVY_M, NAVY_B);
  vec3 specCol = gold > 0.5 ? vec3(1.0, 0.93, 0.62) : vec3(0.50, 0.60, 0.95);
  col += spec * specCol * (gold > 0.5 ? 0.85 : 0.32);

  // Filo del borde: oro cálido en el marino, luz pálida en el oro.
  float rim = exp(-max(e, 0.0) / 0.0045) * a * (0.45 + 0.55 * smoothstep(-0.2, 0.9, sin(p.x * 2.1 + ph * 3.0 + t * 0.25)));
  col += rim * (gold > 0.5 ? vec3(1.0, 0.92, 0.65) * 0.65 : vec3(0.95, 0.66, 0.2) * 0.55);

  // Hilos de luz que corren dentro de la cinta.
  float vl1 = 0.58 + 0.14 * sin(p.x * 3.1 + ph + t * 0.35);
  float vl2 = -0.18 + 0.10 * sin(p.x * 4.3 - ph2 - t * 0.28);
  float d1 = (v - vl1) * h;
  float d2 = (v - vl2) * h;
  float m1 = 0.55 + 0.45 * sin(p.x * 2.6 + ph * 2.0 - t * 0.2);
  float m2 = 0.45 + 0.55 * sin(p.x * 3.4 + ph2 * 1.3 + t * 0.17);
  glow = (exp(-d1 * d1 / 0.00006) * m1 + exp(-d2 * d2 / 0.00004) * m2 * 0.7) * smoothstep(0.0, 0.01, e);
  glow += (exp(-d1 * d1 / 0.0016) * m1 * 0.10 + exp(-d2 * d2 / 0.0020) * m2 * 0.08) * a;
  if (gold < 0.5) glow *= 0.55;

  return vec4(col, a);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - 0.5 * uRes) / uView.x + uView.yz;
  float t = uTime;
  float R = uReveal;
  float slide = (1.0 - R) * (1.0 - R);

  // Fondo: azul negruzco con un velo cálido hacia el centro del tejido.
  vec2 q = (frag / uRes) - vec2(0.5, 0.46);
  float vig = 1.0 - smoothstep(0.15, 1.05, length(q * vec2(1.0, 1.15)));
  vec3 col = mix(vec3(0.006, 0.010, 0.034), vec3(0.040, 0.060, 0.150), vig);
  col += vec3(0.20, 0.13, 0.03) * 0.10 * exp(-dot(p - vec2(0.15, -0.02), p - vec2(0.15, -0.02)) / 0.35) * R;

  float sh; float gl; vec4 r; vec2 pp;
  vec2 L2 = uPtr * vec2(0.22, 0.16);
  float goldCy = 0.0;

  // Seis cintas, de la más lejana a la más cercana. Un solo cuerpo de código en bucle:
  // el compilador procesa una función de cinta en vez de seis copias (compilación ≈ 4× más corta).
  for (int i = 0; i < 6; i++) {
    vec4 A; vec4 B; vec4 C; vec4 D; vec3 gc;
    if (i == 0)      { A = vec4( 0.50, 0.06, 0.07, 2.2); B = vec4(1.1, 0.025, 5.1, 0.4); C = vec4(0.150, 0.35, 0.0, 0.55); D = vec4(0.010, 0.006, 0.35, 0.50); gc = vec3(0.90, 0.62, 0.20); }
    else if (i == 1) { A = vec4( 0.17, 0.26, 0.11, 2.5); B = vec4(0.2, 0.035, 6.3, 1.7); C = vec4(0.200, 0.42, 0.0, 0.75); D = vec4(0.018, 0.010, 0.50, 0.55); gc = vec3(0.95, 0.66, 0.22); }
    else if (i == 2) { A = vec4(-0.17, 0.36, 0.12, 2.7); B = vec4(0.9, 0.045, 6.9, 2.4); C = vec4(0.150, 0.50, 1.0, 1.00); D = vec4(0.030, 0.016, 0.62, 0.75); gc = vec3(1.00, 0.86, 0.50); }
    else if (i == 3) { A = vec4(-0.34, 0.24, 0.10, 2.4); B = vec4(3.0, 0.035, 6.0, 0.8); C = vec4(0.160, 0.38, 0.0, 1.25); D = vec4(0.044, 0.022, 0.70, 0.60); gc = vec3(1.00, 0.72, 0.28); }
    else if (i == 4) { A = vec4(-0.33, 0.26, 0.09, 3.2); B = vec4(2.1, 0.030, 7.7, 1.2); C = vec4(0.040, 0.55, 1.0, 1.45); D = vec4(0.058, 0.030, 0.55, 0.60); gc = vec3(1.00, 0.88, 0.55); }
    else             { A = vec4(-0.62, 0.12, 0.07, 2.0); B = vec4(0.5, 0.025, 5.5, 2.8); C = vec4(0.150, 0.30, 0.0, 1.60); D = vec4(0.070, 0.036, 0.50, 0.45); gc = vec3(0.95, 0.66, 0.22); }
    pp = p + vec2(slide * C.w - uPtr.x * D.x, -uPtr.y * D.y);
    r = ribbon(pp, A.x, A.y, A.z, A.w, B.x, B.y, B.z, B.w, C.x, C.y, C.z, t, L2, sh, gl);
    col *= 1.0 - sh * D.z;
    col = mix(col, r.rgb, r.a * R);
    col += gl * gc * D.w * R;
    if (i == 2) goldCy = centre(pp.x, A.x, A.y, A.z, A.w, B.x, B.y, B.z, B.w);
  }

  // Polvo dorado: se concentra alrededor del tramo central del oro y sube despacio.
  float dy = p.y - (goldCy + 0.11);
  float zone = exp(-dy * dy / 0.020) * smoothstep(-0.95, -0.05, p.x) * (1.0 - 0.45 * smoothstep(0.4, 1.0, p.x));
  float dust = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float cells = fi < 0.5 ? 64.0 : 30.0;
    vec2 g = (p + vec2(0.0, t * (0.004 + 0.003 * fi))) * cells + fi * 17.3;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h1 = hash(id);
    float h2 = hash(id + 7.7);
    vec2 off = (vec2(h1, h2) - 0.5) * 0.62;
    float d = length(f - off);
    float rad = mix(0.05, 0.16, h2 * h2) * (1.0 + fi * 0.4);
    rad = max(rad, uView.w * cells * 0.8);
    float on = step(h1, zone * (0.42 - 0.18 * fi) * uDust + 0.012 * uDust);
    float tw = 0.55 + 0.45 * sin(t * (1.4 + h2 * 2.2) + h1 * 40.0);
    dust += on * (1.0 - smoothstep(rad * 0.25, rad, d)) * tw * (fi < 0.5 ? 1.0 : 0.8);
  }
  col += vec3(1.0, 0.84, 0.46) * dust * 0.95 * R;

  // Bokeh: discos suaves, muy tenues, que derivan.
  float bk = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec2 c = vec2(hash(vec2(fi, 1.3)) * 1.7 - 0.85, hash(vec2(fi, 2.9)) * 0.95 - 0.40);
    c += 0.025 * vec2(sin(t * 0.16 + fi * 2.1), cos(t * 0.13 + fi * 1.7));
    float rr = 0.016 + 0.024 * hash(vec2(fi, 4.1));
    float d = length(p - c);
    bk += (1.0 - smoothstep(rr * 0.72, rr, d)) * (0.045 + 0.05 * smoothstep(rr * 0.7, rr, d)) * (0.5 + 0.5 * hash(vec2(fi, 5.5)));
  }
  col += vec3(0.95, 0.72, 0.30) * bk * uDust * R;

  // Viñeta final y grano: evita bandas en los degradados oscuros.
  col *= mix(0.78, 1.0, vig);
  col += (hash(frag + fract(t) * 91.0) - 0.5) / 120.0;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
