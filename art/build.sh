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
mkdir -p "$work"/{art,web/assets}
cp "$art"/*.py "$art"/relay-fit.json "$art"/mio-face.json "$work/art/"
if [[ -n ${MIO_FACE:-} ]]; then
  cp -- "$MIO_FACE" "$work/art/mio-face.json"
fi
python3 "$work/art/face_spec.py" >/dev/null
run_blender() {
  "$blender" --background --factory-startup --disable-autoexec --python-exit-code 1 "$@"
}
python3 "$work/art/tram_texture.py" "$work/s06.jpg"
run_blender -P "$work/art/tram.py" -- "$work/s06.jpg" "$work/tram.blend"
run_blender -P "$work/art/architecture.py" -- "$work/architecture.blend"
for model in street courier; do
  run_blender -P "$work/art/$model.py" -- --blend "$work/$model.blend"
done
rm "$work/s06.jpg"

# Reopen the saved documents after removing all standalone generated textures.
cat > "$work/verify.py" <<'PY'
import json
import struct
from pathlib import Path
import bpy

root = Path(__file__).resolve().parent
for name in ("architecture", "courier", "street", "tram"):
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
run_blender -P "$work/verify.py"
mkdir -p -- "$output"
cp "$work"/*.blend "$work"/web/assets/*.glb "$output/"
echo "Built four Blender documents and four GLBs in $output"
