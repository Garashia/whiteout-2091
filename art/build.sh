#!/usr/bin/env bash
# Rebuild the editable Blender sources and their matching browser assets.
# Usage: bash art/build.sh [OUTPUT_DIR]     (default: <repo>/build/art)
# Linux dependencies: Blender 4.3 with glTF export, python3, NumPy and Pillow
# in both Python environments, fonts-noto-cjk and fonts-dejavu-core.
set -euo pipefail
if (( $# > 1 )); then
  echo "Usage: bash art/build.sh [OUTPUT_DIR]" >&2
  exit 2
fi
art=$(cd -- "$(dirname -- "$0")" && pwd -P)
output=${1:-"$art/../build/art"}
blender=${BLENDER:-blender}

# The generators resolve web/assets relative to their own location. Keep all
# intermediate output isolated until both formats have passed inspection.
work=$(mktemp -d "${TMPDIR:-/tmp}/whiteout.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work"/{art/editable,web/assets/surfaces}
cp "$art"/*.py "$work/art/"
# People and clothes are sewn on the visitor's own body, and the vehicles bring folders of their own.
# The game's copy is packed; squeeze.mjs opens it (npm install --no-save meshoptimizer@1.3.0).
node "$art/squeeze.mjs" --open "$art/../web/assets/shibu.glb" "$work/web/assets/shibu.glb"
mkdir -p "$work"/{art/editable,web/assets}/vehicles
run_blender() {
  "$blender" --background --factory-startup --disable-autoexec --python-exit-code 1 "$@"
}
python3 "$work/art/tram_texture.py" "$work/s06.jpg"
run_blender -P "$work/art/tram.py" -- "$work/s06.jpg" "$work/tram.blend"
run_blender -P "$work/art/architecture.py" -- "$work/architecture.blend"
run_blender -P "$work/art/street.py" -- --blend "$work/street.blend"
rm "$work/s06.jpg"
# Pictures of the ground: pavings, manhole covers and road lettering.
python3 "$work/art/paving.py" "$work/web/assets/surfaces"
# Untextured sets: the game applies its own finishes by mesh name. The foliage
# atlas comes first because the trees are cut from it.
python3 "$work/art/fabrics.py"
for set in foliage fittings ground flora cars mountains heritage akarenga viaduct people wardrobe; do
  run_blender -P "$work/art/$set.py"
done
run_blender -P "$work/art/people.py" -- light
for set in bus tram express; do run_blender -P "$work/art/vehicles.py" -- "$set"; done

# Reopen the saved documents after removing all standalone generated textures.
cat > "$work/verify.py" <<'PY'
import json
import struct
from pathlib import Path
import bpy

root = Path(__file__).resolve().parent
for name in ("architecture", "street", "tram"):
    bpy.ops.wm.open_mainfile(filepath=str(root / (name + ".blend")), load_ui=False)
    images = [im for im in bpy.data.images if im.source == "FILE" and im.users]
    if not images or not all(im.packed_file and im.packed_file.size for im in images):
        raise RuntimeError(f"{name}: missing packed texture")
    # The unpack command should write inside the project, not to a build host path.
    for image in images:
        image.filepath_raw = "//textures/" + Path(image.filepath).name
        for item in image.packed_files:
            item.filepath = image.filepath_raw
    bpy.ops.wm.save_as_mainfile(filepath=str(root / (name + ".blend")), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(root / (name + ".blend")), load_ui=False)
    for image in bpy.data.images:
        if image.source == "FILE" and image.users:
            if not image.packed_file or not image.filepath.startswith("//textures/") or min(image.size) < 1:
                raise RuntimeError(f"{name}: could not reopen {image.name}")
    data = (root / "web/assets" / (name + ".glb")).read_bytes()
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise RuntimeError(f"{name}: malformed GLB header")
    doc = json.loads(data[20:20 + length])
    if not doc["meshes"] or not doc["images"] or any(
            "bufferView" not in image for image in doc["images"]):
        raise RuntimeError(f"{name}: expected geometry and embedded textures")
    print(f"{name}: {len(images)} packed images, {len(doc['meshes'])} glTF meshes, {size:,} bytes")
PY
cat >> "$work/verify.py" <<'PY'

sets = ["fittings", "ground", "flora", "cars", "mountains", *("heritage/" + n for n in ("museum", "archive", "brewery", "warehouse", "civic", "glasshouse", "akarenga", "akarenga-hall")),
        *("viaduct/" + n for n in ("span", "bridge", "depot"))]
for name in sets:
    data = (root / "web/assets" / (name + ".glb")).read_bytes()
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    doc = json.loads(data[20:20 + length])
    if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON") or not doc["meshes"]:
        raise RuntimeError(f"{name}: malformed GLB")
    if name not in ("flora", "cars", "mountains") and any(node.get("name", "").count(".") != 2 for node in doc["nodes"] if "mesh" in node):
        raise RuntimeError(f"{name}: meshes must be called PREFIX.GROUP.KIND")
    print(f"{name}: {len(doc['meshes'])} glTF meshes, {size:,} bytes")
PY
run_blender -P "$work/verify.py"
mkdir -p -- "$output"
cp "$work"/*.blend "$output/"
rm "$work/web/assets/shibu.glb"
cp -R "$work/art/editable/." "$work/web/assets/." "$output/"
echo "Built the Blender documents and GLBs in $output"
