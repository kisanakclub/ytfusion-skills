# Motion and anatomy

## Select cues from the original

- **Eyes.** Use visible open eyes only. Look for hair, lenses and profile occlusion. The lid covers the iris. Keep pupils and face proportions stable. Time both eyes together, close quickly, briefly touch and relax open. Use variable spacing, with no half blink at a cut. Leave resting, shut or hidden eyes alone. For a requested opening from closed eyes, a matching open-eye reference or a separately authored rig is needed.
- **Breathing and attention.** A seated person may lift the shoulders slightly during an inhale. Lock the chair, chin silhouette and contact points. Try offsets of about 1–2 pixels on a 1080-line shot. Keep motion coherent inside a face. Use distinct cues for animals according to pose and species. Do not assume human blink or breathing rates for them. For a cat, try one slow chest rise with a separate, occasional ear turn pivoting at its base. Tail, ears and wings require their own attachment points.
- **Wind.** Anchor trunks and major branches. Rotate small leaf clusters around each petiole or twig in delayed response to a shared gust, with a short damped return. Protect the dark wood. Do not wave the whole canopy, bend buildings or animate every leaf at the same phase. Use depth-dependent speeds, occlusion and irregular drift for loose petals. Keep grass roots fixed.
- **Rigid motion.** Put the person, seat and ropes in the same pendulum frame. Limit independent motion to loose fabric and hair. For a train, give distant terrain, tree lines and near objects different speeds. Keep each tree's shape stable. For a boat, preserve the hull, attach the reflection to the waterline and move highlights separately.
- **Loop timing.** Sample frames 0 to N−1. Omit the duplicate endpoint. Match positions and velocities at the wrap. Handle resets offscreen or at zero opacity. Keep random samples consistent when graphics leave the viewport. Stagger events across the full cycle rather than duplicating a shorter clip. Use the speed control for the environment. Blinks and breathing have independent timing.

## New image with a living subject

Inspect a close crop before authoring numeric data. Coordinates are full pixels in the original stored raster, origin top left. Use an orientation-normalized working copy for images with EXIF rotation. Preserve the original. Compute its SHA-256 with `shasum -a 256` or `sha256sum`. Put the digest of the exact render input in a local JSON sidecar. The example below describes a hypothetical single visible eye. Replace every coordinate and color.

```json
{
  "sha256": "replace-with-full-input-sha256",
  "breath": [[560, 500, 194, 145, 0, -1.6]],
  "nod": [[552, 289, 132, 151, 0.5, -0.7]],
  "eyes": [
    {
      "curve": [[490, 245, 245], [501, 237, 251], [520, 235, 252], [539, 245, 245]],
      "skin": [147, 84, 53],
      "ink": [38, 22, 26],
      "width": 1.6
    }
  ]
}
```

- Omit unused groups. Each breath or nod entry uses `[centerX, centerY, radiusX, radiusY, shiftX, shiftY]`. Use a broad feathered area with space around rigid features. Prefer no deformation over dragging nearby architecture. These are small translations, unsuitable for a full head turn.
- Each eye takes one increasing-x array of `[x, upperLidY, closedLidY]` triples. Trace the existing angle and corners, sample the lid and lash colors in RGB 0–255, use half the lash thickness in pixels. Keep both eyes in the same event group. Do not apply this horizontal-lid approximation to rotated heads, photoreal close-ups or unusual anatomy without inspecting and refining the result.
- Run `python3 scripts/render.py art.png take.mp4 --rig shot.json --effect none --intensity 0 --subject subtle --blink auto --breath auto`. The rig uses the ambient renderer. Intensity 0 locks camera and particles. Ambient effects include dust, snow, embers, petals and none. Focus uses normalized `--focus X Y`. Without a rig, ambient keeps the subject still. Turning unsupported cues on explicitly fails.
- Review onset, contact and reopening frame by frame, with attention to highlights, eyelashes, pupil bleed and nearby texture. Keep the rig with the project if reproducibility matters. Do not place private images or identity information in the installed skill.

## New layout or custom physics

No source images or identifying digests ship in the kit. The five example layouts
have fixed coordinates for 1456×816 artwork. A matching size alone does not select
a layout. For a tested layout, the optional private registry is
`$XDG_CONFIG_HOME/motion-loop/scenes.json` (default `~/.config/motion-loop/scenes.json`).
Map the exact lowercase SHA-256 of the input file to the corresponding scene name,
one entry per image. Use `train`, `cherry`, `tide`, `wish` or `swing` only after
matching the geometry. Keep this file out of the repository and the install folder.
An explicit rig or `--scene ambient` skips the registry. For ordinary new artwork
use a rig or an ambient effect without creating a registry.

Copy the kit into a private working directory. Use [ambient.hpp](../assets/renderer/ambient.hpp) as a starting point. Its `draw` space is half the source pixel dimensions. Use `sampleSubject` for rig-aware texture reads. The reference scene headers are keyed to specific layouts. Re-register shapes rather than forcing their digest. Keep coordinates, layers, timebase, input validation and the output contract consistent.

Study just the relevant example in [the renderer](../assets/renderer/). Use `cherry.hpp` for anchored clusters, `train.hpp` for eyelids and parallax, `tide.hpp` for the boat, `wish.hpp` for a drifting seed, `swing.hpp` for the pendulum. Specialized articulated movement can require extra reference art or a separate 3D rig. Keep examples and actual capabilities distinct.
