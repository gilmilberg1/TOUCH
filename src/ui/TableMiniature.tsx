import club from './tables/club.webp'
import velvet from './tables/velvet.webp'
import home from './tables/home.webp'
import vacation from './tables/vacation.webp'
import marble from './tables/marble.webp'
import photo from './tables/photo.webp'

/** Standalone angled renders of the six rooms' tables. Each takes its surface, rim, inner line and
 * spade badge from the room the player sees in the game (scripts/store/render-tables.py). */
const pictures: Record<string, string> = { club, velvet, home, vacation, marble, photo }

export function TableMiniature({ table }: { table: string }) {
  return <img className="table-model perspective" src={pictures[table]} alt="" draggable={false} data-color={table} />
}
