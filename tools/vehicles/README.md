# Vehicles and buildings

`build.cjs` turns free models (Objaverse / Sketchfab, all CC BY 4.0, listed in `../sky-force-site/game/credits.html`) into
`game/veh/veh.bin` and `veh.webp`: straightened, real size in metres, cut down in triangles, one shared texture.
`spec.mjs` says which model becomes what. Work folder: `glb/<first 8 letters of the id>.glb`, `three/`, `nm/node_modules/meshoptimizer`.
Models come from huggingface.co/datasets/allenai/objaverse (metadata + glbs). Take only `by` or `cc0`, and leave out anything that looks taken from a commercial game.
How they are put together (truck with gun, launcher with raised missile) is `REALS` in the game.
