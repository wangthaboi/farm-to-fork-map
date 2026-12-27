// Drawn crops. One hand: flat colour, one shaded side, thin inner lines. Drawn on a 200 x 200 square.
const Leaf = ({ at, c = 'var(--blade)' }) => (
  <g transform={at}>
    <path d="M0 0C40-34 40-104 0-150-40-104-40-34 0 0Z" fill={c} /><path d="M0 0C-40-34-40-104 0-150V0Z" fill="#06281a" opacity=".16" />
    <path d="M0 0V-134M0-30 22-52M0-30-22-52M0-60 25-82M0-60-25-82M0-90 18-108M0-90-18-108" stroke="#a9dc83" strokeWidth="2.6" fill="none" strokeLinecap="round" />
  </g>
)
const Pod = ({ at }) => (
  <g transform={at}>
    <path d="M0-60C32-54 42-4 28 40 18 64-18 64-28 40-42-4-32-54 0-60Z" fill="var(--pod)" /><path d="M0-60C32-54 42-4 28 40 18 64 6 60 2 58 20 20 18-30 0-60Z" fill="var(--pod-dark)" />
    <path d="M0-56C-8-18-8 26 0 58M-18-42C-29-6-26 28-15 52M18-42C29-6 26 28 15 52" stroke="var(--pod-line)" strokeWidth="3" fill="none" /><path d="M0-60q-6-20 8-34" stroke="var(--stem)" strokeWidth="6" strokeLinecap="round" fill="none" />
  </g>
)
// A hand of ginger or turmeric: fat rounded fingers, ring marks across them, one cut end.
const Root = ({ at, fingers, width, light, dark, ink, cut, core }) => (
  <g transform={at} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <g stroke={dark} strokeWidth={width} transform="translate(4 9)">{fingers.map((d) => <path key={d} d={d} />)}</g>
    <g stroke={light} strokeWidth={width}>{fingers.map((d) => <path key={d} d={d} />)}</g>
    <g stroke={ink} strokeWidth="3.2" opacity=".8">{fingers.map((d) => <path key={d} d={d} pathLength="100" strokeWidth={width * 0.62} strokeDasharray="1.8 26" strokeDashoffset="-22" strokeLinecap="butt" />)}</g>
    <g transform={cut}><ellipse rx={width * 0.47} ry={width * 0.36} fill={ink} /><ellipse rx={width * 0.4} ry={width * 0.29} fill={core} /><ellipse rx={width * 0.22} ry={width * 0.14} stroke={ink} strokeWidth="2" opacity=".5" /></g>
  </g>
)
const Tuber = ({ at, c = '#d9ae74', dark = '#b98647' }) => (
  <g transform={at}>
    <path d="M-62 6C-66-30-34-52 4-50 44-48 66-22 62 12 58 44 26 54-8 52-40 50-60 36-62 6Z" fill={c} /><path d="M62 12C58 44 26 54-8 52-40 50-60 36-62 6-40 34 34 44 62 12Z" fill={dark} />
    <path d="M-30-18q7 5 14 0M8-28q7 5 14 0M24 6q7 5 14 0M-18 16q7 5 14 0" stroke="#7d5526" strokeWidth="4" strokeLinecap="round" fill="none" />
  </g>
)
const Tomato = ({ at }) => (
  <g transform={at}>
    <path d="M0-46C40-52 66-30 64 6 62 40 34 60 0 60S-62 40-64 6C-66-30-40-52 0-46Z" fill="#dc4630" /><path d="M64 6C62 40 34 60 0 60-22 60-42 50-54 34 0 50 50 24 56-20 62-12 65-4 64 6Z" fill="#b83222" />
    <path d="M-46-8q6-16 22-20" stroke="#f6a08c" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M0-36-28-46l22-4-2-18L6-54l16-12-4 18 22 6-24 4 2 16Z" fill="#2f7d4a" />
  </g>
)
const Grain = ({ at }) => (
  <g transform={at}>
    <path d="M0 84C2 30 0-10-14-74" stroke="#8a9a3a" strokeWidth="5" strokeLinecap="round" fill="none" />
    {[-62, -40, -18, 4, 26].map((y, i) => <g key={y} transform={`translate(${-11 + i * 2.6} ${y})`}><path d="M0 0C-24-4-30-22-26-32-8-30 0-16 0 0Z" fill="#e8bc4e" /><path d="M0 0C24-4 30-22 26-32 8-30 0-16 0 0Z" fill="#cf9a2b" /></g>)}
    <path d="M-14-74q-8-12-2-24" stroke="#cf9a2b" strokeWidth="4" strokeLinecap="round" fill="none" />
  </g>
)
const DRAWINGS = {
  potato: <><Tuber at="translate(116 84) rotate(14) scale(.94)" /><Tuber at="translate(74 136) rotate(-12) scale(.76)" /></>,
  tomato: <><Tomato at="translate(116 96) scale(1.02)" /><Tomato at="translate(58 142) rotate(-14) scale(.62)" /></>,
  rice: <><Grain at="translate(74 112) rotate(-14) scale(.94)" /><Grain at="translate(128 112) rotate(16) scale(.94)" /><Grain at="translate(101 108)" /></>,
  maize: (
    <>
      <path d="M100 18c34 14 40 70 28 124-6 26-50 26-56 0C60 88 66 32 100 18Z" fill="#f2bf3a" /><path d="M100 18c34 14 40 70 28 124-4 16-20 22-34 18 26-24 30-90 6-142Z" fill="#d99a1e" />
      {[44, 66, 88, 110].map((y) => <path key={y} d={`M${78 - (y - 44) / 22} ${y}q22 12 ${46 + (y - 44) / 11} 0`} stroke="#b97a12" strokeWidth="3" fill="none" />)}
      <path d="M86 28v128M112 28v128" stroke="#b97a12" strokeWidth="3" /><path d="M100 188C52 180 34 130 46 74c20 18 48 58 54 114Z" fill="#2f7d4a" /><path d="M100 188c48-8 66-58 54-114-20 18-48 58-54 114Z" fill="#1c6a3d" />
    </>
  ),
  bean: (
    <>
      {[[-26, '#5fa84a', '#3f8a3a'], [6, '#4c9a45', '#2f7d4a'], [36, '#6bb553', '#3f8a3a']].map(([r, c, d]) => (
        <g key={r} transform={`translate(100 176) rotate(${r})`}><path d="M-9 0C-22-50-16-108 6-150 20-108 20-50 9 0Z" fill={c} /><path d="M6-150C20-108 20-50 9 0H0C10-50 12-104 6-150Z" fill={d} /><path d="M6-150q-2-10 6-16" stroke="#2f7d4a" strokeWidth="5" strokeLinecap="round" fill="none" /></g>
      ))}
    </>
  ),
  cabbage: (
    <>
      <path d="M22 118C10 74 40 32 78 34c12-18 46-18 58 0 38 2 64 42 44 86-6 40-44 62-80 60-38 0-72-24-78-62Z" fill="#7cb95a" /><path d="M180 120c-6 40-44 62-80 60-38 0-72-24-78-62 34 40 122 44 158 2Z" fill="#4c9a45" />
      <path d="M44 112c-4-40 22-66 56-66s62 28 56 66c-6 32-32 46-56 46s-52-14-56-46Z" fill="#b5dc8a" /><path d="M156 112c-6 32-32 46-56 46s-52-14-56-46c26 26 86 26 112 0Z" fill="#93cb73" />
      <path d="M100 158c-4-40 0-74 12-108M98 122C84 108 70 100 54 98M100 106c14-14 30-20 48-22M99 140c14-8 26-10 42-10" stroke="#5f9f4a" strokeWidth="3.4" strokeLinecap="round" fill="none" />
    </>
  ),
  cauliflower: (
    <>
      <path d="M100 186C50 184 18 146 22 92c22 4 40 18 50 38M100 186c50-2 82-40 78-94-22 4-40 18-50 38" fill="#4c9a45" /><path d="M100 186c50-2 82-40 78-94-22 4-40 18-50 38Z" fill="#2f7d4a" />
      {[[66, 92, 30], [100, 70, 34], [136, 92, 30], [82, 118, 28], [118, 118, 28]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fbf3dc" />)}
      <path d="M44 100c20 34 92 36 116 0-2 30-28 50-58 50s-56-20-58-50Z" fill="#ead9ae" />
      {[[62, 84], [96, 58], [124, 78], [86, 100], [118, 108], [146, 92]].map(([x, y]) => <path key={x} d={`M${x} ${y}q7-9 15 0`} stroke="#d2ba80" strokeWidth="3.4" strokeLinecap="round" fill="none" />)}
    </>
  ),
  // For produce that has no drawing of its own: a jute sack.
  sack: (
    <>
      <path d="M52 62C28 96 26 148 40 178c20 10 100 10 120 0 14-30 12-82-12-116Z" fill="#cfa468" /><path d="M160 178c14-30 12-82-12-116h-18c22 40 22 84 4 122 10-1 20-3 26-6Z" fill="#a97b40" />
      <path d="M52 62C44 44 46 30 58 22c14 8 26 8 42 2 16 6 28 6 42-2 12 8 14 22 6 40Z" fill="#b98647" /><path d="M50 62h100" stroke="#6b4a2f" strokeWidth="8" strokeLinecap="round" />
      <path d="M48 104h104M44 138h110M78 74v102M118 74v102" stroke="#a97b40" strokeWidth="2.6" opacity=".7" /><Leaf at="translate(100 150) scale(.4)" />
    </>
  ),
  cardamom: <><Pod at="translate(64 104) rotate(-20) scale(1.02)" /><Pod at="translate(134 108) rotate(18) scale(1.05)" /><Pod at="translate(98 134) rotate(3) scale(.86)" /></>,
  ginger: <Root at="translate(0 4)" width={40} light="#e5bf7c" dark="#c1924a" ink="#8d6328" core="#fbeec0" cut="translate(170 72) rotate(48)"
    fingers={['M48 122C76 112 112 126 146 112', 'M66 114C60 96 50 84 42 66', 'M108 116C108 94 104 74 112 44', 'M142 112C152 98 162 88 169 76', 'M98 124C104 140 112 150 126 160']} />,
  turmeric: <Root at="translate(0 2)" width={29} light="#e39a2b" dark="#b96f12" ink="#7c4408" core="#ff7a1a" cut="translate(30 74) rotate(-40)"
    fingers={['M52 138C84 122 124 116 160 88', 'M84 124C74 104 52 92 34 78', 'M112 114C112 88 122 62 140 40', 'M96 122C108 142 128 152 154 154', 'M156 90C168 92 176 98 182 108']} />,
  tea: <><path d="M100 196C97 160 101 134 100 104" stroke="#2f7d4a" strokeWidth="7" strokeLinecap="round" fill="none" /><Leaf at="translate(99 134) rotate(-54) scale(.68)" /><Leaf at="translate(101 124) rotate(48) scale(.68)" c="#2f7d4a" /><path d="M100 108C113 90 112 48 100 22 88 48 87 90 100 108Z" fill="#9ad46b" /><path d="M100 106V34" stroke="#f4fbe9" strokeWidth="2.4" /></>,
  orange: (
    <>
      <circle cx="108" cy="104" r="66" fill="#f28a1c" /><path d="M60 149A66 66 0 0 0 174 104 78 78 0 0 1 60 149Z" fill="#d96f10" /><path d="M71 74q10-15 23-18" stroke="#ffd59a" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M108 44q32-40 72-30-20 38-72 30Z" fill="#1c6a3d" /><path d="M112 43 166 20" stroke="#a9dc83" strokeWidth="2.4" /><circle cx="108" cy="46" r="4.5" fill="#7a4a12" />
      <circle cx="56" cy="148" r="38" fill="#f28a1c" /><circle cx="56" cy="148" r="33" fill="#fff0cf" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} transform={`translate(56 148) rotate(${i * 40})`} d="M0-4 8-25Q0-34-8-25Z" fill="#f9a63a" />)}
    </>
  ),
  vegetables: (
    <>
      <path d="M22 118C34 62 86 24 146 26c14 1 18 14 6 20C104 60 74 88 60 132c-8 20-42 14-38-14Z" fill="#5fa84a" /><path d="M60 132C74 88 104 60 152 46c-6-6-16-6-26-4C84 54 54 84 42 134c8 6 14 4 18-2Z" fill="#3f8a3a" />
      {[[50, 104, 11], [70, 76, 12], [98, 54, 11]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#a5d672" />)}
      <path d="M150 34q18-4 24-18" stroke="#3f8a3a" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M124 82C160 78 186 98 184 132c-2 32-28 52-60 52s-58-20-60-52c-2-34 24-54 60-50Z" fill="#dc4630" /><path d="M184 132c-2 32-28 52-60 52-20 0-38-8-49-22 50 14 96-10 102-54 5 7 8 15 7 24Z" fill="#b83222" />
      <path d="M80 118q6-14 20-18" stroke="#f6a08c" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M124 92 98 82l20-3-2-18 12 15 16-12-4 17 20 6-22 5 2 15Z" fill="#2f7d4a" />
    </>
  ),
}

/** Decorative: always shown beside the crop's name. */
export const Crop = ({ name, className }) => <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>{DRAWINGS[name]}</svg>
