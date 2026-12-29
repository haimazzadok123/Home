# Real terrain for Sky Force

Builds `tools/sky-force-site/game/land/<region>.json` (heights, land mask) and `.webp` (satellite picture),
sampled on the same grid the game draws. Needs numpy, scipy and Pillow. Run in this folder:

    mkdir -p t && python3 dl.py leb && python3 bake.py leb && python3 pack.py leb

`place.py` looks for flat spots for the sites. The site positions in the game are invented.

- Pictures: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus
  Sentinel data 2016), CC BY 4.0. Later years are non-commercial, so stay on the 2016 layer.
- Heights: Terrain Tiles on AWS, see https://github.com/tilezen/joerd/blob/master/docs/attribution.md
