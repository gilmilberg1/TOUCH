import { useId } from 'react'
import club from './club-table.webp'
import velvet from './velvet-table.webp'
import home from './home-table.webp'
import vacation from './vacation-table.webp'
import marble from './marble-table.webp'
import photo from './photo-table.webp'

/** Coordinates in the original 841 by 1870 rooms, at half scale. The far seat,
 * play surface and front lip use independent crops so the grain keeps its proportions. */
const lounge = 'M125 247 Q110 208 128 201 L136 193 C142 162 122 108 208 107 S274 161 280 193 Q311 201 294 247Z'
const rooms = {
  club: { src: club, seat: lounge, top: 107, field: 267, lip: 766, edge: '#783412' },
  velvet: { src: velvet, seat: lounge, top: 107, field: 267, lip: 766, edge: '#783412' },
  home: { src: home, seat: 'M76 220 L70 168 Q68 125 205 123 Q353 123 341 170 L334 220Z', top: 123, field: 231, lip: 780, edge: '#d8954a' },
  vacation: { src: vacation, seat: 'M84 217 C73 177 40 121 104 113 Q215 77 320 115 C361 126 344 171 330 218Z', top: 96, field: 229, lip: 774, edge: '#779eb9' },
  marble: { src: marble, seat: 'M130 228 C123 187 101 157 142 150 Q210 130 281 150 C317 158 291 195 288 228Z', top: 140, field: 240, lip: 758, edge: '#de973c' },
  photo: { src: photo, seat: 'M118 276 L112 233 Q114 221 139 216 L149 197 L181 187 Q191 176 184 147 C177 104 250 105 242 148 L235 185 L270 197 L279 216 Q315 221 304 269Z', top: 115, field: 277, lip: 862, edge: '#863a17' },
}
const oval = 'M12 151 C12 97 79 62 180 62 S348 97 348 151 C348 193 287 218 180 218 S12 193 12 151Z'
const curved = 'M12 174 L42 91 Q47 62 115 62 H245 Q313 62 318 91 L348 174 Q355 218 262 218 H98 Q5 218 12 174Z'
const timber = 'M12 191 L44 80 Q48 62 74 62 H286 Q312 62 316 80 L348 191 Q354 218 317 218 H43 Q6 218 12 191Z'

export function TableMiniature({ table }: { table: string }) {
  const id = useId()
  const room = rooms[table as keyof typeof rooms]
  const round = table === 'club' || table === 'velvet'
  const outline = round ? oval : table === 'photo' ? timber : curved
  const seatScale = 67 / (room.field - room.top)
  const rim = round ? 12 : table === 'photo' ? 2 : 6
  const lipY = round ? 199 : table === 'photo' ? 213 : table === 'marble' ? 195 : 192
  const texture = <image href={room.src} width="420.5" height="935" />
  return <svg className="table-model perspective" viewBox="0 0 360 262" aria-hidden="true" data-color={table}>
    <defs>
      <clipPath id={id + 'seat'}><path d={room.seat} /></clipPath>
      <clipPath id={id + 'front'}><path d={outline} transform="translate(0 22)" /></clipPath>
      <clipPath id={id + 'surface'}><path d={outline} /></clipPath>
      <linearGradient id={id + 'shade'}>
        <stop stopColor="#000" stopOpacity=".6" /><stop offset=".27" stopColor="#000" stopOpacity="0" />
        <stop offset=".74" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".64" />
      </linearGradient>
    </defs>
    <g transform={`translate(180 4) scale(${seatScale * (round ? 1.35 : 1)} ${seatScale}) translate(-210 ${-room.top})`}>
      <g clipPath={`url(#${id}seat)`}>{texture}</g>
    </g>
    <g clipPath={`url(#${id}front)`}>
      <path d={outline} transform="translate(0 22)" fill="#23120b" />
      <rect width="360" height="260" fill={`url(#${id}shade)`} />
    </g>
    <g clipPath={`url(#${id}surface)`}>
      <g transform={`translate(180 60) scale(.82 .42) translate(-210 ${room.field * -1})`}>{texture}</g>
      <path d={outline} stroke={room.edge} strokeWidth={rim * 2} fill="none" />
      <path d={outline} stroke="#ffe2aa" strokeWidth="3" fill="none" opacity=".7" />
      <path d={outline} stroke={`url(#${id}shade)`} strokeWidth={rim * 2} fill="none" />
    </g>
    <g clipPath={`url(#${id}front)`}>
      <g transform={`translate(180 ${lipY}) scale(.82 .56) translate(-210 ${-room.lip})`}>
        <svg x="0" y={room.lip - 8} width="421" height="100" viewBox={`0 ${room.lip - 8} 421 100`}>{texture}</svg>
      </g>
      <rect y={lipY - 4} width="360" height="60" fill={`url(#${id}shade)`} />
    </g>
  </svg>
}
