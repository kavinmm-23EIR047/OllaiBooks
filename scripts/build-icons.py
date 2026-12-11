"""Regenerate every OlaiBooks icon from one clean master.

    python scripts/build-icons.py

Source: assets/brand/ollaibooks-mark.png - the white artwork + "olaibooks"
wordmark on a transparent background (1024x1024).

Every icon is drawn with high-contrast #0066FF emblem artwork on clean #FFFFFF
white backgrounds, so web, Android, iOS, Windows and macOS look identical.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BLUE = (0, 102, 255)      # #0066FF - brand accent & artwork color
WHITE = (255, 255, 255)   # #FFFFFF - clean high-contrast icon background
TILE_BORDER = (203, 213, 225)  # subtle crisp border for rounded desktop icons
MASTER = ROOT / 'assets' / 'brand' / 'ollaibooks-mark.png'


def extract_master() -> Image.Image:
    src = Image.open(ROOT / 'apk' / 'assets' / 'icon-only.png').convert('RGB')
    red = src.getchannel('R')  # background red is ~0, white artwork is 255
    alpha = red.point(lambda v: 0 if v < 24 else 255 if v > 232 else int((v - 24) * 255 / 208))
    # Remove the generator sparkle in the bottom-right corner.
    ImageDraw.Draw(alpha).rectangle((850, 850, 1023, 1023), fill=0)
    mark = Image.new('RGBA', src.size, (255, 255, 255, 0))
    mark.putalpha(alpha)
    MASTER.parent.mkdir(parents=True, exist_ok=True)
    mark.save(MASTER, optimize=True)
    return mark


def load_master() -> Image.Image:
    return Image.open(MASTER).convert('RGBA') if MASTER.exists() else extract_master()


def trimmed(mark: Image.Image, bottom: int | None = None) -> Image.Image:
    art = mark if bottom is None else mark.crop((0, 0, mark.width, bottom))
    return art.crop(art.getchannel('A').getbbox())


def place(canvas: Image.Image, art: Image.Image, fraction: float) -> Image.Image:
    """Scale art so its longest side is `fraction` of the canvas, then centre it."""
    side = int(min(canvas.size) * fraction)
    scaled = art.copy()
    scaled.thumbnail((side, side), Image.LANCZOS)
    x = (canvas.width - scaled.width) // 2
    y = (canvas.height - scaled.height) // 2
    canvas.alpha_composite(scaled, (x, y))
    return canvas


def square(size: int, art: Image.Image, fraction: float, bg=WHITE) -> Image.Image:
    canvas = Image.new('RGBA', (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    return place(canvas, art, fraction)


def rounded_tile(size: int, art: Image.Image) -> Image.Image:
    """macOS / Windows style: clean white rounded square with subtle border & blue emblem."""
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    tile = int(size * 824 / 1024)
    off = (size - tile) // 2
    radius = int(tile * 0.225)
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (off * 4, off * 4, (off + tile) * 4, (off + tile) * 4), radius=radius * 4, fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    tile_surface = Image.new('RGBA', (size, size), WHITE + (255,))
    draw = ImageDraw.Draw(tile_surface)
    draw.rounded_rectangle((off, off, off + tile - 1, off + tile - 1), radius=radius, outline=TILE_BORDER + (255,), width=max(2, size // 180))
    canvas.paste(tile_surface, (0, 0), mask)
    inner = Image.new('RGBA', (tile, tile), (0, 0, 0, 0))
    place(inner, art, 0.80)
    canvas.alpha_composite(inner, (off, off))
    return canvas


def save(img: Image.Image, rel: str, rgb: bool = True) -> None:
    out = ROOT / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    (img.convert('RGB') if rgb else img).save(out, optimize=True)
    print('wrote', rel, img.size)


def main() -> None:
    mark = load_master()
    emblem = trimmed(mark)  # clean text-free circular emblem
    full = emblem

    # Web / PWA
    save(square(192, full, 0.86), 'apps/web/public/ollaibooks-icon-192.png')
    save(square(512, full, 0.86), 'apps/web/public/ollaibooks-icon-512.png')
    save(square(512, full, 0.66), 'apps/web/public/ollaibooks-maskable-512.png')  # inside the 80% safe circle
    save(square(180, full, 0.84), 'apps/web/public/apple-touch-icon.png')
    save(square(256, full, 0.86), 'apps/web/public/ollaibooks-logo.png')
    save(square(256, emblem, 0.88), 'apps/web/src/app/icon.png')  # browser tab favicon

    # Android + iOS (@capacitor/assets input)
    save(square(1024, full, 0.80), 'apk/assets/icon-only.png')
    save(square(1024, full, 0.58, bg=None), 'apk/assets/icon-foreground.png', rgb=False)  # adaptive safe zone
    save(Image.new('RGB', (1024, 1024), WHITE), 'apk/assets/icon-background.png')
    splash = square(2732, full, 0.30)
    save(splash, 'apk/assets/splash.png')
    save(splash, 'apk/assets/splash-dark.png')

    # Windows + macOS (electron-builder converts this to .ico / .icns)
    save(rounded_tile(1024, full), 'apps/desktop/icon.png', rgb=False)


if __name__ == '__main__':
    main()
