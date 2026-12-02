"""Optimize locally rendered Z-Anatomy artwork; never synthesize anatomy."""
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
output = root / 'public' / 'images'
output.mkdir(parents=True, exist_ok=True)
source = root / 'artifacts' / 'cinematic-artwork'

human = Image.open(source / 'human-source.png').convert('RGBA')
# Keep the original upper-body camera composition, including transparent margins.
human = human.resize((1280, 1600), Image.Resampling.LANCZOS)
human.save(output / 'hero-anatomy.webp', 'WEBP', quality=93, method=6)
human.resize((640, 800), Image.Resampling.LANCZOS).save(output / 'hero-anatomy-640.webp', 'WEBP', quality=90, method=6)

heart = Image.open(source / 'heart-source.png').convert('RGBA')
heart = heart.crop(heart.getchannel('A').getbbox())
heart = ImageOps.contain(heart, (1100, 1200), Image.Resampling.LANCZOS)
canvas = Image.new('RGBA', (1400, 1600))
canvas.alpha_composite(heart, ((1400-heart.width)//2, (1600-heart.height)//2))
canvas.save(output / 'auth-heart.webp', 'WEBP', quality=94, method=6)
canvas.resize((700, 800), Image.Resampling.LANCZOS).save(output / 'auth-heart-700.webp', 'WEBP', quality=91, method=6)
for path in output.glob('*.webp'):
    with Image.open(path) as image:
        print(f'{path.name}: {image.width} x {image.height}, {path.stat().st_size:,} bytes')
