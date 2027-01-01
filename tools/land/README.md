# Real terrain for Sky Force

Builds `tools/sky-force-site/game/land/<region>.json` (heights, land mask) and `.webp` (satellite picture),
sampled on the same grid the game draws. Needs numpy, scipy and Pillow. Run in this folder:

    mkdir -p t && python3 dl.py leb && python3 bake.py leb && python3 pack.py leb

`place.py` looks for flat spots for the sites. The site positions in the game are invented.

- Pictures: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus
  Sentinel data 2016), CC BY 4.0. Later years are non-commercial, so stay on the 2016 layer.
- Heights: Terrain Tiles on AWS, see https://github.com/tilezen/joerd/blob/master/docs/attribution.md

## Real cities (Tel Aviv)

`osm.py` cuts buildings, streets, parks and the coastline out of an OpenStreetMap extract (.osm.pbf, needs `osmium`) into tlv.json.
`python3 city.py tlv.json` writes `tlv.bin` (building shapes and heights, trees) and `tlv.webp` (streets); needs shapely.
`python3 facades.py <photos>` writes `tlvf.webp`. Run city.py before pack.py: it also writes the coastline that pack.py uses (`tlv_side.json`).

- Buildings, streets, coast: (c) OpenStreetMap contributors, ODbL. Heights missing there are estimates.
- Facades: photographs by Daniel Rosehill, "Tel Aviv Urban Photography Dataset", CC BY 4.0 (the common plaster house is drawn).

## The whole country (free flight)

One game metre is four real metres; the grid is even over the country and stretches to the horizon at the edges.
In a working folder with `il.pbf` (OpenStreetMap extract): `python3 israel_osm.py`, then `mkdir -p t && python3 israel_tiles.py`, then `python3 israel.py 420`
(420 = smallest building footprint kept, in square metres). Writes `il.json`, `il.webp`, `il.bin`. Building heights missing in OSM are estimates and are drawn
twice as tall as the scale; the power station chimneys and their heights are from OSM.

## Towns in the other regions

`towns.py <region> <country.osm.pbf> <smallest footprint>` then `towns_pack.py <region> <folder> <most buildings>` write `<region>.bin`: real buildings as boxes,
1.6 times life size, none near a target, a runway or a road of a mission (`sites.json`, collected from the running game). They are scenery, never targets.

## Mount Hermon in the snow (`her`)

Built like the others; the picture is a summer one. Snow is laid on by the game (`snowU`: land shader, `snowy()` for trees and rocks, roofs in `boxM`).
Its buildings come from three extracts (Israel, Lebanon, Syria): run `towns.py her` on each and join the three `raw_her.npy`.
