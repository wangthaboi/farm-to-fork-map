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
// A cube of fresh cheese: white top, one lit side, one shaded side. The line in the same colour makes the edges soft.
const Cube = ({ at }) => (
  <g transform={at} strokeWidth="6" strokeLinejoin="round">
    <path d="M0 15 24 3V29L0 41Z" fill="#cdbb92" stroke="#cdbb92" /><path d="M0 15-24 3V29L0 41Z" fill="#eadfc2" stroke="#eadfc2" /><path d="M0-10 24 3 0 15-24 3Z" fill="#fffdf4" stroke="#fffdf4" />
    <path d="M-17 17l4 2M-8 29l4 2M10 27l4-2" stroke="#b3a070" strokeWidth="2.8" strokeLinecap="round" />
  </g>
)
// A hard piece of smoked cheese on its cord. Turned by r, but the dark side stays on the right and below.
const Chunk = ({ at, r, i }) => (
  <g transform={at}>
    <rect x="-13" y="-18" width="26" height="36" rx="6" transform={`translate(4 5) rotate(${r})`} fill={['#c4a262', '#a06c2a', '#7f4d1e'][i % 3]} /><rect x="-13" y="-18" width="26" height="36" rx="6" transform={`rotate(${r})`} fill={['#f0dcae', '#d9a860', '#b87a3c'][i % 3]} />
    <path d="M-5-9V6" transform={`rotate(${r})`} stroke={['#fff3d2', '#efcb8c', '#d49c5e'][i % 3]} strokeWidth="4" strokeLinecap="round" />
  </g>
)
const Egg = ({ at, c = '#c98d5c', d = '#a86c3e', hi = '#ecc39c' }) => (
  <g transform={at}>
    <path d="M0-34C18-34 27-8 26 6 24 22 13 30 0 30S-24 22-26 6C-27-8-18-34 0-34Z" fill={c} /><path d="M10-30C21-22 27-6 26 6 24 22 13 30 0 30-9 30-16 27-21 20 10 24 20-2 10-30Z" fill={d} />
    <path d="M-15-4q2-11 8-17" stroke={hi} strokeWidth="5" strokeLinecap="round" fill="none" />
  </g>
)
// One flower plume of broom grass: fine hairs that rise from the stalk and droop to the right.
const Plume = ({ at, c, d }) => (
  <g transform={at} fill="none" strokeLinecap="round">
    <path d="M0 4C-8-30-16-60-9-88 8-108 42-104 58-58 62-44 58-32 52-24 44-46 20-30 0 4Z" fill={d} />
    <path d="M-2-6C-12-44-18-66-18-84M0 0C-4-36-14-70-10-100M0 0C-2-44-4-90 8-112M0 0C0-50 4-104 22-110M0 0C2-50 12-108 38-102M0 0C4-52 20-110 52-86M0 0C6-50 28-104 60-68M0 0C8-44 34-90 66-46M0 0C8-36 34-72 62-26M0 0C8-26 30-54 50-12M2-4C14-26 24-34 36-8" stroke={c} strokeWidth="3.2" />
  </g>
)
// One cut bamboo stem, h tall: a pale slanted cut on top, a ring at every joint.
const Culm = ({ at, h, joints, c, d }) => (
  <g transform={at}>
    <path d={`M-17 0V${-h}L17 ${-h - 20}V0Q0 8-17 0Z`} fill={c} /><path d={`M5 3V${-h}L17 ${-h - 20}V0Q12 3 5 3Z`} fill={d} />
    <ellipse cy={-h - 10} rx="19.5" ry="8" transform={`rotate(-30 0 ${-h - 10})`} fill="#eef0b4" /><ellipse cy={-h - 9} rx="12" ry="4.4" transform={`rotate(-30 0 ${-h - 9})`} fill="#a3a45c" />
    {joints.map((y) => <g key={y} strokeLinecap="round" fill="none"><path d={`M-16 ${-y}q16 7 32 0`} stroke={d} strokeWidth="7" /><path d={`M-15 ${-y - 4}q15 7 30 0`} stroke="#dceda0" strokeWidth="2.6" /></g>)}
  </g>
)
// A flower of chiraito: four pointed petals, greenish yellow with a purple heart.
const Bloom = ({ at }) => (
  <g transform={at}>
    {[0, 90, 180, 270].map((r) => <path key={r} transform={`rotate(${r})`} d="M0 0C-10-5-9-14 0-23 9-14 10-5 0 0Z" fill={r > 45 && r < 200 ? '#c4c95c' : '#e2e384'} />)}<path d="M0-12V12M-12 0H12" stroke="#8d5163" strokeWidth="2.4" strokeLinecap="round" /><circle r="5.5" fill="#8d5163" /><circle r="2.4" fill="#f4f3b4" />
  </g>
)
// A stem of chiraito: pairs of narrow leaves, a flower on top.
const Herb = ({ at }) => (
  <g transform={at}>
    <path d="M0 28V-112" stroke="#8d5163" strokeWidth="5" strokeLinecap="round" />
    {[-22, -52, -80].map((y, i) => <g key={y} transform={`translate(0 ${y}) scale(${1 - i * 0.16})`}><path d="M0 2C-10-10-24-22-40-32-34-16-20 0 0 2Z" fill="#6fa347" /><path d="M0 2C10-10 24-22 40-32 34-16 20 0 0 2Z" fill="#4c8038" /><path d="M-6-3-31-24M6-3 31-24" stroke="#c0dc8c" strokeWidth="2" /></g>)}
    <Bloom at="translate(0 -122)" />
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
  milk: (
    <>
      <path d="M40 92C14 84 12 118 36 122M132 92c26-8 28 26 4 30" stroke="#71828a" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M34 102C34 80 56 74 60 52h52c4 22 26 28 26 50v68c0 12-24 16-52 16s-52-4-52-16Z" fill="#c3ced2" /><path d="M138 102v68c0 12-24 16-52 16 22-6 28-14 28-30V104C114 80 100 74 96 52h16c4 22 26 28 26 50Z" fill="#8d9ea6" />
      <path d="M58 32h56v22q-28 8-56 0Z" fill="#a9b7bd" /><path d="M98 32h16v22q-8 2-16 3Z" fill="#7f9099" /><path d="M48 24c0-12 76-12 76 0v10c0 10-76 10-76 0Z" fill="#dbe3e5" /><path d="M124 24v10C124 41.5 81 43.4 60 39.6 90 40 106 33 104 17c12 1 20 3 20 7Z" fill="#9cabb2" />
      <path d="M35 106q51 14 102 0M35 162q51 14 102 0" stroke="#71828a" strokeWidth="3.4" fill="none" /><path d="M50 120v28" stroke="#f4f8f8" strokeWidth="6" strokeLinecap="round" />
      <path d="M108 120l9 62c8 8 42 8 50 0l9-62Z" fill="#dbe3e5" /><path d="M176 120l-9 62c-5 6-22 8-34 5 14-6 20-28 20-60Z" fill="#8d9ea6" /><ellipse cx="142" cy="119" rx="36" ry="14" fill="#71828a" /><ellipse cx="142" cy="120" rx="31" ry="10.5" fill="#fffef8" />
    </>
  ),
  ghee: (
    <>
      <path d="M44 84h112v12c16 8 22 22 22 40v22c0 20-20 28-78 28s-78-8-78-28v-22c0-18 6-32 22-40Z" fill="#bfdad6" />
      <path d="M33 120c18-10 116-10 134 0v36c0 14-18 20-67 20s-67-6-67-20Z" fill="#f2b632" /><path d="M167 120v36c0 14-18 20-67 20-14 0-26 0-36-2 50 0 74-14 78-58 12 1 20 2 25 4Z" fill="#d6921a" /><ellipse cx="100" cy="119" rx="67" ry="11" fill="#fbd969" />
      <path d="M54 119h.1M70 123h.1M86 116h.1M102 123h.1M118 117h.1M134 122h.1M148 118h.1" stroke="#dc9f24" strokeWidth="4" strokeLinecap="round" /><path d="M46 140h.1M58 152h.1M70 141h.1M80 158h.1M92 146h.1M62 168h.1M104 160h.1M114 142h.1M130 152h.1M90 170h.1M148 140h.1M100 134h.1M44 158h.1M78 148h.1M122 164h.1M140 162h.1M126 136h.1M68 130h.1" stroke="#fbd969" strokeWidth="4.6" strokeLinecap="round" />
      <ellipse cx="100" cy="86" rx="58" ry="12" fill="#e6f3f0" /><ellipse cx="100" cy="87" rx="49" ry="7.6" fill="#9dbdb8" /><path d="M31 126v28" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M108 52 184 20" stroke="#a87325" strokeWidth="8" strokeLinecap="round" /><path d="M38 50h76c0 17-16 25-38 25S38 67 38 50Z" fill="#dca848" /><path d="M114 50c0 17-16 25-38 25-6 0-11 0-16-2 20 0 32-8 34-23Z" fill="#a87325" />
      <path d="M42 52C38 38 50 32 58 24c10-10 28-6 34 4 12 2 20 12 17 24Z" fill="#fbd969" /><path d="M109 52c3-12-5-22-17-24-1-3-4-5-6-7 2 16 0 26-12 31Z" fill="#e8ab2a" /><path d="M56 40h.1M70 30h.1M70 45h.1M84 38h.1M98 42h.1" stroke="#d6921a" strokeWidth="4.6" strokeLinecap="round" /><path d="M46 58q4 7 12 9" stroke="#fbe3a0" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  // Fresh white cheese: a pressed block, one corner cut into cubes.
  paneer: (
    <>
      <g strokeWidth="8" strokeLinejoin="round"><path d="M26.5 57.5L70.6 80L70.6 126.8L26.5 104.3ZM100 65L129.4 80L129.4 126.8L100 111.8Z" fill="#eadfc2" stroke="#eadfc2" /><path d="M173.5 57.5L129.4 80L129.4 126.8L173.5 104.3ZM100 65L70.6 80L70.6 126.8L100 111.8Z" fill="#cdbb92" stroke="#cdbb92" /><path d="M100 20L173.5 57.5L129.4 80L100 65L70.6 80L26.5 57.5Z" fill="#fffdf4" stroke="#fffdf4" /></g>
      <path d="M42 84l5 2M58 104l5 2M46 112l4 2M76 98l4 2M140 104l5-2M156 86l5-2M154 104l4-2" stroke="#b3a070" strokeWidth="3" strokeLinecap="round" />
      <Cube at="translate(101 116) scale(.9)" /><Cube at="translate(50 138) rotate(-8) scale(.94)" /><Cube at="translate(152 136) scale(.96)" /><Cube at="translate(104 146) scale(.98)" />
    </>
  ),
  // Hard smoked cheese of the hills, strung on a cord.
  chhurpi: (
    <>
      <path d="M100 22C62 22 40 42 40 70s24 46 60 46 60-18 60-46-22-48-60-48ZM92 6l8 16q14-2 20-14" stroke="var(--stem)" strokeWidth="5" strokeLinecap="round" fill="none" /><circle cx="100" cy="22" r="6.5" fill="var(--stem)" />
      {[312, 347, 20, 54, 90, 126, 160, 193, 228].map((a, i) => <Chunk key={a} at={`translate(${Math.round(100 + 65 * Math.cos(a / 57.3))} ${Math.round(70 + 50 * Math.sin(a / 57.3))}) scale(.92)`} r={a - 90} i={i} />)}
      <Chunk at="translate(50 166) scale(1.15)" r={72} i={1} /><Chunk at="translate(150 165) scale(1.15)" r={-64} i={0} /><Chunk at="translate(101 172) scale(1.15)" r={96} i={2} />
    </>
  ),
  egg: (
    <>
      <Egg at="translate(66 74) rotate(-10)" c="#f3dfbd" d="#d8ba8a" hi="#fffaf0" /><Egg at="translate(134 74) rotate(12)" /><Egg at="translate(100 62)" c="#d9a273" d="#b57a4a" />
      <Egg at="translate(46 102) rotate(-20)" /><Egg at="translate(154 102) rotate(20)" c="#f3dfbd" d="#d8ba8a" hi="#fffaf0" /><Egg at="translate(100 100) rotate(4)" c="#f3dfbd" d="#d8ba8a" hi="#fffaf0" />
      <path d="M18 112c20 14 144 14 164 0-2 40-22 72-50 74H68c-28-2-48-34-50-74Z" fill="#9c6f2a" />
      {[[24, 133, 152, 0], [29, 146, 142, 15], [37, 159, 126, 0], [49, 171, 102, 15]].map(([x, y, w, o]) => <path key={y} d={`M${x} ${y}q${w / 2} 14 ${w} 0`} stroke="#d9ac58" strokeWidth="10.5" strokeDasharray="21 9" strokeDashoffset={o} fill="none" />)}
      <path d="M182 112c-2 40-22 72-50 74h-26c30-8 46-36 50-68 12-2 21-3 26-6Z" fill="#6b4a12" opacity=".3" /><path d="M18 112c20 14 144 14 164 0" stroke="#e6c47c" strokeWidth="11" strokeLinecap="round" fill="none" /><path d="M182 106.5a5.5 5.5 0 0 1 0 11q-10 5-36 7.5l-1-11q27-2 37-7.5Z" fill="#c0913f" />
    </>
  ),
  chicken: (
    <>
      <path d="M134 98C136 62 152 34 174 28c8 4 8 10 4 16 10 0 14 8 10 15 8 4 8 14 0 19-8 20-24 34-42 36Z" fill="#5d3a32" /><path d="M146 88C150 66 160 50 176 44M152 96c4-16 16-30 34-36" stroke="#946552" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <path d="M128 158l-4 21M124 179l-14 2M124 179l-7 6M124 179l11 3M92 162l-6 21M86 183l-18 2M86 183l-9 7M86 183l12 4" stroke="#dca43c" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M108 146c2 12 8 20 16 20s14-10 16-24Z" fill="#8f431c" /><path d="M74 146c2 14 10 22 18 22s14-8 16-18Z" fill="#a95526" />
      <path d="M44 50C50 36 68 38 74 52 82 74 90 88 112 90 130 91 142 84 156 72 172 104 158 158 108 158 64 158 38 134 44 100 46 84 42 66 44 50Z" fill="#b9602c" /><path d="M156 72C172 104 158 158 108 158 84 158 64 151 54 138 100 150 146 132 144 80Z" fill="#8f431c" />
      <path d="M44 50C50 36 68 38 74 52c6 18 14 30 26 36l-12 4 2 12-14-4-4 12-10-8-8 10-6-8-4 6C46 84 42 66 44 50Z" fill="#d98a48" />
      <path d="M84 104c18-10 50-8 76 2l-12 7 6 9-15 2-2 11c-24 8-52-4-53-31Z" fill="#7d3817" /><path d="M98 110q22-4 42 3M100 121q16 3 32-1" stroke="#c97a45" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <path d="M44 46C36 40 38 30 46 32 46 22 56 20 58 28 64 20 74 26 70 34c8 0 8 10 2 14-8-8-20-8-28-2Z" fill="#dc4630" /><path d="M46 51 27 61l19 7Z" fill="#e8b448" /><path d="M46 66c-8 6-8 20 0 22 8-2 10-14 6-22Z" fill="#dc4630" /><circle cx="56" cy="55" r="4" fill="#2a1a14" />
    </>
  ),
  goat: (
    <>
      <path d="M62 118c3 16 5 28 3 38l-5 30h12l7-30 5-26ZM130 124c8 12 12 22 10 32l-5 30h12l8-30v-28Z" fill="#5a463c" /><path d="M166 92c-2-16 4-30 15-36 8 10 6 26-4 42Z" fill="#7d6456" /><path d="M46 42C50 28 58 20 70 14c-4 10-8 18-8 30Z" fill="#a58e62" />
      <path d="M48 60c8 20 0 40 8 56 6 14 20 22 36 24 22 6 40 2 56-10l30-18c4-16-2-26-14-28-22-4-52 4-72 0-12-6-14-24-22-42Z" fill="#7d6456" /><path d="M56 116c6 14 20 22 36 24 22 6 40 2 56-10l12-22c-30 20-72 24-104 8Z" fill="#5a463c" />
      <path d="M74 110c-4 18 0 32 2 46v30h12v-30c2-12 8-24 10-40ZM150 92c-12 14-12 32-2 46 6 6 9 12 8 18l-4 30h12l8-32c0-10 4-20 7-34 5-16 0-30-13-34Z" fill="#7d6456" />
      <path d="M98 116c-2 16-8 28-10 40v30h-6v-30c0-14 6-26 6-40ZM170 87c11 6 14 18 9 33-3 14-7 24-7 34l-8 32h-6l6-32c0-14 6-24 8-38 2-12 1-22-2-29Z" fill="#5a463c" />
      <path d="M75 164h13v22H76ZM155 164h15l-6 22h-12ZM63 166h13l-4 20H60ZM138 166h14l-5 20h-12Z" fill="#e0cba9" /><path d="M76 177h12v10H76ZM153 177h13l-2 10h-13ZM61 177h13l-2 10H59ZM136 177h13l-2 10h-13Z" fill="#4f3c33" />
      <path d="M70 40 30 60c-9 5-9 15 0 18 10 2 24-1 34 1 12-4 14-27 6-39Z" fill="#7d6456" /><path d="M28 61c-7 5-7 14 2 17 6 1 11 0 16-1Z" fill="#e0cba9" /><path d="M36 78c-1 8 1 15 6 21 5-6 7-13 7-22Z" fill="#e0cba9" /><path d="M36 60 58 49" stroke="#e0cba9" strokeWidth="4" strokeLinecap="round" />
      <path d="M58 44C60 24 74 12 94 12 84 20 78 32 76 47Z" fill="#d6c194" /><path d="M64 31l11 5M71 22l9 5" stroke="#a58e62" strokeWidth="3" strokeLinecap="round" /><path d="M70 48c12-3 25 4 30 18-14 3-27-4-31-12Z" fill="#5a463c" /><circle cx="53" cy="61" r="3.6" fill="#1e1512" /><path d="M98 95q22 1 40-3" stroke="#aa9080" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  pig: (
    <>
      <path d="M172 88c14 2 18-14 8-16s-10 14 2 14" stroke="#d98d84" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M88 136l2 46h16l2-46ZM122 136l6 46h19v-46Z" fill="#b96d66" />
      <path d="M28 92C36 74 54 62 74 58c30-16 80-14 96 16 12 24 8 46-4 62-30 24-72 24-102 10-8-6-14-10-18-20-12 2-20-2-22-12s0-18 4-22Z" fill="#efafa5" /><path d="M166 136C145 153 118 158 94 154.5V138C124 144 152 134 174 108Z" fill="#d1857c" />
      <path d="M56 118c8 18 14 30 14 42v26h20l4-28 10-26ZM134 116c0 18 8 30 11 42v28h20l2-28c1-10 4-16 7-28V90Z" fill="#efafa5" /><path d="M104 132l-10 26-4 28H80l4-30 6-24ZM170 74c10 20 9 42 2 60-4 10-5 18-5 26l-2 26h-9l2-28c0-14 5-22 8-36 4-17 6-34 4-48Z" fill="#d1857c" />
      <path d="M104 47c18-4 34 0 44 8 0 16-10 27-26 25-16 0-24-16-18-33ZM150 104c8-6 16-7 27-4 0 14-3 26-9 38-14-2-24-20-18-34Z" fill="#6b5456" />
      <path d="M58 64c2-14 12-20 24-20 4 14 0 28-10 34Z" fill="#d1857c" /><ellipse cx="22" cy="106" rx="8" ry="14" fill="#d1857c" /><path d="M20 101v2M20 109v2" stroke="#8f4a46" strokeWidth="4" strokeLinecap="round" /><circle cx="48" cy="86" r="3.8" fill="#2e1c1e" /><path d="M34 120q10 2 16-4" stroke="#b96d66" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M70 174h21.7l-1.7 12H70ZM145 174h21l-1 12h-20Z" fill="#7d5350" /><path d="M80 178v8M155 178v8" stroke="#d1857c" strokeWidth="2.6" /><path d="M85 67q7-4 13-5" stroke="#fbd6cf" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  honey: (
    <>
      <path d="M40 76h80v12c14 6 18 16 18 30v44c0 16-14 24-58 24s-58-8-58-24v-44c0-14 4-24 18-30Z" fill="#bfdad6" /><path d="M32 112c12-8 84-8 96 0v48c0 12-12 17-48 17s-48-5-48-17Z" fill="#e48f1c" /><path d="M128 112v48c0 12-12 17-48 17-8 0-14 0-20-1 34-2 48-20 48-68 10 1 16 2 20 4Z" fill="#b9650f" /><ellipse cx="80" cy="111" rx="48" ry="8" fill="#f6b545" />
      <ellipse cx="80" cy="78" rx="42" ry="9" fill="#e6f3f0" /><ellipse cx="80" cy="79" rx="35" ry="5.6" fill="#9dbdb8" /><path d="M31 120v30" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M78 56C80 76 80 96 79 110" stroke="#f0a22c" strokeWidth="7" strokeLinecap="round" fill="none" /><path d="M92 40 146 10" stroke="#a5713a" strokeWidth="8" strokeLinecap="round" /><g transform="translate(80 45) rotate(-30)"><ellipse rx="27" ry="18" fill="#c58f50" /><path d="M-16-13v26M-5-17v34M6-17v34M17-13v26" stroke="#8a5a28" strokeWidth="4.4" strokeLinecap="round" /></g><path d="M62 58c6 8 22 6 30-4-2 10-8 14-14 14s-14-4-16-10Z" fill="#f0a22c" />
      {[[134, 128], [164, 128], [119, 154], [149, 154], [179, 154], [134, 180], [164, 180]].map(([x, y], i) => <path key={x + y} transform={`translate(${x} ${y})`} d="M0-17 15-8.5V8.5L0 17-15 8.5V-8.5Z" fill={i % 3 ? '#f2b632' : '#e48f1c'} stroke="#a86414" strokeWidth="4" strokeLinejoin="round" />)}
      <path d="M142 148l7-4M157 122l7-4M127 174l7-4" stroke="#fde08a" strokeWidth="3.6" strokeLinecap="round" />
    </>
  ),
  // Amliso, the grass that soft brooms are made of: the cut flower plumes, tied at the foot.
  broom: (
    <g transform="translate(-3 8) scale(.95)">
      <path d="M50 192C62 160 62 130 54 92M56 194C66 160 74 130 84 92M61 196C72 162 90 130 112 102M66 197C76 164 100 136 128 122" stroke="#a6a244" strokeWidth="4.6" strokeLinecap="round" fill="none" />
      <Plume at="translate(54 96) rotate(-10) scale(.78)" c="#c4b85e" d="#a09b42" /><Plume at="translate(84 92) rotate(4) scale(.8)" c="#c4b85e" d="#a09b42" /><Plume at="translate(112 102) rotate(22) scale(.84)" c="#d6c674" d="#b8ac50" />
      <Plume at="translate(68 116) rotate(0) scale(.84)" c="#d6c674" d="#b8ac50" /><Plume at="translate(128 122) rotate(38) scale(.8)" c="#d6c674" d="#b8ac50" /><Plume at="translate(92 122) rotate(18) scale(.86)" c="#e9d795" d="#c6b85c" />
      <path d="M54 160l22 6M51 168l22 6" stroke="var(--stem)" strokeWidth="7" strokeLinecap="round" />
    </g>
  ),
  bamboo: (
    <>
      <Culm at="translate(56 186)" h={112} joints={[36, 84]} c="#8fbd4c" d="#5f9238" /><Culm at="translate(138 186)" h={70} joints={[30]} c="#a3c452" d="#7a9c34" /><Culm at="translate(97 190)" h={154} joints={[24, 74, 124]} c="#7cb344" d="#4c8636" />
      <path d="M112 66C128 64 142 56 152 42" stroke="#4c8636" strokeWidth="5" strokeLinecap="round" fill="none" />
      {[[152, 42, 14], [150, 46, 76], [138, 57, 112], [143, 53, -24]].map(([x, y, r], i) => <path key={r} transform={`translate(${x} ${y}) rotate(${r}) scale(.94)`} d="M0 2C-9-12-7-28 0-42 7-28 9-12 0 2Z" fill={i % 2 ? 'var(--blade)' : '#4c9a45'} />)}
    </>
  ),
  // A bitter medicine plant of the hills, tied in a small bundle.
  chiraito: (
    <>
      {[-30, 30, -15, 15, 0].map((r) => <Herb key={r} at={`translate(100 158) rotate(${r}) scale(${r ? 0.94 : 1})`} />)}
      <path d="M88 156h24M89 164h22" stroke="#cfa468" strokeWidth="7" strokeLinecap="round" />
    </>
  ),
}

/** Decorative: always shown beside the crop's name. */
export const Crop = ({ name, className }) => <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>{DRAWINGS[name]}</svg>
