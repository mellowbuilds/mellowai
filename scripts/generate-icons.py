from pathlib import Path
from struct import pack
from io import BytesIO

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "brand-source.png"
OUTPUT = ROOT / "src-tauri" / "icons"
PUBLIC = ROOT / "public" / "mellow-icon.png"
SIZES = (16, 32, 48, 64, 128, 256, 512)


def rounded_icon(crop: Image.Image, size: int) -> Image.Image:
    base = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    artwork = crop.convert("RGBA").resize((880, 880), Image.Resampling.LANCZOS)
    base.alpha_composite(artwork, (72, 72))
    mask = Image.new("L", (1024, 1024), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, 1023, 1023), radius=225, fill=255)
    base.putalpha(Image.composite(base.getchannel("A"), Image.new("L", (1024, 1024), 0), mask))
    return base.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Missing source image: {SOURCE}")
    image = Image.open(SOURCE).convert("RGB")
    width, height = image.size
    side = min(width // 2, height)
    x0 = (width - side) // 2
    main_crop = image.crop((x0, 0, x0 + side, side))
    star_crop = image.crop((575, 218, 1065, 708))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.parent.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        crop = star_crop if size <= 32 else main_crop
        result = rounded_icon(crop, size)
        result.save(OUTPUT / f"{size}x{size}.png")
    rounded_icon(main_crop, 256).save(OUTPUT / "128x128@2x.png")
    rounded_icon(main_crop, 256).save(PUBLIC)
    ico_sizes = (16, 32, 48, 64, 128, 256)
    ico_images = [rounded_icon(star_crop if size <= 32 else main_crop, size) for size in ico_sizes]
    payloads = []
    for icon in ico_images:
        buffer = BytesIO()
        icon.save(buffer, format="PNG")
        payloads.append(buffer.getvalue())
    header = pack("<HHH", 0, 1, len(ico_sizes))
    offset = 6 + 16 * len(ico_sizes)
    records = []
    for size, payload in zip(ico_sizes, payloads):
        dimension = 0 if size == 256 else size
        records.append(pack("<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(payload), offset))
        offset += len(payload)
    (OUTPUT / "icon.ico").write_bytes(header + b"".join(records) + b"".join(payloads))
    print(f"Created rounded-square icons from {SOURCE.name} in {OUTPUT}")


if __name__ == "__main__":
    main()
