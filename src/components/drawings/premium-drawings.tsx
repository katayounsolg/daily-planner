"use client";

// Original, pastel, seven-slot portraits. Slot IDs stay compatible with the
// existing task-to-drawing links when a member changes their chosen drawing.
type Props = { isColored: (id: string) => boolean; bonusCount: number; sad: boolean };
const ids = ["hat", "brim", "face", "left-lens", "right-lens", "beard", "shirt"];
function sections(items: [string, string][]) {
  return items.map(([label, color], i) => ({ id: ids[i], label, color }));
}
const ink = "#58483D";
const blank = "#FFFCF6";
const cls = "mx-auto h-auto w-full max-w-[330px]";
function colors(palette: ReturnType<typeof sections>, isColored: Props["isColored"]) {
  return (id: string) => isColored(id) ? palette.find((s) => s.id === id)?.color ?? blank : blank;
}

const bakerSections = sections([
  ["Chef's hat", "#F5D99A"], ["Inner ears", "#EEB8BC"], ["Fur & paws", "#F5E0BF"],
  ["Neck scarf", "#B6D4C0"], ["Mixing bowl", "#BDCBE8"], ["Apron", "#D7B5D9"], ["Shirt", "#F4C0B4"],
]);
function BunnyBaker({ isColored, bonusCount, sad }: Props) {
  const c = colors(bakerSections, isColored);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Bunny baker with seven coloring sections" className={cls}>
      <g stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        {/* Ears, sleeves, apron and head. */}
        <path d="M92 121 Q61 70 84 25 Q99 4 120 31 Q137 62 125 116 Z M196 116 Q186 64 207 30 Q224 7 241 27 Q263 74 226 122 Z" fill={c("face")}/>
        <path d="M101 101 Q83 69 98 37 Q107 24 115 45 Q124 69 114 105 Z M207 105 Q201 67 220 38 Q228 28 232 47 Q241 75 216 106 Z" fill={c("brim")} strokeWidth="2.5"/>
        <path d="M118 229 Q76 239 70 286 L65 332 H255 L250 286 Q240 241 204 229 Z" fill={c("shirt")}/>
        <path d="M120 239 L136 252 L129 279 L191 279 L182 252 L200 239 L219 268 L229 332 L92 332 L102 268 Z" fill={c("beard")}/>
        <path d="M141 302 H180 V320 Q160 328 141 320 Z" fill="none" strokeWidth="2"/>
        <path d="M68 162 Q70 110 112 102 Q159 86 208 103 Q250 111 252 162 Q254 213 213 231 Q160 249 108 231 Q67 213 68 162 Z" fill={c("face")}/>
        <path d="M108 230 Q160 246 212 230 L207 249 Q160 265 113 249 Z" fill={c("left-lens")}/>
        <path d="M160 246 Q180 240 193 259 L180 266 L165 255 Z" fill={c("left-lens")} strokeWidth="2.5"/>
        {/* Puffy chef hat with brim. */}
        <path d="M99 118 L98 100 Q72 100 74 78 Q77 55 101 55 Q107 35 128 40 Q151 13 178 37 Q209 25 218 51 Q243 48 247 73 Q250 96 222 102 L221 118 Z" fill={c("hat")}/>
        <path d="M99 102 Q160 93 222 102 L220 121 Q160 112 100 121 Z" fill={c("hat")}/>
        <path d="M122 91 L121 73 M160 88 L160 63 M199 91 L200 73" fill="none" strokeWidth="2.3" opacity=".8"/>
        {/* Paws and mixing bowl. */}
        <path d="M96 276 Q82 258 72 272 Q66 287 87 298 L105 302 Z M224 276 Q238 258 248 272 Q254 287 233 298 L215 302 Z" fill={c("face")}/>
        <path d="M101 274 H219 Q214 313 190 325 H130 Q106 313 101 274 Z" fill={c("right-lens")}/>
        <ellipse cx="160" cy="274" rx="59" ry="12" fill={c("right-lens")}/>
        <path d="M115 283 Q160 296 205 283 M133 311 H187" fill="none" strokeWidth="2"/>
        <path d={sad ? "M113 167 Q123 158 134 164 M186 164 Q197 158 208 167" : "M116 166 Q123 172 131 166 M189 166 Q197 172 204 166"} fill="none" strokeWidth="3"/>
        <path d="M153 184 Q160 177 167 184 L160 190 Z" fill="#A98780" strokeWidth="1.8"/>
        <path d={sad ? "M149 205 Q160 194 171 205" : "M147 194 Q153 203 160 190 Q167 203 173 194"} fill="none" strokeWidth="2.5"/>
      </g>
      {isColored("face") && <g fill="#E8A6A5" opacity=".65"><ellipse cx="105" cy="185" rx="9" ry="4"/><ellipse cx="215" cy="185" rx="9" ry="4"/></g>}
      {sad && <path d="M207 177 Q197 191 207 196 Q218 191 207 177" fill="#8DBBE1"/>}
      {bonusCount >= 1 && <g stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M33 332 L70 241" stroke="#B0876B" strokeWidth="7" fill="none"/><path d="M71 244 Q87 215 78 203 Q68 193 57 216 Q50 236 71 244 Z M71 244 Q66 214 78 203 Q84 226 71 244" fill="none"/>
      </g>}
      {bonusCount >= 2 && <g stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M250 301 L296 301 L290 335 H256 Z" fill="#D9B9E0"/><path d="M249 301 Q240 287 257 281 Q248 268 270 265 Q289 264 289 281 Q306 286 297 301 Z" fill="#F2B7B6"/><path d="M262 311 L265 329 M273 311 V329 M285 311 L282 329" fill="none" strokeWidth="1.8"/><circle cx="274" cy="265" r="5" fill="#E29D9D"/>
      </g>}
      {bonusCount >= 3 && <g stroke={ink} strokeWidth="2.2" strokeLinejoin="round"><path d="M207 52 Q217 43 226 53 Q236 41 244 52 Q248 62 226 74 Q203 62 207 52 Z" fill="#D9A6BC"/></g>}
    </svg>
  );
}

const owlSections = sections([
  ["Night cap", "#BFAAD5"], ["Cap band", "#F3CC97"], ["Feathers", "#D8BEA7"],
  ["Eye patches", "#F6E3B7"], ["Beak & feet", "#F4CA89"], ["Scarf", "#DCAABA"], ["Wings & chest", "#ABCAC6"],
]);
function Stargazer({ isColored, bonusCount, sad }: Props) {
  const c = colors(owlSections, isColored);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Stargazing owl with seven coloring sections" className={cls}>
      <g stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M113 280 Q97 304 91 325 Q102 342 140 330 L145 299 Z M175 299 L180 330 Q218 342 229 325 Q223 304 207 280 Z" fill={c("right-lens")}/>
        <path d="M107 324 L110 333 M124 324 L126 333 M194 324 L196 333 M210 324 L212 333" fill="none" strokeWidth="2"/>
        <path d="M106 204 Q68 229 64 265 Q65 302 101 314 Q160 339 219 314 Q255 302 256 265 Q252 229 214 204 Z" fill={c("shirt")}/>
        <path d="M82 240 Q45 265 81 301 Q100 317 115 304 Q98 268 82 240 Z M238 240 Q275 265 239 301 Q220 317 205 304 Q222 268 238 240 Z" fill={c("shirt")}/>
        <path d="M126 277 Q138 291 150 277 M170 277 Q182 291 194 277 M148 302 Q160 316 172 302" fill="none" strokeWidth="2.3"/>
        <path d="M76 124 L65 78 L112 96 Q160 75 208 96 L255 78 L244 124 Q264 160 248 191 Q224 235 160 239 Q96 235 72 191 Q56 160 76 124 Z" fill={c("face")}/>
        <path d="M80 149 Q96 110 133 122 Q157 126 160 150 Q164 126 188 122 Q224 110 240 149 Q252 190 215 207 Q186 220 160 195 Q134 220 105 207 Q68 190 80 149 Z" fill={c("left-lens")}/>
        <path d="M146 173 Q160 165 174 173 L160 196 Z" fill={c("right-lens")}/>
        <path d={sad ? "M102 154 Q113 146 126 155 M194 155 Q207 146 219 154" : "M104 155 Q115 169 126 155 M194 155 Q205 169 216 155"} fill="none" strokeWidth="3.2"/>
        <path d="M113 231 Q160 243 207 231 L211 252 Q160 266 109 252 Z" fill={c("beard")}/>
        <path d="M193 253 Q215 253 222 277 L208 285 Q205 268 189 260 Z" fill={c("beard")}/>
        {/* Slouching stargazer cap. */}
        <path d="M80 110 Q70 46 151 30 Q220 16 256 72 Q272 99 257 108 Q242 85 225 83 L236 111 Z" fill={c("hat")}/>
        <path d="M77 106 Q158 90 239 106 L238 126 Q160 112 78 126 Z" fill={c("brim")}/>
        <circle cx="257" cy="110" r="11" fill={c("brim")} strokeWidth="2.5"/>
        <path d="M153 59 L160 67 L169 59 L165 71 L173 78 L161 77 L154 87 L151 75 L140 72 L150 67 Z" fill={c("brim")} strokeWidth="2"/>
      </g>
      {sad && <path d="M219 166 Q209 181 219 185 Q229 181 219 166" fill="#8DBBE1"/>}
      {bonusCount >= 1 && <g stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M53 284 L32 341 M53 284 L77 341 M53 284 V341" fill="none" stroke="#A98770" strokeWidth="4"/>
        <path d="M26 269 L96 218 L106 233 L38 285 Z" fill="#B5CCE6"/><path d="M19 266 L35 287 L47 279 L31 258 Z" fill="#D4BAE6"/><path d="M91 214 L110 236 L118 230 L99 208 Z" fill="#F2D1A0"/><circle cx="53" cy="284" r="6" fill="#E5A9B6"/>
      </g>}
      {bonusCount >= 2 && <g stroke={ink} strokeWidth="2"><path d="M280 142 Q254 158 270 183 Q286 203 307 184 Q272 193 280 142 Z" fill="#F5D397"/></g>}
      {bonusCount >= 3 && <g fill="#F3D28B" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"><path d="M288 78 L292 88 L303 89 L295 96 L297 107 L288 101 L278 107 L280 96 L272 89 L284 88 Z"/><path d="M38 131 L41 139 L50 141 L43 146 L45 154 L38 149 L31 154 L33 146 L26 141 L35 139 Z"/></g>}
    </svg>
  );
}

const duckSections = sections([
  ["Rain hat", "#F4D597"], ["Hat brim", "#E6B1B6"], ["Feathers & hands", "#F7E5BC"],
  ["Beak", "#EEB482"], ["Boots", "#B9C9E6"], ["Coat details", "#C9B4DC"], ["Raincoat", "#B8D5BD"],
]);
function RainyExplorer({ isColored, bonusCount, sad }: Props) {
  const c = colors(duckSections, isColored);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Rainy-day duck explorer with seven coloring sections" className={cls}>
      <g stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M105 286 L145 286 L145 330 Q134 344 84 337 Q73 330 88 318 L105 312 Z M175 286 L215 286 L215 312 L232 318 Q247 330 236 337 Q186 344 175 330 Z" fill={c("right-lens")}/>
        <path d="M90 328 H142 M178 328 H230" fill="none" strokeWidth="2"/>
        <path d="M112 218 Q80 223 73 253 L63 288 Q69 305 88 300 L101 280 L91 319 Q160 334 229 319 L219 280 L232 300 Q251 305 257 288 L247 253 Q240 223 208 218 Z" fill={c("shirt")}/>
        <path d="M73 275 Q88 268 103 279 L96 302 Q79 310 68 299 Q62 292 73 275 Z M217 279 Q232 268 247 275 Q258 292 252 299 Q241 310 224 302 Z" fill={c("face")}/>
        <path d="M110 240 L160 257 L210 240 L201 257 L160 272 L119 257 Z" fill={c("beard")}/>
        <path d="M160 270 V325" fill="none" strokeWidth="2.5"/><path d="M111 291 L138 296 L133 309 L106 305 Z M182 296 L209 291 L214 305 L187 309 Z" fill={c("beard")} strokeWidth="2.3"/>
        <g fill={c("beard")} strokeWidth="2"><circle cx="171" cy="281" r="4"/><circle cx="171" cy="299" r="4"/><circle cx="171" cy="317" r="4"/></g>
        <path d="M72 155 Q70 100 115 87 Q160 74 205 87 Q250 100 248 155 Q266 198 229 220 Q199 239 160 239 Q121 239 91 220 Q54 198 72 155 Z" fill={c("face")}/>
        <path d="M135 179 Q160 164 185 179 Q211 193 185 207 Q160 217 135 207 Q109 193 135 179 Z" fill={c("left-lens")}/>
        <path d={sad ? "M140 196 Q160 182 180 196" : "M135 193 Q160 201 185 193"} fill="none" strokeWidth="2.6"/>
        <path d={sad ? "M105 159 Q115 150 125 157 M195 157 Q205 150 215 159" : "M111 155 L111 160 M209 155 L209 160"} fill="none" strokeWidth="3.2"/>
        {/* Rounded rain hat with broad brim. */}
        <path d="M84 107 Q88 38 160 37 Q232 38 236 107 Z" fill={c("hat")}/>
        <path d="M75 100 Q160 73 245 100 Q274 112 267 129 Q259 144 238 131 Q159 110 82 131 Q61 144 53 129 Q46 112 75 100 Z" fill={c("brim")}/>
        <path d="M99 73 Q160 57 221 73" fill="none" strokeWidth="2.3" opacity=".8"/>
      </g>
      {isColored("face") && <g fill="#E8A6A5" opacity=".6"><ellipse cx="101" cy="179" rx="9" ry="4"/><ellipse cx="219" cy="179" rx="9" ry="4"/></g>}
      {sad && <path d="M218 164 Q210 179 218 183 Q227 179 218 164" fill="#8DBBE1"/>}
      {bonusCount >= 1 && <g stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M46 317 V216 Q53 205 61 214 Q67 226 58 232" fill="none" stroke="#A98770" strokeWidth="5"/>
        <path d="M14 218 Q21 173 46 163 Q76 169 86 218 Q67 207 54 218 Q32 207 14 218 Z" fill="#C5B1D9"/><path d="M46 164 Q29 189 27 215 M46 164 Q63 187 68 215" fill="none" strokeWidth="2"/>
      </g>}
      {bonusCount >= 2 && <g stroke={ink} strokeWidth="2"><path d="M244 334 Q251 325 267 329 Q281 320 290 329 Q309 330 308 340 Q302 348 283 343 Q268 351 254 342 Q241 345 244 334 Z" fill="#B6D3E5"/><path d="M267 337 H283 M289 335 H299" stroke="#EDF3F5" strokeWidth="2.5" strokeLinecap="round"/></g>}
      {bonusCount >= 3 && <g stroke={ink} strokeWidth="2" strokeLinejoin="round"><path d="M244 62 Q231 52 241 45 Q253 44 257 58 Q267 46 276 53 Q282 65 263 68 Q278 75 270 83 Q258 88 254 72 Q243 85 233 79 Q224 68 244 62 Z" fill="#E6A7B8"/><circle cx="254" cy="65" r="5" fill="#F2D18C"/></g>}
    </svg>
  );
}

export const premiumDrawingIds = ["bunny-baker", "stargazer", "rainy-explorer"] as const;
export type PremiumDrawingId = typeof premiumDrawingIds[number];
export const premiumDrawings = {
  "bunny-baker": { title: "The bunny baker", sections: bakerSections, Component: BunnyBaker },
  stargazer: { title: "The stargazing owl", sections: owlSections, Component: Stargazer },
  "rainy-explorer": { title: "The rainy-day explorer", sections: duckSections, Component: RainyExplorer },
};
export const isPremiumDrawing = (id: string): id is PremiumDrawingId => premiumDrawingIds.some((drawing) => drawing === id);
