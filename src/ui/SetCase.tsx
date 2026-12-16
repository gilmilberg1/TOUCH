/** The case has a separate lid, lining and pull tab so the same model can open after purchase. */
export function SetCase({ theme }: { theme: string }) {
  return <span className="set-case" data-theme={theme} aria-hidden="true">
    <span className="case-base" />
    <span className="case-inside" />
    <span className="case-lid"><span>♠︎</span>TOUCH</span>
    <span className="case-ribbon"><b>T</b></span>
  </span>
}
