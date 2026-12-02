"""Encode supplied originals without cropping, recolouring or synthesizing artwork."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
for name in ('hero-cyber-body', 'auth-cyber-heart'):
    source = root / 'public' / 'images' / f'{name}.png'
    image = Image.open(source).convert('RGB')
    image.save(source.with_suffix('.webp'), 'WEBP', quality=94, method=6)
    small = image.resize((640, round(image.height * 640 / image.width)), Image.Resampling.LANCZOS)
    small.save(source.with_name(f'{name}-640.webp'), 'WEBP', quality=92, method=6)
    print(f'{name}: original {image.width}x{image.height}; WebP {source.with_suffix(".webp").stat().st_size:,} bytes')
