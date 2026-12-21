// Original character mockups (flat vector). viewBox 0 0 200 300, feet ~ y 288.
const INK = '#1d1720';
const O = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const Ow = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const shadow = `<ellipse cx="100" cy="291" rx="46" ry="6" fill="#000" opacity=".16"/>`;

window.CHARS = {
  ringmaster: () => `
  <svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="rmStripe" width="7" height="10" patternUnits="userSpaceOnUse"><rect width="7" height="10" fill="#f3e8d2"/><rect width="3" height="10" fill="#2b2230"/></pattern></defs>
    ${shadow}
    <path d="M86 176 L66 252 L95 214 Z" fill="#8f1626" ${O}/>
    <path d="M114 176 L136 254 L106 214 Z" fill="#7a1220" ${O}/>
    <path d="M88 180 L85 272 L97 272 L100 198 L103 272 L115 272 L112 180 Z" fill="url(#rmStripe)" ${O}/>
    <path d="M84 268 h14 v10 q0 9 -9 9 h-19 q-7 0 -5 -7 q3 -6 19 -12 z" fill="#1d1720" ${O}/>
    <path d="M102 268 h14 v10 q0 9 -9 9 h-3 q-6 0 -4 -6 z" fill="#1d1720" ${O}/>
    <path d="M70 274 q8 -4 16 -3" stroke="#6b6577" stroke-width="2" fill="none"/>
    <path d="M140 118 L150 150 L124 168" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M140 118 L150 150 L124 168" fill="none" stroke="#a51f33" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="122" cy="168" r="7.5" fill="#fbf7ee" ${O}/>
    <path d="M72 110 Q100 100 128 110 L121 186 Q100 193 79 186 Z" fill="#b8263c" ${O}/>
    <path d="M100 106 L121 112 L119 186 Q110 189 100 190 Z" fill="#9c1d31"/>
    <path d="M72 110 Q100 100 128 110 L121 186 Q100 193 79 186 Z" fill="none" ${O}/>
    <path d="M91 106 L100 150 L109 106 Z" fill="#fbf7ee" ${O}/>
    <path d="M87 107 L100 152 L93 109 Z" fill="${INK}"/><path d="M113 107 L100 152 L107 109 Z" fill="${INK}"/>
    <path d="M92 110 l8 5 l8 -5 v9 l-8 -5 l-8 5 z" fill="${INK}"/>
    <g stroke="#f0bf4c" stroke-width="3.2" stroke-linecap="round"><path d="M84 132 h11 M105 132 h11 M83 147 h12 M105 147 h13 M82 162 h13 M105 162 h14"/></g>
    <g fill="#f6d36b" ${Ow(1.6)}><circle cx="85" cy="132" r="3"/><circle cx="115" cy="132" r="3"/><circle cx="84" cy="147" r="3"/><circle cx="116" cy="147" r="3"/><circle cx="83" cy="162" r="3"/><circle cx="117" cy="162" r="3"/></g>
    <path d="M66 112 q8 -8 18 -2 l-4 8 q-8 -4 -14 2 z" fill="#f0bf4c" ${O}/><path d="M134 112 q-8 -8 -18 -2 l4 8 q8 -4 14 2 z" fill="#f0bf4c" ${O}/>
    <path d="M72 116 L54 94 L60 66" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M72 116 L54 94 L60 66" fill="none" stroke="#b8263c" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M58 64 L44 40" stroke="#3a2312" stroke-width="6" stroke-linecap="round"/>
    <path d="M44 40 C 26 6, -6 26, 8 66 S 46 112, 20 150" fill="none" stroke="#5e3a1d" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M44 40 C 26 6, -6 26, 8 66 S 46 112, 20 150" fill="none" stroke="#a86c38" stroke-width="1.2" stroke-dasharray="3 3"/>
    <circle cx="60" cy="66" r="7.5" fill="#fbf7ee" ${O}/>
    <rect x="94" y="96" width="12" height="14" fill="#e9b48c" ${O}/>
    <ellipse cx="100" cy="80" rx="18" ry="21" fill="#f2c39c" ${O}/>
    <path d="M100 60 a18 21 0 0 1 18 20 a18 21 0 0 1 -9 18 q6 -16 -9 -38z" fill="#e2a982"/>
    <ellipse cx="117" cy="82" rx="3.5" ry="5" fill="#e9b48c" ${O}/>
    <path d="M86 72 q5 -4 10 -1 M104 71 q5 -3 10 1" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
    <ellipse cx="91" cy="78" rx="2.4" ry="3" fill="${INK}"/><ellipse cx="109" cy="78" rx="2.4" ry="3" fill="${INK}"/>
    <circle cx="91.8" cy="77" r=".9" fill="#fff"/><circle cx="109.8" cy="77" r=".9" fill="#fff"/>
    <path d="M100 80 q-3 6 0 8" stroke="#c4835c" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M100 91 Q90 86 82 91 Q75 95 70 87 Q72 98 84 98 Q94 98 100 94 Q106 98 116 98 Q128 98 130 87 Q125 95 118 91 Q110 86 100 91 Z" fill="${INK}"/>
    <path d="M94 100 q6 3 12 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="60" rx="30" ry="6.5" fill="${INK}"/>
    <path d="M83 60 L85 14 Q100 8 115 14 L117 60 Z" fill="#231c27" ${O}/>
    <path d="M88 18 L87 56" stroke="#4a4152" stroke-width="3" stroke-linecap="round"/>
    <path d="M84 48 L116 48 L117 58 L83 58 Z" fill="#b8263c" ${Ow(2)}/>
    <circle cx="111" cy="53" r="3" fill="#f0bf4c"/>
  </svg>`,

  fox: () => `
  <svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
    ${shadow}
    <path d="M118 210 C 160 210, 182 160, 160 112 C 152 96, 140 104, 146 118 C 160 156, 140 186, 112 190 Z" fill="#e8762b" ${O}/>
    <path d="M160 112 C 152 96, 140 104, 146 118 C 150 128, 151 136, 150 142 C 166 132, 168 120, 160 112 Z" fill="#fbf3e6" ${O}/>
    <path d="M89 184 L87 272 L98 272 L100 200 L102 272 L113 272 L111 184 Z" fill="#3a3540" ${O}/>
    <path d="M86 268 h13 v8 q0 9 -8 9 h-16 q-6 0 -4 -6 q3 -5 15 -11 z" fill="${INK}" ${O}/>
    <path d="M101 268 h13 v8 q0 9 -8 9 h-2 q-6 0 -4 -6 z" fill="${INK}" ${O}/>
    <path d="M77 118 Q100 108 123 118 L118 186 Q100 192 82 186 Z" fill="#fbf3e6" ${O}/>
    <path d="M80 124 Q90 120 96 124 L98 186 Q90 188 83 186 Z" fill="#3a3540" ${O}/>
    <path d="M120 124 Q110 120 104 124 L102 186 Q110 188 117 186 Z" fill="#2c2832" ${O}/>
    <path d="M97 118 L100 125 L103 118 L104 166 L100 172 L96 166 Z" fill="#d23a3f" ${Ow(2)}/>
    <path d="M84 140 Q100 156 116 140" stroke="#f0bf4c" stroke-width="2.6" fill="none" stroke-dasharray="3 1.5"/>
    <circle cx="100" cy="153" r="3.2" fill="#f6d36b" ${Ow(1.5)}/>
    <g fill="#f0bf4c"><circle cx="90" cy="150" r="1.8"/><circle cx="90" cy="162" r="1.8"/><circle cx="110" cy="150" r="1.8"/><circle cx="110" cy="162" r="1.8"/></g>
    <path d="M122 122 L136 150 L118 172" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M122 122 L136 150 L118 172" fill="none" stroke="#fbf3e6" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M78 122 L62 150 L66 176" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M78 122 L62 150 L66 176" fill="none" stroke="#fbf3e6" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M63 160 L69 162" stroke="#e8762b" stroke-width="9" stroke-linecap="round"/>
    <path d="M66 178 L58 196" stroke="#3a2312" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M58 196 C 40 230, 70 240, 52 270 S 24 282, 30 262" fill="none" stroke="#5e3a1d" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="66" cy="177" r="6.5" fill="#2c2228" ${O}/>
    <circle cx="117" cy="172" r="6.5" fill="#2c2228" ${O}/>
    <path d="M72 64 L64 22 L92 50 Z" fill="#e8762b" ${O}/><path d="M71 56 L67 32 L84 50 Z" fill="#2c2228"/>
    <path d="M128 64 L136 22 L108 50 Z" fill="#e8762b" ${O}/><path d="M129 56 L133 32 L116 50 Z" fill="#2c2228"/>
    <path d="M66 70 Q66 46 100 44 Q134 46 134 70 Q132 92 118 104 L104 118 Q100 121 96 118 L82 104 Q68 92 66 70 Z" fill="#e8762b" ${O}/>
    <path d="M70 80 Q80 96 100 98 Q120 96 130 80 Q128 96 116 106 L104 118 Q100 121 96 118 L84 106 Q72 96 70 80 Z" fill="#fbf3e6"/>
    <path d="M66 70 Q66 46 100 44 Q134 46 134 70 Q132 92 118 104 L104 118 Q100 121 96 118 L82 104 Q68 92 66 70 Z" fill="none" ${O}/>
    <path d="M80 74 Q88 68 95 75 Q88 78 80 74 Z" fill="#7ad08f" ${Ow(1.8)}/><path d="M120 74 Q112 68 105 75 Q112 78 120 74 Z" fill="#7ad08f" ${Ow(1.8)}/>
    <path d="M88 71 v6 M112 71 v6" stroke="${INK}" stroke-width="2.2"/>
    <path d="M78 66 l17 4 M122 66 l-17 4" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M95 110 q5 -4 10 0 q-5 6 -10 0z" fill="${INK}"/>
    <path d="M92 116 q8 5 16 -2" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M78 48 Q100 40 122 48 L120 34 Q100 26 80 34 Z" fill="#2c2832" ${O}/>
    <path d="M80 40 Q100 34 120 40 L121 46 Q100 40 79 46 Z" fill="#b8263c"/>
    <path d="M64 50 Q100 38 136 50 Q100 46 64 50 Z" fill="#2c2832" ${Ow(2.2)}/>
  </svg>`,

  conductor: () => `
  <svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
    ${shadow}
    <g fill="#4d7cc7" opacity=".85"><path d="M150 52 v-20 l12 -4 v20" stroke="#4d7cc7" stroke-width="2.4" fill="none"/><ellipse cx="146" cy="52" rx="5" ry="3.6"/><ellipse cx="158" cy="48" rx="5" ry="3.6"/><path d="M30 120 v-18 l2 0" stroke="#4d7cc7" stroke-width="2.4"/><ellipse cx="27" cy="120" rx="5" ry="3.6"/></g>
    <path d="M86 176 L72 250 L96 212 Z" fill="#15121a" ${O}/><path d="M114 176 L130 250 L104 212 Z" fill="#15121a" ${O}/>
    <path d="M89 180 L87 272 L98 272 L100 198 L102 272 L113 272 L111 180 Z" fill="#221d28" ${O}/>
    <path d="M86 268 h13 v8 q0 9 -8 9 h-16 q-6 0 -4 -6 q3 -5 15 -11 z" fill="${INK}" ${O}/>
    <path d="M101 268 h13 v8 q0 9 -8 9 h-2 q-6 0 -4 -6 z" fill="${INK}" ${O}/>
    <path d="M76 112 Q100 102 124 112 L118 186 Q100 192 82 186 Z" fill="#221d28" ${O}/>
    <path d="M90 108 L100 168 L110 108 Z" fill="#f8f5ee" ${O}/>
    <path d="M92 110 l8 5 l8 -5 v9 l-8 -5 l-8 5 z" fill="#f8f5ee" ${Ow(1.8)}/>
    <path d="M94 128 L106 128 L104 150 L96 150 Z" fill="#ebe6da"/>
    <path d="M124 116 L148 90 L160 56" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M124 116 L148 90 L160 56" fill="none" stroke="#221d28" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M161 52 L186 14" stroke="#f8f5ee" stroke-width="3" stroke-linecap="round"/><path d="M161 52 L186 14" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" opacity=".25"/>
    <circle cx="160" cy="54" r="6.5" fill="#f2c39c" ${O}/>
    <path d="M178 6 q14 10 8 26 M190 20 q8 10 2 22" stroke="#4d7cc7" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>
    <path d="M76 116 L52 104 L40 80" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M76 116 L52 104 L40 80" fill="none" stroke="#221d28" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40 80 l-8 -10 M40 80 l-3 -13 M40 80 l3 -13 M40 80 l8 -9" stroke="#f2c39c" stroke-width="4" stroke-linecap="round"/>
    <circle cx="40" cy="80" r="6" fill="#f2c39c" ${O}/>
    <rect x="94" y="94" width="12" height="16" fill="#e6b08a" ${O}/>
    <path d="M70 70 Q58 50 74 36 Q78 18 98 24 Q112 10 126 26 Q144 30 136 52 Q148 66 132 76 Q120 60 100 58 Q80 60 70 70 Z" fill="#f4f2f6" ${O}/>
    <ellipse cx="100" cy="76" rx="16" ry="22" fill="#f2c39c" ${O}/>
    <path d="M100 56 a16 22 0 0 1 16 20 a16 22 0 0 1 -8 19 q6 -18 -8 -39z" fill="#e3ab84"/>
    <path d="M86 66 q6 -6 12 0 M104 66 q6 -6 12 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M88 74 q4 3 8 0 M106 74 q4 3 8 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M100 74 q-4 9 1 12" stroke="#c4835c" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="92" rx="5" ry="3.5" fill="#5a1a24"/>
    <path d="M74 44 Q66 40 72 32 M128 40 Q138 34 134 26" stroke="#d8d4de" stroke-width="2" fill="none"/>
  </svg>`,

  noir: () => `
  <svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
    ${shadow}
    <path d="M90 230 L88 272 L98 272 L100 232 L102 272 L112 272 L110 230 Z" fill="#2a2a30" ${O}/>
    <path d="M85 268 h14 v8 q0 9 -8 9 h-17 q-6 0 -4 -6 q3 -5 15 -11 z" fill="${INK}" ${O}/>
    <path d="M101 268 h13 v8 q0 9 -8 9 h-2 q-6 0 -4 -6 z" fill="${INK}" ${O}/>
    <path d="M74 112 Q100 100 126 112 L132 238 Q100 246 68 238 Z" fill="#5b5b64" ${O}/>
    <path d="M100 108 L126 112 L132 238 Q116 242 100 243 Z" fill="#4a4a52"/>
    <path d="M74 112 Q100 100 126 112 L132 238 Q100 246 68 238 Z" fill="none" ${O}/>
    <path d="M100 150 L100 240" stroke="${INK}" stroke-width="2"/>
    <rect x="70" y="168" width="60" height="9" fill="#3e3e46" ${Ow(2)}/>
    <rect x="94" y="166" width="12" height="13" rx="2" fill="none" stroke="#b8b8c2" stroke-width="2.4"/>
    <g fill="#2a2a30"><circle cx="92" cy="140" r="2.5"/><circle cx="108" cy="140" r="2.5"/><circle cx="92" cy="190" r="2.5"/><circle cx="108" cy="190" r="2.5"/></g>
    <path d="M90 108 L100 140 L110 108 Z" fill="#e9e7e2" ${O}/>
    <path d="M97 112 L103 112 L104 136 L100 141 L96 136 Z" fill="#d22b36" ${Ow(1.8)}/>
    <path d="M74 112 L86 92 L96 108 L88 132 Z" fill="#6c6c76" ${O}/><path d="M126 112 L114 92 L104 108 L112 132 Z" fill="#55555e" ${O}/>
    <path d="M126 118 L136 160 L124 186" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M126 118 L136 160 L124 186" fill="none" stroke="#55555e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M74 118 L62 150 L58 176" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M74 118 L62 150 L58 176" fill="none" stroke="#5b5b64" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M58 180 L36 250" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M36 250 l-4 10 l7 -3 z" fill="${INK}"/>
    <circle cx="58" cy="180" r="7" fill="#e9c4a2" ${O}/>
    <rect x="94" y="92" width="12" height="16" fill="#d9b08e" ${O}/>
    <ellipse cx="100" cy="78" rx="17" ry="21" fill="#e9c4a2" ${O}/>
    <path d="M100 57 a17 21 0 0 1 17 20 a17 21 0 0 1 -9 18 q6 -16 -8 -38z" fill="#d6aa86"/>
    <path d="M84 84 Q100 104 116 84 Q114 98 100 100 Q86 98 84 84 Z" fill="#b99a84" opacity=".5"/>
    <path d="M83 62 L117 62 L117 76 Q100 72 83 76 Z" fill="#1d1720" opacity=".55"/>
    <ellipse cx="92" cy="72" rx="2.6" ry="1.6" fill="#f8f5ee"/><ellipse cx="108" cy="72" rx="2.6" ry="1.6" fill="#f8f5ee"/>
    <path d="M94 92 q6 2 12 -1" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M62 62 Q100 50 140 58 Q132 66 100 66 Q72 68 62 62 Z" fill="#2e2e35" ${O}/>
    <path d="M78 58 L82 30 Q100 18 120 30 L122 56 Z" fill="#3a3a42" ${O}/>
    <path d="M96 22 Q100 30 104 22" stroke="${INK}" stroke-width="2.4" fill="none"/>
    <path d="M79 48 L121 48 L122 56 L78 58 Z" fill="#1d1720"/>
  </svg>`,

  cat: () => `
  <svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
    ${shadow}
    <path d="M128 280 C 176 282, 182 230, 160 214 C 150 206, 140 214, 150 222 C 166 236, 156 262, 120 270 Z" fill="#17141c" ${O}/>
    <path d="M68 284 Q60 210 82 168 Q100 150 118 168 Q140 210 132 284 Z" fill="#17141c" ${O}/>
    <path d="M88 180 Q100 172 112 180 Q116 220 108 260 Q100 266 92 260 Q84 220 88 180 Z" fill="#2c2734"/>
    <path d="M78 284 q6 -14 14 0 M108 284 q6 -14 14 0" fill="#17141c" ${O}/>
    <path d="M82 168 Q70 150 58 134" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M82 168 Q70 150 58 134" fill="none" stroke="#17141c" stroke-width="10" stroke-linecap="round"/>
    <path d="M56 132 L44 112" stroke="#3a2312" stroke-width="5" stroke-linecap="round"/>
    <path d="M44 112 C 20 90, 0 120, 16 150 S 40 180, 18 196" fill="none" stroke="#6e4424" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="57" cy="133" r="7.5" fill="#17141c" ${O}/>
    <path d="M90 158 l10 6 l10 -6 v9 l-10 -6 l-10 6 z" fill="#c8303c" ${Ow(1.8)}/>
    <path d="M70 92 L62 40 L96 72 Z" fill="#17141c" ${O}/><path d="M70 82 L67 54 L86 72 Z" fill="#4a3346"/>
    <path d="M130 92 L138 40 L104 72 Z" fill="#17141c" ${O}/><path d="M130 82 L133 54 L114 72 Z" fill="#4a3346"/>
    <ellipse cx="100" cy="112" rx="38" ry="44" fill="#17141c" ${O}/>
    <path d="M72 96 Q86 80 100 82" stroke="#3a3446" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M78 108 Q88 98 98 108 Q88 116 78 108 Z" fill="#4fd17a" ${Ow(1.6)}/>
    <path d="M102 108 Q112 98 122 108 Q112 116 102 108 Z" fill="#4fd17a" ${Ow(1.6)}/>
    <path d="M88 100 v16 M112 100 v16" stroke="${INK}" stroke-width="3"/>
    <circle cx="112" cy="108" r="13" fill="none" stroke="#f0bf4c" stroke-width="3"/>
    <path d="M124 114 Q136 140 128 160" stroke="#f0bf4c" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>
    <path d="M76 98 l18 6 M124 98 l-18 6" stroke="#2c2734" stroke-width="3" stroke-linecap="round"/>
    <path d="M96 124 l4 4 l4 -4 z" fill="#c76b84"/>
    <path d="M92 132 q8 6 16 0" stroke="#5b5168" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M58 122 l26 4 M58 132 l26 0 M142 122 l-26 4 M142 132 l-26 0" stroke="#bfb8cc" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,
};
