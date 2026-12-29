import { TableMiniature } from './TableMiniature'
import clubRoom from './club-table.webp'
import velvetRoom from './velvet-table.webp'
import homeRoom from './home-table.webp'
import vacationRoom from './vacation-table.webp'
import marbleRoom from './marble-table.webp'
import photoRoom from './photo-table.webp'
import { Back, faceImage, faceSkinOf } from './Card'
import type { BackDesign } from './backs'
import { photoTables } from './cosmetics'
import type { Equipped } from './Skins'

/** Use the same tableau for every surface so the player can compare contrast and perspective. */
export function TablePicture({ table, look }: { table: string; look?: Equipped }) {
  const room = photoTables.includes(table)
  if (room && !look) return <TableMiniature table={table} />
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

/**
 * The tables in two shelves, the same in the store and in Skins: the rooms' tables in 3D, the premium ones, and the
 * flat tables seen from above (the owner's words, 2.0.168: plainly 2D and 3D, 3D being the premium one).
 */
export const TABLE_SHELVES: readonly [string, readonly string[]][] = [
  ['Premium 3D tables', ['home', 'club', 'vacation', 'photo', 'marble', 'velvet']],
  ['Classic 2D tables', ['emerald', 'navy', 'burgundy', 'slate', 'wood', 'royal', 'midnight']],
]
/** Every table in shelf order: what a sheet swipes through. */
export const TABLE_ORDER: readonly string[] = TABLE_SHELVES.flatMap(([, values]) => values)

const ROOMS: Record<string, string> = { club: clubRoom, velvet: velvetRoom, home: homeRoom, vacation: vacationRoom, marble: marbleRoom, photo: photoRoom }
/**
 * A table's tile: a crop of the real game view. A room shows the room the game is played in; a flat table shows its
 * surface from above with a deal of cards in the player's own back and faces.
 */
export function TableScene({ table, look }: { table: string; look: Equipped }) {
  const room = ROOMS[table]
  if (room) return <span className="table-scene" data-color={table} aria-hidden="true"><img src={room} alt="" draggable={false} /></span>
  return <TablePicture table={table} look={look} />
}
