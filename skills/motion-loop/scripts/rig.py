"""Validate a per-image motion rig and serialize only finite numeric values."""

import json
import math


def pack(path, image_hash, w, h):
    data = json.loads(path.read_text())

    def check(condition, message):
        if not condition:
            raise ValueError(message)

    def vector(row, n):
        check(
            isinstance(row, list)
            and len(row) == n
            and all(type(x) in (int, float) and math.isfinite(x) for x in row),
            f"Expected {n} numbers",
        )
        return row

    check(
        isinstance(data, dict) and set(data) <= {"sha256", "breath", "nod", "eyes"},
        "Unknown rig field",
    )
    check(data.get("sha256") == image_hash, "Rig must match the full SHA-256 of the local image")
    output = []
    for group in ["breath", "nod"]:
        regions = data.get(group, [])
        check(
            isinstance(regions, list) and len(regions) <= 32,
            "Expected a list of at most 32 regions",
        )
        output.append(len(regions))
        for region in regions:
            x, y, rx, ry, dx, dy = vector(region, 6)
            check(
                0 <= x < w
                and 0 <= y < h
                and 0 < rx <= 2 * w
                and 0 < ry <= 2 * h
                and abs(dx) < rx
                and abs(dy) < ry,
                "Check region center, radii and offsets in original pixels",
            )
            output.extend(region)
    eyes = data.get("eyes", [])
    check(isinstance(eyes, list) and len(eyes) <= 12, "Expected an array of eye curves")
    output.append(len(eyes))
    for eye in eyes:
        check(
            isinstance(eye, dict) and set(eye) == {"curve", "skin", "ink", "width"},
            "Expected curve, skin, ink and width",
        )
        curve = eye["curve"]
        check(isinstance(curve, list) and 3 <= len(curve) <= 128, "An eyelid needs 3 to 128 points")
        output.append(len(curve))
        last = -1
        for point in curve:
            x, t, b = vector(point, 3)
            check(
                last < x < w and 0 <= x and 0 <= t <= b < h,
                "Check eye coordinates and sort by increasing x",
            )
            last = x
            output.extend(point)
        for key in ("skin", "ink"):
            rgb = vector(eye[key], 3)
            check(all(0 <= c <= 255 for c in rgb), "Use RGB values from 0 through 255")
            output.extend(rgb)
        width = vector([eye["width"]], 1)[0]
        check(0.25 <= width <= w / 10, "Check lash half-width")
        output.append(width)
    check(any(data.get(k) for k in ("eyes", "breath", "nod")), "Empty rig")
    return data, " ".join(map(str, output))
