import argparse
from pathlib import Path

from PIL import Image


FRAME_WIDTH, FRAME_HEIGHT = 160, 192
OUTPUT = Path(__file__).resolve().parents[1] / "public" / "assets" / "portraits"

PORTRAIT_CROPS = {
    "queen": (
        (946, 19, 1046, 128),
        (1047, 19, 1145, 128),
        (946, 131, 1046, 240),
        (946, 244, 1046, 364),
        (1047, 131, 1145, 240),
    ),
    "knight": (
        (946, 631, 1046, 752),
        (1047, 515, 1145, 630),
        (946, 397, 1046, 514),
        (946, 515, 1046, 630),
        (1047, 397, 1145, 514),
    ),
}


def prepare_frame(sheet: Image.Image, bounds: tuple[int, int, int, int]) -> Image.Image:
    left, top, right, bottom = bounds
    portrait = sheet.crop((left + 7, top + 7, right - 7, bottom - 7)).convert("RGBA")
    alpha = portrait.getchannel("A").point(lambda value: value if value > 24 else 0)
    portrait.putalpha(alpha)
    content = alpha.getbbox()
    if content is None:
        raise ValueError(f"No portrait artwork found in crop {bounds}")

    portrait = portrait.crop(content)
    scale = min((FRAME_WIDTH - 10) / portrait.width, (FRAME_HEIGHT - 8) / portrait.height)
    size = (round(portrait.width * scale), round(portrait.height * scale))
    portrait = portrait.resize(size, Image.Resampling.LANCZOS)

    frame = Image.new("RGBA", (FRAME_WIDTH, FRAME_HEIGHT), (0, 0, 0, 0))
    frame.alpha_composite(portrait, ((FRAME_WIDTH - size[0]) // 2, FRAME_HEIGHT - size[1] - 4))
    return frame


def main() -> None:
    parser = argparse.ArgumentParser(description="Import dialogue portraits from the supplied character sheet.")
    parser.add_argument("sprite_sheet", type=Path, help="Path to the supplied transparent character sheet")
    args = parser.parse_args()

    with Image.open(args.sprite_sheet) as source:
        if source.size != (1152, 768):
            raise ValueError(f"Expected a 1152x768 character sheet, got {source.size}")
        sheet = source.convert("RGBA")

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for character, crops in PORTRAIT_CROPS.items():
        atlas = Image.new("RGBA", (FRAME_WIDTH * len(crops), FRAME_HEIGHT), (0, 0, 0, 0))
        for index, bounds in enumerate(crops):
            atlas.alpha_composite(prepare_frame(sheet, bounds), (index * FRAME_WIDTH, 0))
        atlas.save(OUTPUT / f"{character}.png", optimize=True)


if __name__ == "__main__":
    main()
