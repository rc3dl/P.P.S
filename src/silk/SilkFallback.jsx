/* Alternativa sin WebGL: la misma cascada dibujada con SVG y degradados, estática.
   Se pinta en código (sin imagen), pesa unos centenares de bytes y no cuesta nada en CPU. */
export default function SilkFallback() {
  return (
    <svg className="silk-fallback" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sf-navy" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#050a22" />
          <stop offset="0.45" stopColor="#14225a" />
          <stop offset="0.7" stopColor="#0a1538" />
          <stop offset="1" stopColor="#1d2f72" />
        </linearGradient>
        <linearGradient id="sf-gold" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4309" />
          <stop offset="0.22" stopColor="#c9962b" />
          <stop offset="0.38" stopColor="#ffe9a3" />
          <stop offset="0.52" stopColor="#c58f22" />
          <stop offset="0.75" stopColor="#f3cf72" />
          <stop offset="1" stopColor="#8b5a0c" />
        </linearGradient>
        <linearGradient id="sf-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe9a3" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffe9a3" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffe9a3" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sf-haze" cx="0.55" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#c9962b" stopOpacity="0.22" />
          <stop offset="1" stopColor="#c9962b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sf-haze)" />
      <path fill="url(#sf-navy)" d="M-20 250C260 80 560 230 820 410 640 470 300 390-20 480Z" />
      <path fill="url(#sf-navy)" opacity="0.8" d="M900 0C1100 40 1300 20 1640 0V150C1380 190 1150 150 900 0Z" />
      <path fill="url(#sf-gold)" d="M-20 560C300 380 600 650 900 470 1150 320 1400 130 1640 60V270C1400 340 1180 530 900 650 600 790 250 710-20 730Z" />
      <path fill="url(#sf-navy)" d="M640 780C980 700 1250 470 1640 320V620C1300 650 1080 850 640 830Z" />
      <path fill="none" stroke="url(#sf-line)" strokeWidth="2.5" d="M-20 540C300 360 600 630 900 450 1150 300 1400 110 1640 40" />
      <path fill="none" stroke="url(#sf-line)" strokeWidth="1.5" opacity="0.7" d="M200 640C500 560 760 700 1000 560 1250 410 1450 330 1640 300" />
    </svg>
  );
}
