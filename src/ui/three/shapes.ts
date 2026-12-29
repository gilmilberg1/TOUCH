/** The two round tables; the other rooms' tables are long. Kept apart from the 3D code, which loads only on demand. */
export const roundTable = (table: string) => table === 'club' || table === 'velvet'
