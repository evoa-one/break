// Original postcard art, drawn in code. renderScene returns an SVG string (viewBox 300x200).
const SKY = [['#9fb6dc', '#f6d2bd'], ['#9ccbe6', '#eef7f8'], ['#6d6aa6', '#eaa98f'], ['#1d2850', '#44528a']];
const FAR = ['#8aa6c9', '#9db5a0', '#8d7a9e', '#c3ccd6'];
const NEAR = ['#7fae6b', '#3f6b52', '#d8c08a', '#a97fa3'];
const hills = (y, a) => `M0 200 L0 ${y} Q40 ${y - a} 85 ${y - 4} T170 ${y - 2} T240 ${y - a / 2} T300 ${y} L300 200 Z`;

function sun(v) {
  if (v === 0) return '<circle cx="215" cy="58" r="22" fill="#f7dc92"/><circle cx="215" cy="58" r="30" fill="#f7dc92" opacity=".25"/>';
  if (v === 1) return '<circle cx="82" cy="112" r="26" fill="#f2a965"/><circle cx="82" cy="112" r="36" fill="#f2a965" opacity=".22"/>';
  if (v === 2) return '<circle cx="222" cy="52" r="17" fill="#f1ecdc"/><circle cx="216" cy="48" r="3" fill="#ddd6c0"/><circle cx="228" cy="58" r="2.2" fill="#ddd6c0"/>';
  return '<g fill="#fff" opacity=".8"><ellipse cx="70" cy="48" rx="26" ry="7"/><ellipse cx="88" cy="42" rx="16" ry="6"/><ellipse cx="226" cy="70" rx="22" ry="6"/></g>';
}
function near(v) {
  const base = `<path d="${hills(142, 18)}" fill="${NEAR[v]}"/>`;
  if (v === 1) return base + '<g fill="#2c503d"><path d="M40 146 l8-22 8 22z"/><path d="M62 150 l7-18 7 18z"/><path d="M218 144 l8-24 8 24z"/></g>';
  if (v === 0) return base + '<g fill="#e8d36f"><circle cx="60" cy="158" r="2"/><circle cx="130" cy="152" r="2"/><circle cx="200" cy="156" r="2"/></g>';
  if (v === 3) return base + '<g stroke="#7e5a7a" stroke-width="1.4"><path d="M50 160v-8M54 160v-10M120 154v-8M124 154v-9M230 158v-8"/></g>';
  return base + '<path d="M0 168 Q80 152 160 164 T300 158" fill="none" stroke="#c4a96e" stroke-width="2" opacity=".7"/>';
}
function front(v) {
  if (v === 0) return '<path d="M0 200 L0 168 Q150 156 300 170 L300 200Z" fill="#6fa3b3"/><path d="M40 182h46M150 176h60M100 190h50" stroke="#d4ecf0" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>';
  if (v === 1) return '<path d="M0 200 L0 170 Q150 160 300 172 L300 200Z" fill="#5d7a52"/><g stroke="#8a6a3c" stroke-width="2"><path d="M30 190V160M38 192V164M50 190V158M250 190V162M262 192V156M272 190V164"/></g>';
  if (v === 2) return '<path d="M0 200 L0 170 Q150 160 300 172 L300 200Z" fill="#6c8a5a"/><path d="M120 200 Q150 184 168 176 Q180 170 196 168 L206 170 Q186 176 176 182 Q160 192 168 200Z" fill="#d6bd8c"/>';
  return '<path d="M0 200 L0 170 Q150 160 300 172 L300 200Z" fill="#4f6b4a"/><g><rect x="196" y="150" width="46" height="32" fill="#e9dcc2"/><path d="M190 152 L219 130 L248 152Z" fill="#b8604f"/><rect x="212" y="164" width="12" height="18" fill="#6b4a38"/><rect x="228" y="158" width="8" height="8" fill="#f2d98a"/></g>';
}

export function renderScene(state, id = 's') {
  const [a, b] = SKY[state[0]];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" role="img"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="300" height="200" fill="url(#${id}g)"/>${sun(state[1])}<path d="${hills(120, 26)}" fill="${FAR[state[2]]}"/>${near(state[3])}${front(state[4])}</svg>`;
}
