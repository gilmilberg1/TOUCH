import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { photoTables, type Cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import type { Equipped } from './Skins'
import tableIcon from './art/table-icon.webp'

/** Use the same tableau for every surface so the player can compare contrast and perspective. */
export function TablePicture({ table, look }: { table: string; look?: Equipped }) {
  const room = photoTables.includes(table)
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

export function TableGallery({ language, look, items, mode, initial, detail, open }: {
  language: Language
  look: Equipped
  items: Cosmetic[]
  mode: ReturnType<typeof useTableMode>
  initial?: string
  detail?: (item: Cosmetic) => ReactNode
  open: (item: Cosmetic) => void
}) {
  const t = (key: string) => translate(language, key)
  const [choice, setChoice] = useState(initial ?? look.table)
  const start = useRef<number | undefined>(undefined)
  const selected = items.find(c => c.value === choice) ?? items.find(c => c.value === 'vacation') ?? items[0]
  const step = (n: number) => setChoice(items[(items.indexOf(selected) + n + items.length) % items.length].value)
  const rtl = language === 'he'
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = strip.current
    const tile = row?.querySelector('[aria-pressed="true"]')
    if (!row || !tile) return
    const a = row.getBoundingClientRect(), b = tile.getBoundingClientRect()
    if (b.left < a.left || b.right > a.right) row.scrollLeft += b.left - a.left - (a.width - b.width) / 2
  }, [selected, rtl])
  return <div className="table-gallery">
    <div className="table-modes">
      {[false,true].map(photo => <button key={String(photo)} aria-pressed={mode.perspective === photo}
        aria-label={t(photo ? '3D tables' : '2D tables')} onClick={() => mode.setPerspective(photo)}>
        {photo ? <img src={tableIcon} alt="" /> : <span className="flat-icon">♠︎</span>}
        <b dir="ltr">{photo ? '3D' : '2D'}</b>
      </button>)}
    </div>
    {selected && <>
      <div className="table-stage" onTouchStart={e => { start.current = e.touches[0].clientX }}
        onTouchEnd={e => {
          const dx = e.changedTouches[0].clientX - (start.current ?? e.changedTouches[0].clientX)
          if (Math.abs(dx) > 48) step((dx > 0) === rtl ? 1 : -1)
        }}>
        <TablePicture table={selected.value} look={look} />
        {items.length > 1 && <>
          <button aria-label={t('Previous')} onClick={() => step(-1)}>{rtl ? '›' : '‹'}</button>
          <button aria-label={t('Next')} onClick={() => step(1)}>{rtl ? '‹' : '›'}</button>
        </>}
      </div>
      <div className="table-choice">
        <strong aria-live="polite">{t(selected.label)}</strong>{detail?.(selected)}
        <button onClick={() => open(selected)}>{t('Full preview')}</button>
      </div>
      <div ref={strip} className="table-strip">{items.map(c =>
        <button key={c.id} aria-label={t(c.label)} aria-pressed={selected === c} onClick={() => setChoice(c.value)}>
          <TablePicture table={c.value} />
        </button>)}</div>
    </>}
  </div>
}
