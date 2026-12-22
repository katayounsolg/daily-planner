// The To-Do List feature: add, edit, complete, and delete tasks.
// Tasks are saved in the browser via our useLocalStorage hook.
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Trash2, Check, X, Plus, Palette, Highlighter, Eraser, MousePointer2, Undo2, Redo2 } from "lucide-react";
import { toast } from "sonner";
import {
  type Task,
  type Priority,
  type DailyArchive,
  STORAGE_KEYS,
  newId,
  todayKey,
} from "@/lib/app-data";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// How each priority looks as a colored badge.
const priorityBadge: Record<Priority, { label: string; variant: "destructive" | "default" | "secondary" }> = {
  high: { label: "High", variant: "destructive" },
  medium: { label: "Medium", variant: "default" },
  low: { label: "Low", variant: "secondary" },
};

// Used to sort tasks so higher priority shows first.
const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
type AnnotationStroke = {
  id: string;
  path: string;
  color: string;
  width: number;
  opacity: number;
  isEraser?: boolean;
};
const oldManSections = [
  { id: "hat", label: "Hat", color: "#EFA4A4" },
  { id: "brim", label: "Hat brim", color: "#F5C99C" },
  { id: "face", label: "Face", color: "#F6E5A0" },
  { id: "left-lens", label: "Left lens", color: "#B8D2ED" },
  { id: "right-lens", label: "Right lens", color: "#D7C2EB" },
  { id: "beard", label: "Beard", color: "#BBD9BD" },
  { id: "shirt", label: "Shirt", color: "#F5C99C" },
];


// Stable slot IDs keep existing task links and completed coloring progress intact when the user switches characters.
// The labels and colors are specific to the character.
const painterSections = [
  { id: "hat", label: "Beret", color: "#F8D38F" },
  { id: "brim", label: "Hair", color: "#BD9CCB" },
  { id: "face", label: "Face & skin", color: "#F6C8AC" },
  { id: "left-lens", label: "Earrings", color: "#EFA4B4" },
  { id: "right-lens", label: "Apron straps", color: "#B5C9AA" },
  { id: "beard", label: "Apron", color: "#C1A7A0" },
  { id: "shirt", label: "Shirt", color: "#F9DEA3" },
];

// Older archives predate daily character selection and represent the old man.
type IllustrationArchive = DailyArchive & { drawingId?: DrawingId };

function PainterDrawing({
  isColored,
  bonusCount,
  sad,
}: {
  isColored: (id: string) => boolean;
  bonusCount: number;
  sad: boolean;
}) {
  const color = (id: string) => isColored(id)
    ? painterSections.find((section) => section.id === id)?.color ?? "#FFFCF6"
    : "#FFFCF6";
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Painter girl with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Hair: side bun and back of the head. */}
        <path d="M104 150 C68 143 48 170 51 193 C54 222 83 239 110 222 C129 210 135 180 119 161 Z" fill={color("brim")}/>
        <path d="M94 108 C92 58 144 40 188 56 C224 68 244 99 237 147 L222 187 L110 185 Z" fill={color("brim")}/>
        {/* Skin includes the neck, both ears and the face. */}
        <path d="M137 194 L137 225 Q155 241 175 225 L175 194 Z" fill={color("face")}/>
        <path d="M98 131 C82 126 78 148 89 161 Q94 167 105 166 Z M224 130 C240 125 244 147 233 158 Q229 163 220 164 Z" fill={color("face")}/>
        <path d="M99 111 Q146 111 194 80 Q227 98 227 139 C226 176 195 207 161 208 C127 208 97 181 95 147 Q94 127 99 111 Z" fill={color("face")}/>
        {/* Shirt and sleeves. */}
        <path d="M137 222 Q103 226 82 247 L53 328 L260 328 L231 247 Q210 228 175 222 Q157 240 137 222 Z" fill={color("shirt")}/>
        <path d="M82 247 Q91 263 110 269 M231 247 Q222 263 204 269" fill="none" strokeWidth="2.5"/>
        {/* Two straps share one coloring section. */}
        <path d="M110 233 L124 228 L124 276 L110 276 Z M189 228 L203 233 L203 276 L189 276 Z" fill={color("right-lens")}/>
        {/* Apron with a softly rounded pocket. */}
        <path d="M103 270 L210 270 L216 328 L97 328 Z" fill={color("beard")}/>
        <path d="M139 292 L175 292 L175 303 Q175 316 157 316 Q139 316 139 303 Z" fill={color("beard")} strokeWidth="2.3"/>
        {/* Front hair has the same fill as the bun. */}
        <path d="M96 127 Q82 78 118 60 Q156 40 190 57 Q237 70 237 132 C211 124 197 111 183 88 C167 110 134 128 96 127 Z" fill={color("brim")}/>
        <path d="M110 113 Q143 108 164 86 M204 100 Q218 117 230 122" fill="none" strokeWidth="1.8" opacity=".45"/>
        {/* Tilted painter's beret. */}
        <path d="M115 58 L107 43" fill="none" strokeWidth="4"/>
        <path d="M66 118 C55 107 68 84 90 66 C116 43 153 25 184 25 C206 25 216 33 213 47 C208 67 180 87 150 104 C121 121 82 135 66 118 Z" fill={color("hat")}/>
        <path d="M78 115 C103 119 147 92 167 78" fill="none" strokeWidth="2" opacity=".36"/>
        {/* Both earrings color together. */}
        <circle cx="96" cy="166" r="7" fill={color("left-lens")}/>
        <circle cx="229" cy="163" r="5.5" fill={color("left-lens")}/>
        {/* Expression remains visible even before any task is linked. */}
        <path d={sad ? "M116 146 Q124 140 132 146 M188 146 Q196 140 204 146" : "M116 141 Q124 151 132 141 M188 141 Q196 151 204 141"} fill="none" strokeWidth="3"/>
        <path d={sad ? "M150 175 Q160 165 170 175" : "M151 170 Q160 179 169 170"} fill="none" strokeWidth="3"/>
        {isColored("face") && <g fill="#E9A5A0" stroke="none" opacity=".66"><ellipse cx="111" cy="158" rx="7" ry="3.5"/><ellipse cx="209" cy="158" rx="7" ry="3.5"/></g>}
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M205 147 Q195 162 205 166 Q215 162 205 147" fill="#8DBBE1"/>}
      {/* Reward 1: paintbrush. */}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 273 L46 223 L52 226 L35 276 Q31 281 27 273 Z" fill="#B5C9AA"/>
          <path d="M46 223 L50 213 L58 216 L52 226 Z" fill="#B8C7D6"/>
          <path d="M50 213 C43 202 55 194 61 187 C62 200 68 207 58 216 Z" fill="#F4C698"/>
        </g>
      )}
      {/* Reward 2: a palette with pastel paints. */}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinejoin="round">
          <path d="M14 302 C14 288 28 279 44 280 C64 280 78 292 76 307 Q75 316 64 315 Q57 313 57 320 C57 332 33 337 21 326 Q14 319 14 302 Z" fill="#F5D6A1"/>
          <circle cx="28" cy="298" r="4.5" fill="#EFA4B4" stroke="none"/>
          <circle cx="40" cy="290" r="4.5" fill="#B5C9AA" stroke="none"/>
          <circle cx="54" cy="292" r="4.5" fill="#BD9CCB" stroke="none"/>
          <circle cx="64" cy="302" r="4.5" fill="#B8D2ED" stroke="none"/>
          <ellipse cx="33" cy="319" rx="5.5" ry="4.5" fill="#FFFCF6"/>
        </g>
      )}
      {/* Reward 3: a little painted canvas on an easel. */}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M281 233 L281 220 L286 220 L286 233 M266 305 L261 332 L267 332 L274 305 M292 305 L299 332 L305 332 L299 305" fill="#D8B18F"/>
          <rect x="255" y="232" width="54" height="71" rx="3" fill="#FAE3B8"/>
          <path d="M260 294 L260 283 L275 267 L286 282 L295 272 L304 282 L304 298 L260 298 Z" fill="#B5C9AA" stroke="none"/>
          <circle cx="292" cy="248" r="7" fill="#EFA4B4" stroke="none"/>
          <rect x="251" y="301" width="62" height="6" rx="2" fill="#D8B18F"/>
        </g>
      )}
    </svg>
  );
}


type DrawingProps = {
  isColored: (id: string) => boolean;
  bonusCount: number;
  sad: boolean;
};

function makeSections(entries: [string, string][]) {
  return entries.map(([label, color], index) => ({ id: oldManSections[index].id, label, color }));
}

const catSections = makeSections([
  ["Inner ears", "#F1BDB4"], ["Fur patch", "#EFBC87"], ["Face & fur", "#F9DFB3"],
  ["Muzzle", "#F6E8CB"], ["Paws & tail tip", "#F7D1AD"], ["Scarf", "#E6A9B6"], ["Sweater", "#BBD4B5"],
]);
const gardenSections = makeSections([
  ["Sunhat", "#F5D59C"], ["Hat brim", "#F4C6A0"], ["Face & skin", "#F6C8AC"],
  ["Hair & braid", "#C0A4CE"], ["Apron straps", "#B4CFB7"], ["Apron", "#BCA8D2"], ["Shirt", "#D6E3B9"],
]);
const travelerSections = makeSections([
  ["Hat", "#F4CA9A"], ["Hat band", "#AFC9E8"], ["Face & skin", "#F4C6A8"],
  ["Hair", "#AC9187"], ["Backpack & straps", "#B5CFBC"], ["Beard", "#AC8E86"], ["Shirt", "#E7AEB6"],
]);
const musicianSections = makeSections([
  ["Hairband", "#ECA9BA"], ["Hair", "#BDA0CF"], ["Face & hands", "#F6C8AC"],
  ["Guitar body", "#F7D18C"], ["Guitar neck", "#DAAD85"], ["Guitar details", "#B99C8D"], ["Shirt", "#E9B7C7"],
]);
const foxSections = makeSections([
  ["Inner ears", "#F3BEAE"], ["Tail", "#EAB17E"], ["Face & fur", "#F4C58A"],
  ["Cheeks & tail tip", "#F5E0BE"], ["Bow tie", "#D9B0C0"], ["Apron", "#B6A19A"], ["Shirt", "#F3D89E"],
]);

function sectionColor(sections: typeof oldManSections, isColored: DrawingProps["isColored"], id: string) {
  return isColored(id) ? sections.find((section) => section.id === id)?.color ?? "#FFFCF6" : "#FFFCF6";
}

function CatDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  const color = (id: string) => sectionColor(catSections, isColored, id);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Reading cat with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Tail, sweater and paws below the face. */}
        <path d="M219 278 C280 298 290 259 270 244 C255 232 260 215 273 218 C299 224 309 258 292 288 C277 316 242 326 219 315 Z" fill={color("face")}/>
        <path d="M270 244 C255 232 260 215 273 218 Q291 222 298 241 L279 251 Q275 248 270 244 Z" fill={color("right-lens")}/>
        <path d="M116 215 Q80 232 73 273 L64 325 L248 325 L240 269 Q231 234 204 215 Z" fill={color("shirt")}/>
        <path d="M82 258 Q96 270 113 269 M238 258 Q223 270 208 269" fill="none" strokeWidth="2.5"/>
        <path d="M88 290 Q96 276 111 280 Q126 283 127 307 L126 325 L85 325 Z M192 307 Q193 283 208 280 Q223 276 231 290 L234 325 L193 325 Z" fill={color("right-lens")}/>
        <path d="M101 311 L101 320 M113 311 L113 320 M208 311 L208 320 M220 311 L220 320" fill="none" strokeWidth="2"/>
        {/* Ears, rounded head and orange forehead patch. */}
        <path d="M72 126 L83 37 L135 79 Q161 70 185 79 L238 37 L247 126 Q263 149 257 178 C252 212 208 235 160 235 C112 235 68 212 63 178 Q57 149 72 126 Z" fill={color("face")}/>
        <path d="M83 104 L90 54 L126 83 Q101 89 83 104 Z M194 83 L230 54 L237 104 Q215 89 194 83 Z" fill={color("hat")}/>
        <path d="M165 76 Q200 80 218 89 Q238 101 247 126 Q260 145 257 165 Q209 173 183 157 Q159 132 165 76 Z" fill={color("brim")}/>
        {/* Lower muzzle and cheeks are a single cream piece. */}
        <path d="M66 173 Q89 152 116 164 Q140 176 160 165 Q181 176 205 164 Q232 152 254 173 Q247 215 210 226 Q160 244 110 226 Q74 215 66 173 Z" fill={color("left-lens")}/>
        <path d="M111 224 Q160 244 209 224 L219 243 Q161 263 101 243 Z" fill={color("beard")}/>
        <path d="M207 228 Q232 240 243 261 L227 276 Q217 255 203 247 Z" fill={color("beard")}/>
        <path d={sad ? "M111 145 Q121 138 131 145 M189 145 Q199 138 209 145" : "M121 141 L121 145 M199 141 L199 145"} fill="none"/>
        <path d="M153 166 Q160 162 167 166 L160 173 Z" fill="#84685D" strokeWidth="1.8"/>
        <path d={sad ? "M149 192 Q160 181 171 192" : "M147 177 Q150 184 160 173 Q170 184 173 177"} fill="none" strokeWidth="2.5"/>
        <path d="M91 164 L46 155 M91 175 L43 178 M229 164 L274 155 M229 175 L277 178" fill="none" strokeWidth="2.8"/>
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M210 151 Q200 165 210 169 Q220 165 210 151" fill="#8DBBE1"/>}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinejoin="round">
          <path d="M81 272 L135 282 L135 337 L80 326 L22 337 L22 282 Z" fill="#F5E4BD"/>
          <path d="M20 277 Q52 274 80 290 Q108 274 140 277 L140 332 Q107 330 80 344 Q53 330 20 332 Z" fill="#AFCFB9"/>
          <path d="M80 290 L80 344" fill="none"/>
          <path d="M31 291 L65 300 M31 300 L65 309 M94 300 L129 291 M94 309 L129 300" fill="none" stroke="#F5E4BD" strokeWidth="3"/>
        </g>
      )}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M274 295 Q300 284 302 301 Q302 319 276 320" fill="none"/>
          <path d="M231 287 L279 287 L274 316 Q270 329 255 329 Q239 329 236 316 Z" fill="#E8ACB9"/>
          <path d="M248 302 Q252 296 256 302 Q261 296 265 302 Q265 307 256 312 Q247 308 248 302 Z" fill="#F8DBB6" strokeWidth="1.5"/>
          <path d="M225 330 L286 330 Q280 337 255 337 Q231 337 225 330 Z" fill="#F5DDB3"/>
        </g>
      )}
      {bonusCount >= 3 && (
        <g fill="none" stroke="#66534A" strokeWidth="4" strokeLinecap="round">
          <circle cx="121" cy="143" r="30"/><circle cx="199" cy="143" r="30"/>
          <path d="M151 143 Q160 136 169 143 M91 141 L72 136 M229 141 L248 136"/>
        </g>
      )}
    </svg>
  );
}

function GardenDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  const color = (id: string) => sectionColor(gardenSections, isColored, id);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Gardener with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Hair and braid. */}
        <path d="M96 119 Q85 54 160 55 Q229 55 235 116 L230 179 Q224 202 196 201 L123 201 Q97 201 95 177 Z" fill={color("left-lens")}/>
        <path d="M214 166 Q236 166 240 185 Q242 200 224 211 Q204 201 207 185 Z" fill={color("left-lens")}/>
        <path d="M225 204 Q246 211 239 230 Q232 245 216 240 Q205 226 213 214 Z" fill={color("left-lens")}/>
        <path d="M217 237 Q237 242 233 258 Q230 273 211 279 Q201 263 207 250 Z" fill={color("left-lens")}/>
        <path d="M207 277 L221 278" fill="none" strokeWidth="3.2"/>
        {/* Skin and shirt. */}
        <path d="M139 194 L139 225 Q160 241 181 225 L181 194 Z" fill={color("face")}/>
        <path d="M99 130 C83 127 82 151 95 161 L105 160 Z M221 130 C237 127 238 151 225 161 L215 160 Z" fill={color("face")}/>
        <path d="M97 123 Q108 91 160 88 Q211 91 223 123 L222 151 C220 184 195 207 160 207 C125 207 100 184 98 151 Z" fill={color("face")}/>
        <path d="M139 222 Q102 224 83 248 L55 328 L265 328 L237 248 Q218 224 181 222 Q160 237 139 222 Z" fill={color("shirt")}/>
        <path d="M83 248 Q95 264 112 269 M237 248 Q225 264 208 269" fill="none" strokeWidth="2.5"/>
        <path d="M111 233 L127 226 L127 269 L193 269 L193 226 L209 233 L209 283 L111 283 Z" fill={color("right-lens")}/>
        <path d="M107 278 L213 278 L219 328 L101 328 Z" fill={color("beard")}/>
        <path d="M142 295 L178 295 L178 308 Q160 322 142 308 Z" fill={color("beard")} strokeWidth="2.3"/>
        <path d="M98 126 Q91 91 126 78 Q163 63 194 80 Q225 94 226 126 Q193 124 161 99 Q136 126 98 126 Z" fill={color("left-lens")}/>
        {/* Broad straw hat, crown and brim separately colored. */}
        <path d="M82 93 Q93 23 160 24 Q227 23 238 93 Z" fill={color("hat")}/>
        <path d="M32 116 Q48 89 88 78 Q160 56 232 78 Q272 89 288 116 Q294 133 259 149 L230 126 Q211 101 160 101 Q109 101 90 126 L61 149 Q26 133 32 116 Z" fill={color("brim")}/>
        <path d="M43 118 Q160 68 277 118" fill="none" strokeWidth="2" opacity=".6"/>
        <path d={sad ? "M116 148 Q124 141 132 148 M188 148 Q196 141 204 148" : "M116 143 Q124 153 132 143 M188 143 Q196 153 204 143"} fill="none" strokeWidth="3"/>
        <path d={sad ? "M150 175 Q160 165 170 175" : "M151 170 Q160 179 169 170"} fill="none" strokeWidth="3"/>
        {isColored("face") && <g fill="#E8A4A0" stroke="none" opacity=".6"><ellipse cx="112" cy="160" rx="7" ry="3.5"/><ellipse cx="208" cy="160" rx="7" ry="3.5"/></g>}
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M205 149 Q195 163 205 167 Q215 163 205 149" fill="#8DBBE1"/>}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M42 280 Q43 248 44 217 M42 265 Q28 248 14 244 M44 255 Q57 234 70 230" fill="none" stroke="#658E68"/>
          <path d="M44 245 Q24 217 45 202 Q62 222 44 245 Z" fill="#A8CDA4"/>
          <path d="M36 263 Q12 261 8 239 Q31 238 36 263 Z M48 253 Q52 227 76 225 Q77 246 48 253 Z" fill="#B5D1A5"/>
          <path d="M15 284 L71 284 L63 336 L23 336 Z" fill="#E8A6A0"/>
          <rect x="11" y="276" width="64" height="13" rx="2" fill="#F4BAAA"/>
        </g>
      )}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M290 278 C317 261 323 290 301 306 L290 309" fill="none" strokeWidth="5"/>
          <path d="M251 285 L229 258 L221 264 L249 316 Z" fill="#BCA9D5"/>
          <path d="M215 260 L226 250 L233 258 L222 268 Z" fill="#D0BEDD"/>
          <path d="M257 277 Q279 253 293 277" fill="none"/>
          <path d="M247 277 Q270 267 294 277 L301 332 Q272 341 242 332 Z" fill="#CAB9E4"/>
          <path d="M247 277 Q270 285 294 277" fill="none" strokeWidth="2"/>
        </g>
      )}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M259 48 C246 26 232 30 238 47 Q240 57 255 59 C238 57 237 76 248 76 Q256 75 259 62 C262 75 273 79 279 69 Q281 61 265 59 C281 53 288 33 273 33 Q265 36 259 48 Z" fill="#F4C496"/>
          <path d="M259 48 L261 66 M259 48 L254 42 M259 48 L265 42" fill="none"/>
          <path d="M247 43 Q251 47 253 52 M273 44 Q268 49 266 53" fill="none" stroke="#E7A0A8"/>
        </g>
      )}
    </svg>
  );
}

function TravelerDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  const color = (id: string) => sectionColor(travelerSections, isColored, id);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Traveler with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Backpack, neck, shirt and shoulder straps. */}
        <path d="M55 326 L55 247 Q55 216 86 213 L130 214 L132 326 Z" fill={color("right-lens")}/>
        <path d="M66 240 Q68 224 87 224" fill="none" strokeWidth="2"/>
        <path d="M135 181 L129 224 Q149 239 178 225 L187 194 Z" fill={color("face")}/>
        <path d="M129 223 Q96 224 76 253 L58 328 L259 328 L242 255 Q225 229 178 225 Q151 241 129 223 Z" fill={color("shirt")}/>
        <path d="M76 253 Q85 271 102 279 M242 255 Q232 271 217 279" fill="none" strokeWidth="2.5"/>
        <path d="M100 232 Q109 224 121 224 L121 328 L106 328 Z M194 228 Q206 231 213 236 L213 328 L198 328 Z" fill={color("right-lens")}/>
        {/* Face at a slight three-quarter angle. */}
        <path d="M100 103 Q105 58 159 56 Q213 55 229 105 L230 140 L101 164 Z" fill={color("left-lens")}/>
        <path d="M123 119 Q156 86 216 95 L233 126 L233 149 L245 161 Q247 166 238 169 L231 169 Q230 196 214 211 Q194 227 163 219 Q130 210 113 173 L108 147 Z" fill={color("face")}/>
        <path d="M124 135 Q107 122 100 136 Q93 151 107 165 L121 169 Z" fill={color("face")}/>
        <path d="M108 145 Q115 143 117 152" fill="none" strokeWidth="2.3"/>
        <path d="M116 113 Q145 73 202 80 Q229 83 240 109 Q238 122 220 121 L210 105 Q176 126 147 115 L127 142 L118 139 Z" fill={color("left-lens")}/>
        <path d="M123 155 Q140 153 146 169 Q160 181 180 168 Q195 150 217 163 L232 169 Q230 197 214 211 Q193 232 162 221 Q130 209 123 190 Z" fill={color("beard")}/>
        <path d={sad ? "M195 188 Q207 179 217 189" : "M195 184 Q206 191 217 182"} fill="none" strokeWidth="2.8"/>
        <path d={sad ? "M201 141 Q208 136 215 141" : "M208 137 Q209 138 209 143"} fill="none" strokeWidth="3.5"/>
        {/* Tilted travel hat and its blue ribbon. */}
        <path d="M91 100 L96 56 Q98 45 111 39 L183 14 Q199 10 208 23 L239 73 Z" fill={color("hat")}/>
        <path d="M91 100 L94 72 L214 32 L239 73 Z" fill={color("brim")}/>
        <path d="M60 117 Q53 102 83 90 L226 49 Q254 44 265 58 Q274 72 248 82 L98 132 Q65 142 60 117 Z" fill={color("hat")}/>
        <path d="M69 118 Q159 83 255 63" fill="none" strokeWidth="1.8" opacity=".4"/>
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M218 145 Q209 160 218 164 Q227 160 218 145" fill="#8DBBE1"/>}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <path d="M120 247 L120 266 M198 247 L198 266" fill="none" stroke="#7C6557"/>
          <rect x="108" y="265" width="102" height="65" rx="9" fill="#ABC5E5"/>
          <path d="M134 265 L139 255 L169 255 L174 265 Z" fill="#C6D7EA"/>
          <circle cx="159" cy="298" r="23" fill="#E2CBBB"/>
          <circle cx="159" cy="298" r="15" fill="#91B9D7"/>
          <path d="M155 292 L161 286" fill="none" stroke="#DCE9F0" strokeWidth="3"/>
          <rect x="186" y="273" width="13" height="7" rx="2" fill="#F8E0AC"/>
        </g>
      )}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M30 275 L30 268 Q30 263 35 263 L48 263 Q53 263 53 268 L53 275" fill="none"/>
          <rect x="11" y="275" width="64" height="57" rx="8" fill="#F3CD91"/>
          <path d="M25 276 L25 331 M61 276 L61 331" fill="none" stroke="#AF8869"/>
          <rect x="29" y="291" width="27" height="15" rx="2" fill="#F6DFB1"/>
          <path d="M20 332 L20 337 M66 332 L66 337" fill="none" strokeWidth="4"/>
        </g>
      )}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
          <path d="M247 283 L268 276 L286 286 L309 277 L309 331 L286 340 L268 330 L247 337 Z" fill="#D3DFB2"/>
          <path d="M268 276 L268 330 M286 286 L286 340" fill="none"/>
          <path d="M252 310 L262 301 L278 312 L299 299 L304 309" fill="none" stroke="#E2AA8B" strokeWidth="3"/>
          <path d="M280 296 C267 285 271 276 278 276 Q288 276 288 285 Q286 290 280 296 Z" fill="#ECA6AB" strokeWidth="1.7"/>
          <circle cx="279.5" cy="283" r="2.8" fill="#F6DFB1" stroke="none"/>
        </g>
      )}
    </svg>
  );
}

function MusicianDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  const color = (id: string) => sectionColor(musicianSections, isColored, id);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Musician with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Side-swept hair and ponytail. */}
        <path d="M98 130 C62 128 37 161 48 195 C19 217 37 251 67 264 Q100 279 128 246 L140 152 Z" fill={color("brim")}/>
        <path d="M87 144 C63 54 106 30 156 30 C213 30 249 76 235 150 Q240 187 222 205 Q208 221 177 217 L122 217 Q90 214 88 182 Z" fill={color("brim")}/>
        <path d="M80 124 C71 56 107 27 156 27 C204 27 242 60 241 124 L228 124 C228 70 194 42 156 42 Q94 42 93 124 Z" fill={color("hat")}/>
        <path d="M137 200 L137 222 Q157 239 179 222 L179 198 Z" fill={color("face")}/>
        <path d="M96 136 Q81 126 82 147 Q84 160 99 163 Z M222 136 Q240 126 238 149 Q236 161 222 163 Z" fill={color("face")}/>
        <path d="M95 118 Q114 80 157 75 Q206 79 226 123 L226 147 C224 182 194 210 159 210 C124 210 97 185 95 147 Z" fill={color("face")}/>
        <path d="M137 222 Q108 224 84 247 L61 328 L259 328 L232 247 Q208 224 179 222 L159 246 Z" fill={color("shirt")}/>
        <path d="M84 247 Q94 260 108 267 M232 247 Q219 260 208 265" fill="none" strokeWidth="2.5"/>
        <path d="M96 128 Q89 89 120 70 Q151 52 181 67 Q228 74 232 131 C204 126 181 106 173 87 C156 110 128 130 96 128 Z" fill={color("brim")}/>
        <path d={sad ? "M116 147 Q124 140 132 147 M188 147 Q196 140 204 147" : "M116 142 Q124 152 132 142 M188 142 Q196 152 204 142"} fill="none" strokeWidth="3"/>
        <path d={sad ? "M150 175 Q160 165 170 175" : "M151 170 Q160 179 169 170"} fill="none" strokeWidth="3"/>
        {isColored("face") && <g fill="#E8A4A0" stroke="none" opacity=".6"><ellipse cx="112" cy="160" rx="7" ry="3.5"/><ellipse cx="208" cy="160" rx="7" ry="3.5"/></g>}
        {/* Guitar body, neck, bridge and sound hole. */}
        <path d="M145 257 C126 233 113 234 102 247 Q91 260 100 277 C81 281 64 299 76 320 C87 343 124 344 143 330 C156 321 160 303 167 293 C177 283 188 279 189 265 Q187 251 173 248 Q158 245 145 257 Z" fill={color("left-lens")}/>
        <path d="M144 277 L247 191 L258 203 L155 294 Z" fill={color("right-lens")}/>
        <path d="M241 195 L255 180 Q259 176 265 180 L275 192 Q278 197 274 201 L258 214 Z" fill={color("right-lens")}/>
        <circle cx="134" cy="295" r="14" fill={color("beard")}/>
        <path d="M97 313 L111 326 L117 320 L103 307 Z" fill={color("beard")} strokeWidth="2"/>
        <path d="M107 317 L260 190 M111 321 L264 194" fill="none" strokeWidth="1.15" opacity=".74"/>
        <path d="M171 253 L179 263 M186 240 L194 250 M201 226 L209 236 M216 213 L224 223" fill="none" strokeWidth="1.6"/>
        {/* The hands share the face/skin coloring section. */}
        <path d="M80 276 Q90 273 107 284 Q117 290 112 297 Q107 304 99 299 L82 294 Z" fill={color("face")}/>
        <path d="M216 231 Q222 222 231 226 Q239 232 234 241 L224 251 Q214 250 211 244 Q208 238 216 231 Z" fill={color("face")}/>
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M205 149 Q195 163 205 167 Q215 163 205 149" fill="#8DBBE1"/>}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="#E7A9BD">
          <path d="M270 73 L270 39 L296 30 L296 62 M270 47 L296 38" fill="none"/>
          <ellipse cx="262" cy="74" rx="9" ry="6" transform="rotate(-18 262 74)"/>
          <ellipse cx="288" cy="63" rx="9" ry="6" transform="rotate(-18 288 63)"/>
        </g>
      )}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <path d="M77 142 Q61 16 156 16 Q252 16 244 142 L232 142 Q238 29 156 29 Q76 29 89 142 Z" fill="#E6B0BF"/>
          <ellipse cx="82" cy="145" rx="22" ry="34" fill="#BCA7D5"/>
          <ellipse cx="84" cy="145" rx="13" ry="29" fill="#F1CEA9"/>
          <ellipse cx="237" cy="145" rx="19" ry="32" fill="#BCA7D5"/>
          <ellipse cx="234" cy="145" rx="10" ry="26" fill="#F1CEA9"/>
        </g>
      )}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2.6" strokeLinejoin="round">
          <path d="M269 303 C246 281 259 267 272 286 C273 263 294 268 291 288 C308 276 320 295 298 305 C320 319 301 337 286 319 C282 342 260 334 269 314 C249 321 244 299 269 303 Z" fill="#EFA7B7"/>
          <circle cx="282" cy="302" r="9" fill="#F5D99C"/>
        </g>
      )}
    </svg>
  );
}

function FoxDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  const color = (id: string) => sectionColor(foxSections, isColored, id);
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Fox barista with seven coloring sections" className="mx-auto h-auto w-full max-w-[330px]">
      <g stroke="#58483D" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Sweeping tail, body, apron and paws. */}
        <path d="M206 298 Q238 243 298 244 Q307 283 281 313 Q253 344 212 327 Z" fill={color("brim")}/>
        <path d="M264 251 Q280 244 298 244 Q301 267 293 285 L279 277 L273 281 Z" fill={color("left-lens")}/>
        <path d="M129 205 Q93 229 80 260 L55 328 L265 328 L240 260 Q226 229 191 205 Z" fill={color("shirt")}/>
        <path d="M80 260 Q94 275 112 277 M240 260 Q225 275 207 277" fill="none" strokeWidth="2.5"/>
        <path d="M112 230 L125 225 L125 269 L195 269 L195 225 L208 230 L208 288 L112 288 Z" fill={color("beard")}/>
        <path d="M107 280 L213 280 L220 328 L100 328 Z" fill={color("beard")}/>
        <path d="M142 296 L178 296 L178 309 Q160 321 142 309 Z" fill={color("beard")} strokeWidth="2.3"/>
        <path d="M64 313 Q70 294 84 296 Q96 298 99 313 L99 328 L61 328 Z M221 313 Q224 298 236 296 Q250 294 256 313 L259 328 L221 328 Z" fill={color("face")}/>
        <path d="M76 313 L76 320 M86 313 L86 320 M235 313 L235 320 M245 313 L245 320" fill="none" strokeWidth="2"/>
        {/* Pointed ears and rounded geometric fox face. */}
        <path d="M63 139 L70 30 L132 80 L188 80 L250 30 L257 139 L287 172 Q236 202 160 233 Q84 202 33 172 Z" fill={color("face")}/>
        <path d="M78 112 L81 51 L121 83 Z M199 83 L239 51 L242 112 Z" fill={color("hat")}/>
        <path d="M33 172 Q87 142 120 161 Q143 172 160 193 Q177 172 200 161 Q233 142 287 172 Q231 210 160 233 Q89 210 33 172 Z" fill={color("left-lens")}/>
        <path d={sad ? "M104 145 Q116 139 128 145 M192 145 Q204 139 216 145" : "M104 146 Q116 133 128 146 M192 146 Q204 133 216 146"} fill="none"/>
        <path d="M151 188 Q160 184 169 188 L160 199 Z" fill="#75594F" strokeWidth="2"/>
        <path d={sad ? "M150 211 Q160 203 170 211" : "M151 202 Q160 211 169 202"} fill="none" strokeWidth="2.5"/>
        {/* Bow tie. */}
        <path d="M153 236 L132 226 Q126 225 126 232 L126 250 Q126 257 132 254 L153 245 Z M167 236 L188 226 Q194 225 194 232 L194 250 Q194 257 188 254 L167 245 Z" fill={color("right-lens")}/>
        <rect x="152" y="233" width="16" height="15" rx="5" fill={color("right-lens")}/>
      </g>
      {sad && <path className="motion-safe:animate-pulse" d="M214 153 Q204 168 214 172 Q224 168 214 153" fill="#8DBBE1"/>}
      {bonusCount >= 1 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M33 289 Q7 282 9 299 Q10 313 33 313" fill="none"/>
          <path d="M25 282 L90 282 L84 312 Q81 325 57 325 Q34 325 31 312 Z" fill="#F5DDB9"/>
          <path d="M48 296 Q53 290 58 296 Q63 290 68 296 Q68 301 58 308 Q48 302 48 296 Z" fill="#E9A2AE" strokeWidth="1.5"/>
          <path d="M17 328 L97 328 Q90 338 57 338 Q24 338 17 328 Z" fill="#EBC7AA"/>
        </g>
      )}
      {bonusCount >= 2 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M131 293 L160 274 L192 293 L192 334 L131 334 Z" fill="#F5D599"/>
          <path d="M131 293 L192 293 L192 311 L131 311 Z" fill="#EDA9B7"/>
          <path d="M131 321 L192 321" fill="none"/>
          <path d="M131 293 L160 274 L192 293 Z" fill="#F3B8AD"/>
          <circle cx="160" cy="272" r="7" fill="#D98E99"/>
          <path d="M160 265 Q162 258 166 257" fill="none" strokeWidth="2"/>
        </g>
      )}
      {bonusCount >= 3 && (
        <g stroke="#58483D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M285 280 C315 264 319 294 297 309 L289 312" fill="none" strokeWidth="4.5"/>
          <path d="M235 291 Q218 276 209 282 L211 291 Q223 294 232 312 Z" fill="#D7BED6"/>
          <path d="M235 281 Q237 267 261 267 Q285 267 287 281 Z" fill="#E5CDE0"/>
          <circle cx="261" cy="263" r="5" fill="#E3B4B9"/>
          <path d="M235 281 C216 307 233 332 260 333 C291 333 301 305 287 281 Z" fill="#DCC3D6"/>
          <path d="M238 333 L283 333" fill="none" strokeWidth="3.5"/>
        </g>
      )}
    </svg>
  );
}

function OldManDrawing({ isColored, bonusCount, sad }: DrawingProps) {
  return (
    <svg viewBox="0 0 320 370" role="img" aria-label="Minimal geometric portrait of an old man, with sections colored as tasks are completed" className="mx-auto h-auto w-full max-w-[330px]">
            <g stroke="#493D34" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M75 91 L91 39 L130 17 L205 17 L237 48 L251 91 Z" fill={isColored("hat") ? "#EFA4A4" : "#FFFCF6"} />
              <path d="M48 99 L77 83 L248 83 L276 101 L267 120 L54 120 Z" fill={isColored("brim") ? "#F5C99C" : "#FFFCF6"} />
              <path d="M82 112 L238 112 L229 202 L207 232 L160 250 L113 232 L91 202 Z" fill={isColored("face") ? "#F6E5A0" : "#FFFCF6"} />
              {/* Ears are part of the face section and color in with it. */}
              <path d="M82 145 L62 133 L57 166 L88 185 Z" fill={isColored("face") ? "#F6E5A0" : "#FFFCF6"}/>
              <path d="M238 145 L258 133 L263 166 L232 185 Z" fill={isColored("face") ? "#F6E5A0" : "#FFFCF6"}/>
              <path d="M91 145 L145 145 L149 178 L139 190 L96 190 L87 177 Z" fill={isColored("left-lens") ? "#B8D2ED" : "#FFFCF6"} />
              <path d="M175 145 L229 145 L233 177 L224 190 L181 190 L171 178 Z" fill={isColored("right-lens") ? "#D7C2EB" : "#FFFCF6"} />
              <path d="M149 163 L171 163 M160 163 L153 194 L166 194" fill="none"/>
              <path d="M91 197 L111 216 L130 224 L160 239 L190 224 L209 216 L229 197 L224 253 L195 282 L160 300 L125 282 L96 253 Z" fill={isColored("beard") ? "#BBD9BD" : "#FFFCF6"} />
              <path d="M96 276 L124 292 L160 315 L196 292 L224 276 L258 326 L62 326 Z" fill={isColored("shirt") ? "#F5C99C" : "#FFFCF6"} />
              <path d="M124 292 L145 326 L160 315 L175 326 L196 292" fill="none"/>
              <path d={sad ? "M143 217 Q160 204 177 217" : "M143 210 Q160 220 177 210"} fill="none"/>
            </g>
            {sad && <path className="motion-safe:animate-pulse" d="M218 190 Q207 205 218 211 Q229 205 218 190" fill="#8DBBE1" />}
            <g fill="#493D34"><circle cx="115" cy="166" r="3.5"/><circle cx="205" cy="166" r="3.5"/></g>
            {bonusCount >= 1 && (
              <g stroke="#493D34" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                {/* Bonus reward 1: a small walking cane appears beside the character. */}
                <path d="M47 330 L47 258 C47 243 57 234 70 234 C82 234 89 242 89 253 C89 264 82 270 73 270 C66 270 61 265 61 258" fill="none" stroke="#B88A68" strokeWidth="8" />
                <path d="M47 330 L47 338" fill="none" stroke="#9D7054" strokeWidth="8" />
                <path d="M43 338 L51 338" fill="none" stroke="#765D49" strokeWidth="3" strokeLinecap="round" />
              </g>
            )}
            {bonusCount >= 2 && (
              <g stroke="#493D34" strokeWidth="2.5" strokeLinejoin="round">
                {/* Bonus reward 2: a pastel satchel appears at the character's side. */}
                <path d="M264 286 L304 286 L310 335 L259 335 Z" fill="#B8D2ED" />
                <path d="M273 286 Q273 265 286 265 Q299 265 299 286" fill="none" />
                <path d="M259 300 L310 300" fill="none" />
                <path d="M279 311 L291 311" stroke="#765D49" strokeWidth="4" strokeLinecap="round" />
              </g>
            )}
            {bonusCount >= 3 && (
              <g stroke="#493D34" strokeWidth="2" strokeLinejoin="round">
                {/* Bonus reward 3: a tiny flower decorates the hat. */}
                <path d="M229 38 Q214 27 219 17 Q231 12 235 28 Q243 14 253 21 Q255 34 239 37 Q254 42 247 53 Q235 56 232 42 Q222 55 212 48 Q210 37 229 38 Z" fill="#EFA4A4" />
                <circle cx="233" cy="36" r="5" fill="#F6E5A0" />
              </g>
            )}
          </svg>
  );
}

const availableDrawings = ["old-man", "painter", "cat", "garden", "traveler", "musician", "fox"] as const;
type DrawingId = typeof availableDrawings[number];
const drawings = {
  "old-man": { title: "The old gentleman", sections: oldManSections, Component: OldManDrawing },
  painter: { title: "The little painter", sections: painterSections, Component: PainterDrawing },
  cat: { title: "The reading cat", sections: catSections, Component: CatDrawing },
  garden: { title: "The gardener", sections: gardenSections, Component: GardenDrawing },
  traveler: { title: "The traveler", sections: travelerSections, Component: TravelerDrawing },
  musician: { title: "The musician", sections: musicianSections, Component: MusicianDrawing },
  fox: { title: "The fox barista", sections: foxSections, Component: FoxDrawing },
};

function CharacterDrawing({ drawingId, ...props }: DrawingProps & { drawingId: DrawingId }) {
  const { Component } = drawings[drawingId];
  return <Component {...props} />;
}

function isDrawingId(value: unknown): value is DrawingId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(drawings, value);
}

function DrawingPicker({
  current,
  hasLinkedTasks,
  onChoose,
  onCancel,
}: {
  current: DrawingId | null;
  hasLinkedTasks: boolean;
  onChoose: (id: DrawingId) => void;
  onCancel: () => void;
}) {
  return (
    <Card className="w-full overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-2xl text-[#493326]">{current ? "Change your drawing" : "Choose today’s drawing"}</CardTitle>
          {current && (
            <Button type="button" variant="outline" size="sm" className="rounded-full border-[#E9D9C8] text-[#765D49]" onClick={onCancel}>
              Keep current drawing
            </Button>
          )}
        </div>
        <p className="text-sm text-[#8B7868]">
          {current || hasLinkedTasks
            ? "Your tasks, completed progress and rewards stay with you. Linked sections will update to match the new character."
            : "Pick a character to bring to life as you complete your tasks today."}
        </p>
      </CardHeader>
      <CardContent className="px-4 pb-5 sm:px-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {availableDrawings.map((id) => {
            const selected = current === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                aria-label={`Choose ${drawings[id].title}`}
                onClick={() => onChoose(id)}
                className={`relative flex min-w-0 flex-col items-center justify-end rounded-2xl border p-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#849E80] sm:p-3 ${selected ? "border-[#91AC88] bg-[#EFF3E8] ring-1 ring-[#91AC88]" : "border-[#E9D9C8] bg-[#F7EFE5]/50 hover:border-[#B5A08C] hover:bg-[#F6EADB]"}`}
              >
                {selected && (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#DCE9D8] px-2 py-1 text-[10px] font-medium text-[#486646]">
                    <Check className="h-3 w-3" aria-hidden="true" /> Selected
                  </span>
                )}
                <span className="mx-auto block w-full max-w-[170px] pt-5">
                  <CharacterDrawing drawingId={id} isColored={() => true} bonusCount={3} sad={false} />
                </span>
                <span className="mt-1 text-xs font-medium text-[#765D49] sm:text-sm">{drawings[id].title}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function TodoList() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refreshDate = () => setToday(todayKey());
    refreshDate();
    const timer = window.setInterval(refreshDate, 30000);
    window.addEventListener("focus", refreshDate);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDate);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);
  // A remount at the local day boundary prevents the previous day's drawing
  // links, annotation layer or finish lock from being written to the new date.
  return <DailyTodoList key={today} today={today} />;
}

function DailyTodoList({ today }: { today: string }) {
  // The saved list of tasks (persists in localStorage).
  const { value: tasks, setValue: setTasks, loaded: tasksLoaded } = useLocalStorage<Task[]>(
    STORAGE_KEYS.tasks,
    [],
  );
  const { value: dailyArchives, setValue: setDailyArchives, loaded: archivesLoaded } = useLocalStorage<IllustrationArchive[]>(
    STORAGE_KEYS.dailyArchives,
    [],
  );

  const { value: selectedDrawing, setValue: setSelectedDrawing, loaded: drawingChoiceReady } = useLocalStorage<DrawingId | null>(
    `daily-planner-drawing-choice-${today}`,
    null,
  );
  const [showDrawingPicker, setShowDrawingPicker] = useState(false);
  const plannerTop = useRef<HTMLDivElement>(null);
  const chosenDrawingId = isDrawingId(selectedDrawing) ? selectedDrawing : null;

  // Form state for adding a new task.
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");

  // State for editing an existing task (which one, and the edited text).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [taskSections, setTaskSections] = useState<Record<string, string>>({});
  const [sectionsReady, setSectionsReady] = useState(false);
  const sectionStorageKey = `daily-planner-task-sections-${today}`;
  const [dayFinished, setDayFinished] = useState(false);
  const [dayFinishReady, setDayFinishReady] = useState(false);
  const [showFinishReview, setShowFinishReview] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [finishOutcome, setFinishOutcome] = useState<"complete" | "incomplete" | null>(null);
  const dayFinishStorageKey = `daily-planner-day-finished-${today}`;
  const savedDrawingId = dailyArchives.find((archive) => archive.date === today)?.drawingId;
  // Finished days keep the archived illustration; an open day uses the user's
  // explicit selection. Legacy finalized days predate the picker.
  const drawingId: DrawingId = dayFinished
    ? (isDrawingId(savedDrawingId) ? savedDrawingId : chosenDrawingId ?? "old-man")
    : chosenDrawingId ?? "old-man";
  const drawingSections = drawings[drawingId].sections;

  function scrollToPlannerTop() {
    window.requestAnimationFrame(() => {
      plannerTop.current?.focus({ preventScroll: true });
      plannerTop.current?.scrollIntoView({ block: "start" });
    });
  }

  function chooseDrawing(id: DrawingId) {
    if (dayFinished) return;
    // Slot IDs are shared across all seven illustrations; keep the existing
    // links, completed tasks, reward count, and annotation layer unchanged.
    setSelectedDrawing(id);
    setShowDrawingPicker(false);
    setShowFinishReview(false);
    scrollToPlannerTop();
  }

  function openDrawingPicker() {
    if (dayFinished) return;
    setShowDrawingPicker(true);
    scrollToPlannerTop();
  }

  function closeDrawingPicker() {
    setShowDrawingPicker(false);
    scrollToPlannerTop();
  }

  useEffect(() => {
    try {
      setDayFinished(window.localStorage.getItem(dayFinishStorageKey) === "true");
    } catch {}
    setDayFinishReady(true);
  }, [dayFinishStorageKey]);

  useEffect(() => {
    if (!dayFinishReady) return;
    try {
      window.localStorage.setItem(dayFinishStorageKey, String(dayFinished));
    } catch {}
  }, [dayFinishReady, dayFinishStorageKey, dayFinished]);

  useEffect(() => {
    const savedArchive = dailyArchives.find((archive) => archive.date === today);
    if (savedArchive) setFinishOutcome(savedArchive.status);
  }, [dailyArchives, today]);

  function finalizeDay(status: "complete" | "incomplete") {
    const archive: IllustrationArchive = {
      date: today,
      drawingId,
      tasks: tasks.map((task) => ({ ...task })),
      taskSections: { ...taskSections },
      completedCount,
      totalTasks: tasks.length,
      status,
      finalizedAt: new Date().toISOString(),
    };
    let archivesToSave = dailyArchives;
    try {
      const storedArchives = window.localStorage.getItem(STORAGE_KEYS.dailyArchives);
      if (storedArchives) archivesToSave = JSON.parse(storedArchives) as IllustrationArchive[];
    } catch {}
    setDailyArchives([
      ...archivesToSave.filter((item) => item.date !== today),
      archive,
    ]);
    setFinishOutcome(status);
    setShowFinishReview(false);
    setDayFinished(true);
    setEditingId(null);
    setActiveStroke(null);
    setShowCelebration(true);
    if (status === "complete") {
      toast.success("Your day is complete! Beautiful work!");
    } else {
      toast("Your day has been saved. Tomorrow is a fresh start.");
    }
  }

  function reopenDay() {
    // Retain the illustration that was visible in the finalized snapshot, even
    // for a legacy day with no separately saved choice.
    setSelectedDrawing(drawingId);
    setShowDrawingPicker(false);
    setDailyArchives((current) => current.filter((item) => item.date !== today));
    setDayFinished(false);
    setFinishOutcome(null);
    setShowFinishReview(false);
    setShowCelebration(false);
    toast.success("Your day is open again.");
  }

  useEffect(() => {
    if (!showCelebration) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setShowCelebration(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [showCelebration]);

  function finishDay() {
    if (dayFinished) return;
    if (allTasksCompleted) {
      finalizeDay("complete");
      return;
    }
    if (!showFinishReview) {
      setShowFinishReview(true);
      return;
    }
    finalizeDay("incomplete");
  }


  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(sectionStorageKey);
      if (saved) setTaskSections(JSON.parse(saved) as Record<string, string>);
    } catch {}
    setSectionsReady(true);
  }, [sectionStorageKey]);

  useEffect(() => {
    if (!sectionsReady) return;
    try {
      window.localStorage.setItem(sectionStorageKey, JSON.stringify(taskSections));
    } catch {}
  }, [sectionsReady, sectionStorageKey, taskSections]);

  function assignDrawingSection(taskId: string, sectionId: string) {
    if (dayFinished) return;
    setTaskSections((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([id, section]) => id !== taskId && section !== sectionId));
      if (sectionId) next[taskId] = sectionId;
      return next;
    });
  }

  const [drawingTool, setDrawingTool] = useState<"select" | "pen" | "highlighter" | "eraser">("select");
  const [drawingColor, setDrawingColor] = useState("#EFA4A4");
  const [penSize, setPenSize] = useState(3.5);
  const [highlighterSize, setHighlighterSize] = useState(18);
  const [eraserSize, setEraserSize] = useState(22);
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [redoStrokes, setRedoStrokes] = useState<AnnotationStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<AnnotationStroke | null>(null);
  const [annotationsReady, setAnnotationsReady] = useState(false);
  const annotationStorageKey = `daily-planner-annotations-${today}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(annotationStorageKey);
      if (saved) setStrokes(JSON.parse(saved) as AnnotationStroke[]);
    } catch {}
    setAnnotationsReady(true);
  }, [annotationStorageKey]);

  useEffect(() => {
    if (!annotationsReady) return;
    try {
      window.localStorage.setItem(annotationStorageKey, JSON.stringify(strokes));
    } catch {}
  }, [annotationsReady, annotationStorageKey, strokes]);

  function annotationPoint(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1000, ((event.clientX - rect.left) / rect.width) * 1000)),
      y: Math.max(0, Math.min(600, ((event.clientY - rect.top) / rect.height) * 600)),
    };
  }

  function startAnnotation(event: React.PointerEvent<SVGSVGElement>) {
    if (dayFinished || drawingTool === "select") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = annotationPoint(event);
    const isEraser = drawingTool === "eraser";
    setActiveStroke({
      id: `stroke-${Date.now()}`,
      path: `M ${point.x} ${point.y}`,
      color: isEraser ? "#000000" : drawingColor,
      width: isEraser ? eraserSize : drawingTool === "highlighter" ? highlighterSize : penSize,
      opacity: drawingTool === "highlighter" ? 0.28 : 0.95,
      isEraser,
    });
  }

  function moveAnnotation(event: React.PointerEvent<SVGSVGElement>) {
    if (dayFinished || !activeStroke || drawingTool === "select") return;
    const point = annotationPoint(event);
    setActiveStroke((current) => current ? { ...current, path: `${current.path} L ${point.x} ${point.y}` } : null);
  }

  function finishAnnotation() {
    if (dayFinished || !activeStroke) return;
    setStrokes((current) => [...current, activeStroke]);
    setRedoStrokes([]);
    setActiveStroke(null);
  }

  function undoAnnotation() {
    if (dayFinished) return;
    setStrokes((current) => {
      if (!current.length) return current;
      setRedoStrokes((redo) => [...redo, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }

  function redoAnnotation() {
    if (dayFinished) return;
    setRedoStrokes((current) => {
      if (!current.length) return current;
      setStrokes((existing) => [...existing, current[current.length - 1]]);
      return current.slice(0, -1);
    });
  }


  // ---------- Actions ----------

  function addTask() {
    if (dayFinished) return;
    const trimmed = title.trim();
    if (!trimmed) return; // ignore empty input

    const task: Task = {
      id: newId(),
      title: trimmed,
      completed: false,
      priority,
      createdAt: new Date().toISOString(),
    };
    setTasks([task, ...tasks]); // add to the top
    setTitle(""); // clear the input
    setPriority("medium"); // reset priority
    toast.success("Task added");
  }

  function toggleTask(id: string) {
    if (dayFinished) return;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (!task.completed && !taskSections[id] && hasAvailableSection(id)) {
      toast.error("Please choose a drawing section first.");
      return;
    }
    setTasks(
      tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              // Record when it was completed (for the dashboard/charts).
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t,
      ),
    );
  }

  function deleteTask(id: string) {
    if (dayFinished) return;
    setTasks(tasks.filter((t) => t.id !== id));
    setTaskSections((current) => Object.fromEntries(Object.entries(current).filter(([taskId]) => taskId !== id)));
    toast("Task deleted");
  }

  function startEdit(task: Task) {
    if (dayFinished) return;
    setEditingId(task.id);
    setEditText(task.title);
  }

  function saveEdit() {
    if (dayFinished) return;
    const trimmed = editText.trim();
    if (trimmed) {
      setTasks(
        tasks.map((t) => (t.id === editingId ? { ...t, title: trimmed } : t)),
      );
    }
    setEditingId(null);
    setEditText("");
  }

  // ---------- Derived values ----------

  const completedCount = tasks.filter((t) => t.completed).length;
  const coloredSectionsCount = drawingSections.filter((section) =>
    tasks.some((task) => taskSections[task.id] === section.id && task.completed),
  ).length;
  function hasAvailableSection(taskId: string) {
    return drawingSections.some((section) => !tasks.some((task) => task.id !== taskId && taskSections[task.id] === section.id));
  }
  const bonusTasks = tasks.filter((task) => !taskSections[task.id] && !hasAvailableSection(task.id));
  const bonusCompletedCount = bonusTasks.filter((task) => task.completed).length;
  const allTasksCompleted = tasks.length > 0 && completedCount === tasks.length && tasks.every((task) => !!taskSections[task.id] || !hasAvailableSection(task.id));



  // Sort: unfinished first, then by priority, then newest first.
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.priority !== b.priority)
      return priorityRank[a.priority] - priorityRank[b.priority];
    return b.createdAt.localeCompare(a.createdAt);
  });

  const isColored = (id: string) => (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === id && task.completed);
  const portrait = <CharacterDrawing drawingId={drawingId} isColored={isColored} bonusCount={bonusCompletedCount} sad={dayFinished && finishOutcome === "incomplete"} />;

  // Wait for the saved selection and finalization state before opening the
  // picker, so refreshes never replace a completed day's archived picture.
  if (!drawingChoiceReady || !tasksLoaded || !archivesLoaded || !sectionsReady || !dayFinishReady) {
    return <div className="mx-auto w-full max-w-4xl py-6 text-center text-sm text-muted-foreground" role="status">Loading your day…</div>;
  }

  if (!dayFinished && (!chosenDrawingId || showDrawingPicker)) {
    return (
      <div ref={plannerTop} tabIndex={-1} className="mx-auto w-full max-w-4xl scroll-mt-6 focus:outline-none">
        <DrawingPicker
          current={chosenDrawingId}
          hasLinkedTasks={tasks.some((task) => !!taskSections[task.id])}
          onChoose={chooseDrawing}
          onCancel={closeDrawingPicker}
        />
      </div>
    );
  }

  return (
    <div ref={plannerTop} tabIndex={-1} className="mx-auto flex w-full max-w-4xl scroll-mt-6 flex-col gap-6 focus:outline-none">
      {/* Daily illustration is displayed beside the task list below. */}

      {/* ---------- Add-task card ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Add a task</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="What do you need to do?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              // Pressing Enter adds the task.
              onKeyDown={(e) => {
                if (e.key === "Enter") addTask();
              }}
            />
            {/* Native dropdown for priority (simple and reliable). */}
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
              aria-label="Priority"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <Button onClick={addTask}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Personal annotation tools ---------- */}
      <fieldset disabled={dayFinished} className="contents">
      <Card className="w-full rounded-2xl border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_3px_12px_rgba(115,82,55,0.04)]">
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-sm font-medium text-[#765D49]">Customize your list</span>
          <Button type="button" size="icon" variant={drawingTool === "select" ? "secondary" : "ghost"} onClick={() => setDrawingTool("select")} aria-label="Select" title="Select"><MousePointer2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "pen" ? "secondary" : "ghost"} onClick={() => setDrawingTool("pen")} aria-label="Pencil" title="Pencil"><Pencil className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "highlighter" ? "secondary" : "ghost"} onClick={() => setDrawingTool("highlighter")} aria-label="Highlighter" title="Highlighter"><Highlighter className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant={drawingTool === "eraser" ? "secondary" : "ghost"} onClick={() => setDrawingTool("eraser")} aria-label="Eraser" title="Eraser (removes latest mark)"><Eraser className="h-4 w-4" /></Button>
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <div className="flex items-center gap-1.5" aria-label="Pastel colors">
            {["#EFA4A4", "#F5C99C", "#F6E5A0", "#BBD9BD", "#B8D2ED", "#D7C2EB"].map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setDrawingColor(color)}
                aria-label={`Choose color ${color}`}
                title={`Choose color ${color}`}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${drawingColor === color ? "scale-110 border-[#765D49] ring-1 ring-[#E9D9C8]" : "border-white shadow-sm hover:scale-105"}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <div className="flex items-center gap-1.5" aria-label="Pen size">
            <span className="text-xs text-[#8B7868]">Pen</span>
            {[{label:"Small",value:2.2,dot:4},{label:"Medium",value:3.5,dot:7},{label:"Large",value:6,dot:10}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setPenSize(size.value); setDrawingTool("pen"); }} title={`Pen size: ${size.label}`} aria-label={`Pen size ${size.label}`} className={`grid h-7 w-7 place-items-center rounded-full ${penSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="rounded-full bg-[#765D49]" style={{ width:size.dot, height:size.dot }} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5" aria-label="Highlighter size">
            <span className="text-xs text-[#8B7868]">Highlighter</span>
            {[{label:"Thin",value:12,width:12},{label:"Medium",value:18,width:19},{label:"Thick",value:26,width:26}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setHighlighterSize(size.value); setDrawingTool("highlighter"); }} title={`Highlighter size: ${size.label}`} aria-label={`Highlighter size ${size.label}`} className={`grid h-7 w-8 place-items-center rounded-full ${highlighterSize === size.value ? "bg-[#F7E5DF] ring-1 ring-[#C58B7B]" : "hover:bg-[#F7EFE5]"}`}>
                <span className="h-2 rounded-full bg-[#D99A8F]" style={{ width:size.width }} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5" aria-label="Eraser size">
            <span className="text-xs text-[#8B7868]">Eraser</span>
            {[{label:"Small",value:12},{label:"Medium",value:22},{label:"Large",value:34}].map((size) => (
              <button key={size.label} type="button" onClick={() => { setEraserSize(size.value); setDrawingTool("eraser"); }} title={`Eraser size: ${size.label}`} aria-label={`Eraser size ${size.label}`} className={`rounded-full px-1.5 py-1 text-[10px] ${eraserSize === size.value ? "bg-[#F7E5DF] text-[#765D49] ring-1 ring-[#C58B7B]" : "text-[#8B7868] hover:bg-[#F7EFE5]"}`}>{size.label}</button>
            ))}
          </div>
          <span className="mx-1 h-6 w-px bg-[#E9D9C8]" />
          <Button type="button" size="icon" variant="ghost" onClick={undoAnnotation} disabled={!strokes.length} aria-label="Undo" title="Undo"><Undo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={redoAnnotation} disabled={!redoStrokes.length} aria-label="Redo" title="Redo"><Redo2 className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => { setStrokes([]); setRedoStrokes([]); }} disabled={!strokes.length} aria-label="Clear marks" title="Clear marks"><Trash2 className="h-4 w-4" /></Button>
          <span className="ml-auto text-xs text-[#9A8572]">{drawingTool === "select" ? "Choose a tool to draw on your task list" : drawingTool === "eraser" ? "Tap to erase the latest mark" : "Draw directly over your task list"}</span>
        </CardContent>
      </Card>
      </fieldset>

      {/* ---------- Daily drawing + task list ---------- */}
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.22fr)]">
      <Card className="overflow-hidden rounded-[1.75rem] border-[#E9D9C8] bg-[#FFFCF6] shadow-[0_5px_18px_rgba(115,82,55,0.06)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-xl text-[#493326]">Today&apos;s drawing</CardTitle>
          <p className="text-sm text-[#8B7868]">{drawings[drawingId].title} · Complete tasks to add color.</p>
          {!dayFinished && (
            <Button type="button" size="sm" variant="outline" className="mt-2 w-fit rounded-full border-[#E9D9C8] text-[#765D49] hover:bg-[#F7EFE5]" onClick={openDrawingPicker}>
              Change drawing
            </Button>
          )}
        </CardHeader>
        <CardContent className="px-4 pb-5">
          {portrait}
          <div className="mt-3 rounded-xl bg-[#F7EFE5] px-3 py-2 text-center">
            <p className="text-sm font-medium text-[#765D49]">{dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted)) ? "7" : coloredSectionsCount} of 7 sections colored</p>
            <p className="mt-0.5 text-xs text-[#9A8572]">Your completed tasks bring the portrait to life.</p>
            <div className="mt-3 flex flex-col items-center gap-2">
              {dayFinished ? (
                <div className={`w-full rounded-2xl px-4 py-3 text-center ${finishOutcome === "complete" ? "bg-[#E7F1E5]" : "bg-[#F8E8E2]"}`}>
                  <div className={`mb-1 text-3xl ${finishOutcome === "complete" ? "animate-bounce" : "animate-pulse"}`}>
                    {finishOutcome === "complete" ? "🎉✨🥳" : "🥺💧"}
                  </div>
                  <p className={`text-sm font-semibold ${finishOutcome === "complete" ? "text-[#557A5D]" : "text-[#A66F64]"}`}>
                    {finishOutcome === "complete" ? "Wonderful! You completed your day!" : "Day finalized — not every task was completed."}
                  </p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your day has been saved to your progress history. This list is now read-only.</p>
                  <Button type="button" variant="outline" className="mt-3 rounded-full" onClick={reopenDay}>Reopen day</Button>
                </div>
              ) : showFinishReview ? (
                <div className="w-full rounded-2xl border border-[#E6C6B9] bg-[#FFF5F0] p-3 text-left">
                  <p className="font-semibold text-[#9E6258]">Some tasks are still unfinished.</p>
                  <p className="mt-1 text-xs text-[#8B7868]">Your drawing is not complete yet. These tasks will be saved as unfinished:</p>
                  {tasks.filter((task) => !task.completed).length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#765D49]">
                      {tasks.filter((task) => !task.completed).map((task) => <li key={task.id}>{task.title}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#765D49]">You haven't added any tasks today.</p>
                  )}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowFinishReview(false)} className="rounded-full border-[#D8B9AC] text-[#765D49]">Go back to my tasks</Button>
                    <Button type="button" onClick={() => finalizeDay("incomplete")} className="rounded-full bg-[#D99A8F] text-white hover:bg-[#C98579]">Finish your day</Button>
                  </div>
                  <p className="mt-2 text-center text-[11px] text-[#9A8572]">Once finalized, your task list will be locked and you won&apos;t be able to make changes.</p>
                </div>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={finishDay}
                    className="rounded-full bg-[#E7EBDD] px-5 text-[#526448] hover:bg-[#DCE5D3]"
                  >
                    Finish your day
                  </Button>
                  <span className="text-center text-[11px] text-[#9A8572]">
                    Once you finish your day, your task list will be locked and you won&apos;t be able to make changes.
                  </span>
                </>
              )}
            </div>
            {bonusTasks.length > 0 && (
              <p className="mt-2 border-t border-[#E9D9C8] pt-2 text-xs text-[#8B7868]">
                Bonus details unlocked: {Math.min(bonusCompletedCount, 3)} of 3
                {bonusTasks.length > 3 ? " · Extra tasks still count toward your daily progress." : ""}
              </p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {drawingSections.map((section) => (
              <span key={section.id} className="inline-flex items-center gap-1.5 rounded-full border border-[#E9D9C8] bg-white/70 px-2 py-1 text-[10px] text-[#765D49]">
                <span className="h-2 w-2 rounded-full" style={{backgroundColor: (dayFinished && (finishOutcome === "complete" || (finishOutcome === null && allTasksCompleted))) || tasks.some((task) => taskSections[task.id] === section.id && task.completed) ? section.color : "#E8DED2"}} />
                {section.label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ---------- Task list card ---------- */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Your tasks</span>
            <span className="text-sm font-normal text-muted-foreground">
              {completedCount} of {tasks.length} done
            </span>
          </CardTitle>
        </CardHeader>
        <fieldset disabled={dayFinished} className="contents">
        <div className="relative">
        <CardContent>
          {tasks.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No tasks yet. Add your first task above!
            </p>
          ) : (
            <ul className="space-y-2">
              {sortedTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-lg border p-3"
                >
                  {/* Complete/uncomplete checkbox */}
                  <Checkbox
                    checked={task.completed}
                    onCheckedChange={() => toggleTask(task.id)}
                    aria-label="Toggle complete"
                  />

                  {editingId === task.id ? (
                    // ----- Edit mode: show an input + save/cancel -----
                    <>
                      <Input
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1"
                      />
                      <Button size="icon" variant="ghost" onClick={saveEdit} aria-label="Save">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    // ----- Normal mode: show title, priority, actions -----
                    <>
                      <span
                        className={
                          "flex-1 " +
                          (task.completed
                            ? "text-muted-foreground line-through"
                            : "")
                        }
                      >
                        {task.title}
                      </span>
                      {(
                        drawingSections.some((section) =>
                          taskSections[task.id] === section.id ||
                          !tasks.some((assignedTask) => assignedTask.id !== task.id && taskSections[assignedTask.id] === section.id)
                        )
                      ) ? (
                        <select
                          value={taskSections[task.id] || ""}
                          onChange={(e) => assignDrawingSection(task.id, e.target.value)}
                          aria-label={`Drawing section for ${task.title}`}
                          className="h-8 max-w-[130px] rounded-md border border-[#E9D9C8] bg-[#FFFCF6] px-2 text-xs text-[#765D49]"
                        >
                          <option value="">Choose section</option>
                          {drawingSections
                            .filter((section) =>
                              taskSections[task.id] === section.id ||
                              !tasks.some((assignedTask) => assignedTask.id !== task.id && taskSections[assignedTask.id] === section.id)
                            )
                            .map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
                        </select>
                      ) : (
                        <span className="inline-flex h-8 min-w-[110px] items-center justify-center rounded-full border border-[#E9D9C8] bg-[#F7EFE5] px-3 text-xs font-medium text-[#9A765C]">Reward</span>
                      )}
                      <Badge variant={priorityBadge[task.priority].variant}>
                        {priorityBadge[task.priority].label}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEdit(task)}
                        aria-label="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteTask(task.id)}
                        aria-label="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none"
          className={`absolute inset-0 z-10 h-full w-full ${dayFinished || drawingTool === "select" ? "pointer-events-none" : "cursor-crosshair touch-none"}`}
          onPointerDown={startAnnotation} onPointerMove={moveAnnotation}
          onPointerUp={finishAnnotation} onPointerCancel={finishAnnotation}
          aria-label="Personal drawing layer over task list">
          <defs>
            <mask id="annotation-eraser-mask">
              <rect x="0" y="0" width="1000" height="600" fill="white" />
              {strokes.filter((stroke) => stroke.isEraser).map((stroke) => <path key={stroke.id} d={stroke.path} fill="none" stroke="black" strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" />)}
              {activeStroke?.isEraser && <path d={activeStroke.path} fill="none" stroke="black" strokeWidth={activeStroke.width} strokeLinecap="round" strokeLinejoin="round" />}
            </mask>
          </defs>
          <g mask="url(#annotation-eraser-mask)">
            {strokes.filter((stroke) => !stroke.isEraser).map((stroke) => <path key={stroke.id} d={stroke.path} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeOpacity={stroke.opacity} strokeLinecap="round" strokeLinejoin="round" />)}
            {activeStroke && !activeStroke.isEraser && <path d={activeStroke.path} fill="none" stroke={activeStroke.color} strokeWidth={activeStroke.width} strokeOpacity={activeStroke.opacity} strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        </svg>
        {dayFinished && (
          <div className="pointer-events-none absolute inset-0 z-20 rounded-b-xl border-2 border-dashed border-[#D9C9B8]/70 bg-[#FFFDF8]/10">
            <span className="absolute right-3 top-3 rounded-full bg-[#F7EFE5]/95 px-3 py-1 text-xs font-semibold text-[#765D49] shadow-sm">Read-only · Day finalized</span>
          </div>
        )}
        </div>
        </fieldset>
      </Card>
      </div>
      {showCelebration && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#493326]/25 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Day result">
          <style>{`
            @keyframes dp-arrive { from { opacity:0; transform:scale(.65) translateY(24px); } to { opacity:1; transform:scale(1) translateY(0); } }
            @keyframes dp-confetti { 0% { opacity:0; transform:translate(0,0) rotate(0); } 12% {opacity:1;} 48% {opacity:1; transform:translate(var(--dx),var(--dy)) rotate(240deg);} 100% {opacity:0; transform:translate(var(--dx),45vh) rotate(650deg);} }
            @media (prefers-reduced-motion: reduce) { .dp-arrive,.dp-confetti {animation:none !important;} .dp-confetti {display:none;} }
          `}</style>
          <div className="dp-arrive relative z-10 my-auto w-full max-w-md rounded-[2rem] border border-[#E9D9C8] bg-[#FFFCF6] p-6 text-center shadow-2xl" style={{animation:"dp-arrive .55s ease-out both"}}>
            <Button autoFocus type="button" variant="ghost" size="icon" className="absolute right-3 top-3" aria-label="Close celebration" onClick={() => setShowCelebration(false)}><X className="h-5 w-5"/></Button>
            <h2 className="text-2xl font-semibold text-[#493326]">{finishOutcome === "complete" ? "You did it!" : "Tomorrow is a fresh start"}</h2>
            <div className="mx-auto max-w-[min(330px,45vh)]">{portrait}</div>
            <p className="text-sm text-[#765D49]">{completedCount} of {tasks.length} tasks completed</p>
            <p className="mt-1 text-sm text-[#8B7868]">{finishOutcome === "complete" ? "Your beautiful drawing is complete!" : "Your progress is saved, even if your drawing is unfinished."}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => setShowCelebration(false)} className="rounded-full">Done</Button>
              <Button type="button" variant="outline" onClick={reopenDay} className="rounded-full">Reopen day</Button>
            </div>
          </div>
          {finishOutcome === "complete" && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {Array.from({length:64}, (_,i) => {
              const angle = (i / 64) * Math.PI * 2;
              return <span key={i} className="dp-confetti absolute left-1/2 top-1/2 rounded-sm" style={{width:6+i%7,height:5+i%9,backgroundColor:drawingSections[i%7].color,"--dx":`${Math.cos(angle)*(18+i%5*5)}vw`,"--dy":`${-12-Math.abs(Math.sin(angle))*34}vh`,animation:`dp-confetti ${2.2+i%5*.22}s ${i%9*.055}s ease-out both`} as React.CSSProperties}/>;
            })}
          </div>}
        </div>, document.body)}
    </div>
  );
}
