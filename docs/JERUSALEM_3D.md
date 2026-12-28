# Original Jerusalem 3D experience in AMUHack

The original Alquds-Hackathon navigation engine and scene are imported from commit
`cbd14b72edbf4ca971f86901a8249b3c97b0892f`. The original optimized glTF
has 857,722 triangles, 25 meshes, 15 materials and 15 textures. Geometry and
texture bytes are unchanged from the source optimized model.

- Open **3D Tour** in the bottom navigation and select **Enter Experience**.
- Desktop: click to enter pointer lock, then WASD and mouse look.
- Mobile: drag to look, use the independent virtual joystick to walk.
- Original BVH collision mesh, capsule movement, gravity/grounding, stair
  step-up, spawn selection, reset, fullscreen, and heritage hotspot.
- Back returns to the landing and restores AMUHack navigation. Original
  diagnostic state is available in the developer console; the C key toggles
  collision debugging in development.

## Assets
The source repo's optimized scan is ~91 MiB. To avoid duplicating large binaries
in Git, the pinned original model is materialized into `public/models/jerusalem-old-city-optimized/`
by `npm run prepare:3d` (also run before dev/build/test). Every file is verified
against the source byte count and SHA-256 manifest. Build output includes these
local files; no external model host is contacted during the tour. A first-time
setup requires internet access to the original public GitHub repository, or a
copy of that exact optimized directory. The small glTF descriptor and license
are committed, and all downloaded binaries are ignored by Git.

Model: [The Old City Jerusalem](https://sketchfab.com/3d-models/the-old-city-jerusalem-b95472ba76a74c7dac4b9a8d482b6055)
by [MiddleAsset](https://sketchfab.com/middleasset), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The original project resized textures; no further asset changes were made here.
