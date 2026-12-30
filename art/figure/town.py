"""Everybody else."""
import numpy as np
from PIL import Image
from .face import Face

JOBS = []


def faces(path):
    f = Face(fine=2, brow_w=.8)
    im = np.ones((1024, 2048, 3))
    im[:, :1024] = f.picture(1024)
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=92, method=6)


def build(name, raw, surf):
    raise NotImplementedError


def collect(raw):
    return []
