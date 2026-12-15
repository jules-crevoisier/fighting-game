"""Smog. Suivi des spirales du masque dans le référentiel du baudrier.

Préparer les matrices avec node tools/poses.mjs smog. L'option --essai
teste les patrons sous output/essayage avant publication des atlas.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy.spatial import cKDTree

root = Path(__file__).resolve().parents[1]
motion = root / 'output/mesh'
assets = (root / 'output/essayage/output/mesh') if '--essai' in sys.argv else motion
poses = json.loads((motion / 'smog.poses.json').read_text(encoding='utf-8'))
groups = json.loads((assets / 'smog.json').read_text(encoding='utf-8'))['groups']
geo = np.load(assets / 'smog.npz')
V, F = geo['v'], geo['f']
scale = poses['scale']
frames = [frame['bones'] for clip in poses['clips'] for frame in clip['frames']]
M = np.array(frames).reshape(-1, 15, 4, 4).transpose(0, 1, 3, 2).copy()
M[:, :, :3, 3] *= 1000 / scale
J = np.linalg.inv(M[:, 1, None]) @ M

def samples(tris, length):
    """Chaque sommet du maillage raffiné est à moins d'un pas de son voisin."""
    pieces = []
    while len(tris):
        done = np.max(np.linalg.norm(tris - np.roll(tris, 1, axis=1),axis=2), axis=1) <= length
        pieces.append(tris[done].reshape(-1,3))
        t = tris[~done].transpose(1,0,2)
        a,b,c = t
        d,e,f = (t + np.roll(t,-1,axis=0)) * .5
        tris = np.stack(((a,d,f),(d,b,e),(f,e,c),(d,e,f))).transpose(0,2,1,3).reshape(-1,3,3)
    return np.unique(np.vstack(pieces),axis=0)

strap = np.zeros(len(V),dtype=bool)
hoses = []
for name, i, n, _ in groups:
    if name.startswith('Sangle •') and np.all(V[i:i+n,8:10]==1):
        strap[i:i+n] = True
    if name == 'Flex • retour':
        hoses.append(V[i:i+n])
assert len(hoses)==2
points = V[F[np.all(strap[F],axis=1)],:3]*1000
tree = cKDTree(samples(points, 3.5))
socket = np.array([0,1505,185])
print(f'{len(frames)} poses, {len(tree.data)} points sur les sangles')
for k,tube in enumerate(hoses):
    tube = tube.reshape(-1,12,13)[:,:11]  # la dernière colonne ferme la couture UV
    tip = tube[tube[:,0,9]==2]
    base = tip[:,:,:3].astype(float)*1000
    w = tip[:,:,10]/255.
    arm = base - socket
    u = np.clip(np.linalg.norm(arm,axis=2)*scale/105,0,1)
    pivot = base-arm*(u*u*(3-2*u))[:,:,None]
    vec = pivot.reshape(-1,3)
    tr = J[:,2,:3]
    moved = tr @ np.c_[vec,np.ones(len(vec))].T
    p = base + (moved.transpose(0,2,1).reshape(len(J),*base.shape)-pivot)*w[:,:,None]
    axis = p.mean(2)
    radius = np.linalg.norm(p-axis[:,:,None,:],axis=3).max(axis=2)
    clearance = tree.query(axis)[0]-radius
    # Retirer un pas de l'échantillonnage et tout le débattement de l'accessoire.
    lower = float(clearance.min())-3.5-2.5/scale
    length = lambda a: np.linalg.norm(np.diff(a,axis=-2),axis=-1)
    ratio = length(axis)/length(base.mean(1))
    print(f'Flexible {k+1} | marge au baudrier > {lower:.1f} mm | allongement local '
          f'{ratio.min():.2f} à {ratio.max():.2f} | 98e centile {np.quantile(ratio,.98):.2f}')
    assert lower>=0 and .65<ratio.min() and ratio.max()<1.95 and np.quantile(ratio,.98)<1.50
