"""Validate the dimensions used for the head mesh and its texture atlases."""
import json
from pathlib import Path

RANGES = {
    "jaw": {"width": (.93, 1.06)},
    "eyes": {"inner": (14, 19), "width": (42, 48), "rise": (-2, 8),
             "height": (.83, 1.16), "iris": (.88, 1.12)},
    "brows": {"offset": (-2, 4), "arch": (2, 7), "thickness": (2, 5)},
    "nose": {"bridge": (.7, 1.25), "tip": (.7, 1.25)},
    "mouth": {"width": (36, 46), "corners": (-1, 4), "fullness": (.72, 1.24)}
}


def read(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    if type(data) is not dict or data.keys() != RANGES.keys():
        raise ValueError('Expected sections ' + ', '.join(RANGES))
    for region, bounds in RANGES.items():
        values = data[region]
        if type(values) is not dict or values.keys() != bounds.keys():
            raise ValueError(region + ' requires ' + ', '.join(bounds))
        for name, (low, high) in bounds.items():
            v = values[name]
            if type(v) not in (int, float) or not low <= v <= high:
                raise ValueError(f'{region}.{name} must be in [{low}, {high}]')
    return data


if __name__ == '__main__':
    import sys
    path = sys.argv[1] if len(sys.argv) > 1 else Path(__file__).with_name('mio-face.json')
    print(json.dumps(read(path), indent=2))
