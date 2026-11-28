# Dialogue portraits

These dialogue portraits are crops from the character sheet supplied for the
project. They are separate from the small Queen and Rayen characters used in
the world and are not enlarged walking sprites. The source expression panels
have painted backdrops, which are retained in the portrait crops.

`queen.png` and `knight.png` are horizontal five-frame sheets. Frame order is
neutral, happy, serious, sad, surprised. Dialogue definitions select a frame
explicitly; there is no randomized appearance. Rayen has no distinct smiling
portrait in the supplied sheet, so his calm expression is used for happy lines.
`letter.png` is the portrait art used when the ancient letter is speaking.

Regenerate the crops with `scripts/import_portraits.py`, passing the original
1152x768 supplied sheet. The importer uses Pillow; only the generated PNGs are
needed at runtime.
