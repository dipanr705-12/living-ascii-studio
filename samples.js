/*
 * Built-in pre-calibrated inline SVG sample portraits so visitors
 * immediately experience the full living ASCII effect before uploading a photo.
 */
(() => {
  "use strict";

  const svgUri = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());

  const PORTRAIT_ARIA = svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <radialGradient id="skinA" cx="46%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#ffd9bd"/>
          <stop offset="55%" stop-color="#e39d76"/>
          <stop offset="100%" stop-color="#8c4c36"/>
        </radialGradient>
        <linearGradient id="hairA" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#2c1e24"/>
          <stop offset="50%" stop-color="#171015"/>
          <stop offset="100%" stop-color="#3a232b"/>
        </linearGradient>
        <linearGradient id="coatA" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#304868"/>
          <stop offset="100%" stop-color="#141e2e"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="#ffffff"/>
      <!-- Back hair mass + flowing windward strands -->
      <path d="M160 280 C125 145 215 70 305 72 C410 74 475 155 462 300 C490 385 520 455 545 535 C470 530 435 495 415 560 L160 560 C130 465 135 375 160 280 Z" fill="url(#hairA)"/>
      <!-- Flyaway strands -->
      <path d="M440 185 Q520 175 565 210 M450 235 Q535 225 578 265 M455 295 Q540 300 582 345 M165 250 Q115 270 95 330" stroke="#1b1218" stroke-width="5" fill="none" stroke-linecap="round"/>
      <!-- Shoulders & collar -->
      <path d="M90 760 C105 615 170 560 250 548 L350 548 C430 560 495 615 510 760 Z" fill="url(#coatA)"/>
      <path d="M250 548 L300 620 L350 548" fill="#d98c68"/>
      <!-- Neck -->
      <rect x="255" y="455" width="90" height="115" rx="30" fill="url(#skinA)"/>
      <ellipse cx="300" cy="482" rx="44" ry="20" fill="#6d3524" opacity="0.45"/>
      <!-- Face -->
      <path d="M196 290 C196 175 404 175 404 290 C404 405 352 485 300 488 C248 485 196 405 196 290 Z" fill="url(#skinA)"/>
      <!-- Cheek highlights -->
      <ellipse cx="236" cy="348" rx="34" ry="22" fill="#ffe7d4" opacity="0.45"/>
      <ellipse cx="364" cy="348" rx="34" ry="22" fill="#ffc4a3" opacity="0.28"/>
      <!-- Eyebrows -->
      <path d="M214 260 Q242 246 270 258" stroke="#1f1418" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M330 258 Q358 246 386 260" stroke="#1f1418" stroke-width="7" fill="none" stroke-linecap="round"/>
      <!-- Left Eye (240, 290) -->
      <ellipse cx="240" cy="290" rx="28" ry="15" fill="#fff8f2"/>
      <circle cx="240" cy="290" r="11" fill="#3a2820"/>
      <circle cx="240" cy="290" r="6" fill="#0d0b0c"/>
      <circle cx="236" cy="286" r="2.8" fill="#ffffff"/>
      <path d="M210 289 Q240 271 270 289" stroke="#160f13" stroke-width="4" fill="none"/>
      <!-- Right Eye (360, 290) -->
      <ellipse cx="360" cy="290" rx="28" ry="15" fill="#fff8f2"/>
      <circle cx="360" cy="290" r="11" fill="#3a2820"/>
      <circle cx="360" cy="290" r="6" fill="#0d0b0c"/>
      <circle cx="356" cy="286" r="2.8" fill="#ffffff"/>
      <path d="M330 289 Q360 271 390 289" stroke="#160f13" stroke-width="4" fill="none"/>
      <!-- Nose -->
      <path d="M300 295 L292 362 Q300 370 310 362" stroke="#99563c" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="301" cy="356" rx="9" ry="5" fill="#ffe6d2" opacity="0.5"/>
      <!-- Lips -->
      <path d="M266 410 Q284 398 300 404 Q316 398 334 410 Q300 424 266 410 Z" fill="#b34d4d"/>
      <path d="M268 410 Q300 434 332 410 Q300 417 268 410 Z" fill="#d96b68"/>
      <!-- Front bangs / framing hair -->
      <path d="M188 265 C195 160 270 120 330 130 C390 140 420 205 414 278 C400 215 360 185 308 182 C250 179 208 212 188 265 Z" fill="#1b1218"/>
      <path d="M402 250 C425 320 432 420 410 515" stroke="#2d1c23" stroke-width="16" fill="none" stroke-linecap="round"/>
    </svg>
  `);

  const PORTRAIT_CYBER = svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <linearGradient id="skinC" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#86f5ff"/>
          <stop offset="48%" stop-color="#6b84c7"/>
          <stop offset="100%" stop-color="#3a2868"/>
        </linearGradient>
        <linearGradient id="hairC" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#192347"/>
          <stop offset="60%" stop-color="#0d1124"/>
          <stop offset="100%" stop-color="#381d5c"/>
        </linearGradient>
        <linearGradient id="jacketC" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#14294a"/>
          <stop offset="50%" stop-color="#1c1938"/>
          <stop offset="100%" stop-color="#4e1d63"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="#ffffff"/>
      <!-- Hair blowing left -->
      <path d="M145 270 C110 150 200 78 302 78 C405 78 465 155 445 290 C445 385 430 480 412 545 L140 530 C110 460 72 390 60 325 C95 320 128 295 145 270 Z" fill="url(#hairC)"/>
      <path d="M140 200 Q75 190 42 225 M130 250 Q65 255 34 295 M138 305 Q78 320 48 365" stroke="#182754" stroke-width="5" fill="none" stroke-linecap="round"/>
      <!-- High-collar cyber jacket -->
      <path d="M85 760 L125 565 L235 510 L365 510 L475 565 L515 760 Z" fill="url(#jacketC)"/>
      <path d="M210 515 L255 610 L345 610 L390 515" fill="none" stroke="#6df7ff" stroke-width="5"/>
      <!-- Neck -->
      <rect x="256" y="450" width="88" height="105" rx="24" fill="url(#skinC)"/>
      <!-- Face -->
      <path d="M198 286 C198 175 402 175 402 286 C402 398 348 482 300 484 C252 482 198 398 198 286 Z" fill="url(#skinC)"/>
      <!-- Rim glow highlight -->
      <path d="M204 286 C204 205 255 186 300 186" stroke="#bfffff" stroke-width="7" fill="none" opacity="0.65" stroke-linecap="round"/>
      <!-- Brows -->
      <path d="M214 260 L268 254" stroke="#0d1124" stroke-width="8" stroke-linecap="round"/>
      <path d="M332 254 L386 260" stroke="#0d1124" stroke-width="8" stroke-linecap="round"/>
      <!-- Eyes (240,290) and (360,290) -->
      <ellipse cx="240" cy="290" rx="27" ry="14" fill="#ecfeff"/>
      <circle cx="240" cy="290" r="10.5" fill="#00b4d8"/>
      <circle cx="240" cy="290" r="5.5" fill="#060914"/>
      <circle cx="236" cy="286" r="2.6" fill="#ffffff"/>
      <ellipse cx="360" cy="290" rx="27" ry="14" fill="#ecfeff"/>
      <circle cx="360" cy="290" r="10.5" fill="#00b4d8"/>
      <circle cx="360" cy="290" r="5.5" fill="#060914"/>
      <circle cx="356" cy="286" r="2.6" fill="#ffffff"/>
      <!-- Nose & mouth -->
      <path d="M300 294 L294 358 L309 362" stroke="#2c2f6e" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M266 410 Q300 422 334 408" stroke="#c86bfa" stroke-width="8" fill="none" stroke-linecap="round"/>
      <!-- Hair sweep across forehead -->
      <path d="M190 250 C225 140 365 130 412 248 C372 195 300 185 245 215 Z" fill="#111938"/>
    </svg>
  `);

  const PORTRAIT_MONO = svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
      <defs>
        <radialGradient id="skinM" cx="42%" cy="38%" r="58%">
          <stop offset="0%" stop-color="#f7f4ef"/>
          <stop offset="55%" stop-color="#bdb8b0"/>
          <stop offset="100%" stop-color="#57534e"/>
        </radialGradient>
        <linearGradient id="hairM" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#292726"/>
          <stop offset="100%" stop-color="#111010"/>
        </linearGradient>
      </defs>
      <rect width="600" height="760" fill="#ffffff"/>
      <!-- Sculpted hair & shoulders -->
      <path d="M168 295 C140 165 210 85 302 85 C395 85 458 160 442 290 C465 360 475 430 485 495 L125 495 C135 425 148 360 168 295 Z" fill="url(#hairM)"/>
      <path d="M445 190 Q505 195 545 235 M450 250 Q515 260 552 300" stroke="#1c1b1a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M95 760 C115 610 185 550 255 542 L345 542 C415 550 485 610 505 760 Z" fill="#242322"/>
      <rect x="258" y="454" width="84" height="106" rx="28" fill="url(#skinM)"/>
      <path d="M198 288 C198 175 402 175 402 288 C402 400 350 484 300 486 C250 484 198 400 198 288 Z" fill="url(#skinM)"/>
      <!-- Expressive light/shadow planes -->
      <path d="M214 258 Q242 246 268 256" stroke="#181716" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M332 256 Q358 246 386 258" stroke="#181716" stroke-width="7" fill="none" stroke-linecap="round"/>
      <ellipse cx="240" cy="290" rx="27" ry="14" fill="#ffffff"/>
      <circle cx="240" cy="290" r="10.5" fill="#2a2927"/>
      <circle cx="240" cy="290" r="5" fill="#050505"/>
      <circle cx="236" cy="286" r="2.6" fill="#ffffff"/>
      <ellipse cx="360" cy="290" rx="27" ry="14" fill="#ffffff"/>
      <circle cx="360" cy="290" r="10.5" fill="#2a2927"/>
      <circle cx="360" cy="290" r="5" fill="#050505"/>
      <circle cx="356" cy="286" r="2.6" fill="#ffffff"/>
      <path d="M300 294 L293 360 Q300 368 310 360" stroke="#5c5752" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M266 410 Q300 426 334 410" stroke="#474441" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M192 246 C220 142 365 135 408 248 C372 195 302 182 240 205 Z" fill="#161514"/>
    </svg>
  `);

  const baseGeometry = (windX, windY) => ({
    eyes: [
      { x: 0.40, y: 0.382, w: 0.09, h: 0.042 },
      { x: 0.60, y: 0.382, w: 0.09, h: 0.042 }
    ],
    face: { x: 0.50, y: 0.43, w: 0.19, h: 0.23 },
    wind: { x: windX, y: windY },
    body: [[[0.14, 0.72], [0.86, 0.72], [0.90, 1.0], [0.10, 1.0]]]
  });

  window.ASCII_SAMPLES = [
    {
      id: "aria",
      name: "Warm Studio",
      src: PORTRAIT_ARIA,
      settings: baseGeometry(1.0, -0.15)
    },
    {
      id: "cyber",
      name: "Cyber Neon",
      src: PORTRAIT_CYBER,
      settings: baseGeometry(-1.0, -0.1)
    },
    {
      id: "mono",
      name: "Editorial",
      src: PORTRAIT_MONO,
      settings: baseGeometry(0.9, -0.1)
    },
    {
      id: "photo-1",
      name: "Photo 1",
      src: "photos/portrait-1.jpg",
      settings: {
        eyes: [{ x: 0.49, y: 0.50, w: 0.05, h: 0.03 }],
        face: { x: 0.57, y: 0.53, w: 0.16, h: 0.20 },
        wind: { x: 1.0, y: -0.15 },
        body: [[[0.50, 0.72], [1.0, 0.72], [1.0, 1.0], [0.50, 1.0]]]
      }
    },
    {
      id: "photo-2",
      name: "Photo 2",
      src: "photos/portrait-2.jpg",
      settings: {
        eyes: [{ x: 0.42, y: 0.25, w: 0.06, h: 0.04 }],
        face: { x: 0.49, y: 0.28, w: 0.16, h: 0.18 },
        wind: { x: 1.0, y: -0.10 },
        body: [[[0.22, 0.48], [0.88, 0.48], [0.92, 1.0], [0.20, 1.0]]]
      }
    },
    {
      id: "photo-3",
      name: "Photo 3",
      src: "photos/portrait-3.jpg",
      settings: {
        eyes: [{ x: 0.59, y: 0.23, w: 0.06, h: 0.03 }],
        face: { x: 0.52, y: 0.25, w: 0.17, h: 0.18 },
        wind: { x: -1.0, y: -0.15 },
        body: [[[0.15, 0.46], [0.76, 0.46], [0.80, 1.0], [0.12, 1.0]]]
      }
    }
  ];
})();
