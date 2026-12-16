import { useRef, useState } from 'react'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { photoTables, type Cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import type { Equipped } from './Skins'

/** Use the same tableau for every surface so the player can compare contrast and perspective. */
export function TablePicture({ table, look }: { table: string; look?: Equipped }) {
  const room = photoTables.includes(table)
  if (room && !look) {
    const src = new URL(`./art/tables/${table}.webp`, import.meta.url).href
    return <img className="table-model perspective" src={src} data-color={table} alt="" draggable={false} />
  }
  const face = (id: number) => <img key={id} src={faceImage(faceSkinOf(look!.face), id)} alt="" draggable={false} />
  return <span className={'table-picture shop-preview ' + (room ? 'perspective' : 'flat')} data-color={table} aria-hidden="true">
    <span className="color-swatch" />
    {look && <span className="sample-deal">
      <span className="sample-side">{[25, 5, 24, 21].map(face)}</span>
      <span className="sample-middle">
        <span><Back player={1} />{face(4)}</span>
        <span className="sample-foundations">{[26, 13, 0, 39].map(face)}</span>
        <span><Back player={0} design={look.back as BackDesign} />{face(45)}</span>
      </span>
      <span className="sample-side">{[32, 20, 48, 3].map(face)}</span>
    </span>}
    {look && <span className={'touch-swatch skin-' + look.skin} />}
  </span>
}

export function useTableMode(initial: string) {
  const [perspective, setPerspective] = useState(photoTables.includes(initial))
  return { perspective, setPerspective, matches: (item: Cosmetic) => photoTables.includes(item.value) === perspective }
}

export function TableModes({ language, mode }: { language: Language; mode: ReturnType<typeof useTableMode> }) {
  return <div className="table-modes">
    {[false, true].map(photo => <button key={String(photo)} aria-pressed={mode.perspective === photo}
      aria-label={translate(language, photo ? '3D tables' : '2D tables')} onClick={() => mode.setPerspective(photo)}>
      <bdi dir="ltr">{photo ? '3D' : '2D'}</bdi>
    </button>)}
  </div>
}

/** Compare the current list in its display order without committing a selection. */
export function TablePreview({ language, look, item, items, onSelect }: {
  language: Language
  look: Equipped
  item: Cosmetic
  items: Cosmetic[]
  onSelect: (table: Cosmetic) => void
}) {
  const start = useRef<number | undefined>(undefined)
  const rtl = language === 'he'
  const index = items.findIndex(c => c.id === item.id)
  const canStep = index >= 0 && items.length > 1
  function step(n: number) {
    if (canStep) onSelect(items[(index + n + items.length) % items.length])
  }
  return <div className="table-stage" onTouchStart={e => { start.current = e.touches[0].clientX }}
    onTouchEnd={e => {
      const dx = e.changedTouches[0].clientX - (start.current ?? e.changedTouches[0].clientX)
      if (Math.abs(dx) > 48) step((dx > 0) === rtl ? 1 : -1)
    }}>
    <TablePicture table={item.value} look={look} />
    {canStep && <>
      <button aria-label={translate(language, 'Previous')} onClick={() => step(-1)}>{rtl ? '›' : '‹'}</button>
      <button aria-label={translate(language, 'Next')} onClick={() => step(1)}>{rtl ? '‹' : '›'}</button>
    </>}
  </div>
}
