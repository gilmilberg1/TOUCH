# Eclipse and Prism face skins

The faces in `src/ui/deck-eclipse` and `src/ui/deck-prism` (WebP, 360 x 524) were composed from the owner's
skin kit (`TOUCH_skin_kit.zip`: reference crops, plates and pip art) and the owner's generated court art
(`TOUCH-eclipse-court.zip`, `TOUCH-prism-court.zip`, plus the Prism Jack and Queen of Clubs). The source art is
not stored in this repository.

- `compose.py <kit folder> <out> <font>`: aces and numbered cards from the plates and pips; the kit's exact
  crops (Eclipse A♠ 7♥, Prism A♠ K♣) are kept as drawn. Corner indices are measured on those crops.
- `courts.py <work folder>`: the generated court art, cut inside its own frame and set into the deck's
  plate, frame and indices.
- `courts_clubs.py`: the Prism Jack and Queen of Clubs.
- `sheet.py <out> <theme>`: a contact sheet of the 52 cards.

The corner font is Libre Caslon Text Bold (SIL Open Font License 1.1).
