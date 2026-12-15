"""FANGSHIFT · Formes de confection à partir des cotes CAO.

Les volumes sous le costume servent uniquement aux collisions du métier
à coudre dans Blender. La peau de la forme est fermée, sans boîte, capsule
ou couvercle intérieur susceptible d'accrocher une manche.
Repère CAO et Blender en millimètres. Face à −Y, Z vertical.
"""
from pathlib import Path
import json
import sys
import hashlib

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
from fast_simplification import simplify
import trimesh

ROOT = Path(__file__).resolve().parents[2]
FILES = dict(oni='cyborg_200', echo='cyborg_200', kiba='kitsune_samurai', smog='stalker_960')
WORK = ROOT / 'output' / 'mesh'


def unit(v):
    return v / max(np.linalg.norm(v), 1.e-6)


def blend(a, b, k):
    """Union lissée du volume de deux masses adjacentes, rayon local k."""
    band = np.maximum(0., k - abs(a-b))
    return np.minimum(a,b) - .25 / k * band**2


class DressForm:
    def __init__(self, hero, j, step=5.):
        self.j = j
        self.hero = hero
        self.step = step
        # The mannequin is symmetric. Keep only the left half until meshing.
        self.origin = np.array([0.,-220.,-40.], dtype='f')
        self.size = (np.array([645.,240.,1980.])-self.origin)/step
        self.sdf = np.full(np.ceil(self.size).astype(int), 500., dtype='f')

    def gather(self, lo, hi, pad=55.):
        start = np.maximum(0, np.floor((lo-self.origin-pad)/self.step)).astype(int)
        end = np.minimum(self.size, np.ceil((hi-self.origin+pad)/self.step)).astype(int)
        box = tuple(map(slice,start,end))
        xyz = np.mgrid[box].astype('f') * self.step + self.origin.reshape(3,1,1,1)
        return self.sdf[box], np.moveaxis(xyz,0,-1)

    def form(self, points, width, e=2., side=(1.,0.,0.)):
        """Anatomical sections: centre, transverse radius, sagittal radius.

        Project onto the longitudinal axis of a dressmaker's form. Each section
        is free to slide perpendicular to the axis, e.g. for the arch of a shoe,
        the lumbar spine or the arc of the forearm. Clamp beyond both ends so
        a very tapered extremity cannot leave a phantom second surface.
        """
        p = np.asarray(points, dtype='f')
        mid, radii = p[:,:3],p[:,3:]
        axis = unit(mid[-1]-mid[0])
        b = unit(np.cross(axis, np.asarray(side, dtype='f')))
        a = np.cross(b,axis)
        t = (mid-mid[0])@axis
        assert np.min(np.diff(t)) > 0., (self.hero, p)
        curr, xyz = self.gather(mid.min(0)-radii.max(),mid.max(0)+radii.max(),pad=width+20.)
        xyz -= mid[0]
        u = xyz@axis
        # PCHIP once at 1 mm intervals. The volume uses linear interpolation
        # of this table, avoiding millions of Python callbacks.
        lattice = np.linspace(0.,t[-1], int(t[-1])+2)
        offsets = np.column_stack(((mid-mid[0])@a,(mid-mid[0])@b,radii))
        samples = PchipInterpolator(t, offsets)(lattice)
        s, v, r, h = [np.interp(u, lattice, f).astype('f') for f in samples.T]
        x, y = abs(xyz@a-s)/r, abs(xyz@b-v)/h
        radial = (np.hypot(x,y) if e==2. else (x**e+y**e)**(1./e))
        # Near the end-caps, limit the bias of the radial approximation.
        gap = (radial-1.)*np.minimum(r,h)
        cap = np.maximum(-u,u-t[-1])
        d = np.minimum(np.maximum(gap,cap),0.) + np.hypot(np.maximum(gap,0.),np.maximum(cap,0.))
        curr[:] = blend(curr,d,width)

    def muscle(self, centre, radii, width, axis=None):
        """Secondary padded volume, with soft union at the attachment."""
        p = np.asarray(centre,'f')
        r = np.asarray(radii,'f')
        curr,xyz = self.gather(p-r.max(),p+r.max(),width+15.)
        xyz -= p
        if axis is not None:
            v = unit(np.asarray(axis,'f'))
            w = unit(np.cross(v,[0.,-1.,0.]))
            xyz = xyz @ np.column_stack((w,np.cross(v,w),v)).astype('f')
        d = (np.linalg.norm(xyz/r,axis=-1)-1.) * np.min(r)
        curr[:] = blend(curr,d,width)

    def assemble(self):
        j = self.j
        bust, belt, jaw = j['chest'][2],j['pelvis'][2],j['neck'][2]
        eye, sh = j['eye_level'][2],j['shoulder_L'][2]
        s = dict(kiba=.96, smog=.89, echo=1., oni=1.16)[self.hero]
        self.form([(0,14,belt-115,26,30),(0,14,belt-88,105*s,67*s),
            (0,15,belt-43,150*s,95*s),(0,18,belt+6,161*s,102*s),
            (0,11,belt+49,149*s,93*s),(0,8,belt+119,131*s,85*s),
            (0,11,belt+181,137*s,93*s),(0,14,bust-107,166*s,102*s),
            (0,11,bust-48,178*s,108*s),(0,5,bust+7,181*s,110*s),
            (0,7,sh-27,174*s,96*s),(0,12,sh+16,147*s,74*s),
            (0,11,jaw-8,82*s,65*s),(0,6,jaw+22,58*s,61*s),
            (0,-3,jaw+64,53*s,58*s),(0,-5,jaw+76,41*s,47*s)],30.,2.15)
        # Neck, shoulder yoke, upper chest and scapular pads. A clean slope
        # underneath each armhole makes C-shape tension folds possible.
        shoulder = j['shoulder_L']
        self.form([(8,11,jaw-23,60*s,55*s),(55,16,sh+5,64*s,64*s),
            (122,15,sh-4,56*s,68*s),(177,15,sh-13,55*s,64*s),
            (*shoulder,36*s,55*s),(*(shoulder+[26,1,-6]),15,26)],24.,side=(0.,0.,1.))
        self.muscle((83*s,-67*s,bust-7),(85*s,43*s,63*s),19.)
        self.muscle((108*s,86*s,bust-20),(64*s,34*s,88*s),24.,(-.24,0.,1.))
        self.muscle((68*s,69*s,belt-29),(77*s,58*s,75*s),32.)
        # Non-rendering neutral head block. The chin ends just above the collar.
        cap = min(j['hood_apex'][2]-20., eye+108.)
        H = cap-eye
        self.form([(0,-57,eye-113,20,27),(0,-35,eye-96,42,55),
            (0,-21,eye-81,58,72),(0,-15,eye-53,68,80),
            (0,-4,eye-15,74,92),(0,1,eye+5,76,96),(0,7,eye+H*.47,77,93),
            (0,11,eye+H*.72,70,83),(0,13,eye+H*.93,45,57),
            (0,14,cap,17,21)],15.,2.14)
        self.muscle((0,-91,eye-21),(16,19,32),10.,(0.,.26,1.))
        self.muscle((73,3,eye-21),(9,17,27),9.)
        self.arms(s)
        self.legs(s)
        # A half-voxel smoothing pass removes micro ridges between the pads.
        self.sdf = gaussian_filter(self.sdf,.80,mode='nearest')
        return self

    def segment(self, start, end, samples, k, scale=1., exponent=2.):
        p = self.j[start+'_L']
        d = self.j[end+'_L']-p
        self.form([(*(p+t*d+np.array((dx,dy,0.))),r*scale,h*scale)
            for t,dx,dy,r,h in samples],k,exponent)

    def arms(self, s):
        self.segment('shoulder','elbow',[
            (-.13,-2,0,22,29),(-.07,0,0,45,48),(.055,-3,0,63,67),
            (.21,1,0,66,67),(.34,0,2,57,62),(.53,-1,-1,50,59),
            (.73,-3,-1,43,51),(.88,-2,3,34,41),(1.,0,4,36,39),
            (1.055,-1,5,21,24),(1.095,-2,4,10,14)],24.,s)
        self.segment('elbow','wrist',[
            (-.09,0,0,20,19),(.03,0,2,37,42),(.18,0,-2,44,52),
            (.3,-1,-3,42,53),(.47,0,-3,37,42),(.73,0,-1,27,34),
            (.94,1,2,23,30),(1.05,2,0,24,28)],14.,s)
        # A thumb and a single mitten are sufficient outside of the sleeve.
        self.segment('wrist','hand_tip',[
            (-.025,0,1,17,22),(.2,0,0,22,36),(.44,0,1,23,42),
            (.57,-1,1,20,40),(.76,-6,3,15,36),(.91,-11,0,11,24),
            (.98,-13,-4,5,9)],9.,min(s,1.04),2.22)
        p = self.j['wrist_L']
        self.muscle(p+(9,-40,-49),(15*s,18*s,40),12.,(-.14,-.38,-1.))

    def legs(self,s):
        self.segment('hip','knee',[
            (-.1,-28,3,46,54),(.0,-28,6,74,87),(.17,-21,5,87,99),
            (.31,-12,-1,83,98),(.47,-6,-2,77,91),(.61,-3,1,68,78),
            (.77,0,2,55,66),(.87,-2,0,48,54),(.98,0,0,43,48),
            (1.055,0,0,31,34),(1.08,0,2,15,26)],23.,s)
        k = self.j['knee_L']
        self.muscle(k+(0,-32*s,4),(27*s,19*s,34),12.)
        self.segment('knee','ankle',[
            (-.05,0,0,27,33),(.04,1,3,40,44),(.16,1,6,41,48),
            (.31,-1,12,46,54),(.42,-3,14,44,50),(.62,-3,12,33,38),
            (.81,0,10,25,30),(.96,0,3,23,29),(1.04,1,0,27,33),
            (1.135,1,2,20,25)],14.,s)
        heel, toe, ankle = [self.j[n+'_L'] for n in ('heel','toe','ankle')]
        dy = toe[1]-heel[1]+35
        self.form([(heel[0]+u*(toe[0]-heel[0]),heel[1]-22+u*dy,z,r,h)
            for u,z,r,h in [(0,44,16,22),(.1,50,30,40),(.22,52,35,44),(.34,57,38,47),
            (.47,49,41,38),(.64,41,47,32),(.74,37,49,28),(.86,31,44,23),
            (.96,28,30,18),(1,29,14,12)]],18.,2.36)

    def triangulate(self, target=14400):
        field = np.concatenate((self.sdf[:0:-1],self.sdf),axis=0)
        origin = self.origin.copy()
        origin[0] = -(len(self.sdf)-1)*self.step
        verts, faces, _, _ = marching_cubes(field,level=0.,spacing=(self.step,)*3,allow_degenerate=False)
        verts += origin
        verts,faces = simplify(verts,faces,target_count=target,agg=5.)
        m = trimesh.Trimesh(verts,faces,process=False)
        if m.volume < 0: m.invert()
        assert m.is_volume and m.is_watertight and m.euler_number==2, (m,self.hero,m.euler_number)
        # Fairing without volume shrink keeps the Sew solver free from jitter.
        trimesh.smoothing.filter_taubin(m,lamb=.45,nu=.47,iterations=6)
        assert np.min(m.area_faces)>1.e-5
        return (m.vertices/1000).astype('f'), m.faces.astype('i'), float(m.volume*1.e-6)

    def distance(self, points):
        q = np.abs(points[...,0])
        xyz = np.stack((q,points[...,1],points[...,2]),axis=-1)
        return map_coordinates(self.sdf,((xyz-self.origin)/self.step).T,order=1,mode='nearest')


def mannequin(hero):
    src = json.loads((ROOT/'art'/'specs'/(FILES[hero]+'.3d_spec.json')).read_text(encoding='utf-8-sig'))
    j = {k:np.asarray(p)*1000 for k,p in src['skeleton_joints_m'].items()}
    assert len(j)==29
    form = DressForm(hero,j).assemble()
    v,f,volume = form.triangulate()
    # Compensate for minor intersections at the fully fitted shoulder and
    # waist before the simulation starts. Never reshape the manual reference.
    patterns = np.load(WORK/(hero+'-patrons.npz'))
    data = dict(vertices=v,faces=f,signature=patterns['signature'],
        hash=hashlib.sha256(v.tobytes()+f.tobytes()).hexdigest(),litres=round(volume,2))
    hits = count = 0
    for i,rec in enumerate(json.loads(str(patterns['pieces']))):
        p = patterns['p'+str(i)].reshape(-1,3)[:,[0,2,1]]*[1000,-1000,1000]
        dist = form.distance(p)
        hits+=int((dist<0.).sum())
        count+=len(p)
        grad = np.column_stack([form.distance(p+t)-form.distance(p-t) for t in np.eye(3)*3.])
        grad /= np.maximum(1.e-6,np.linalg.norm(grad,axis=1,keepdims=True))
        adjust = grad * np.clip(8.-dist,0.,24.)[:,None]
        data['ease'+str(i)] = (adjust*.001).astype('f')
    print(f'{hero} • {len(v)} sommets, {len(f)} faces, volume {volume:.1f} l, {hits}/{count} points du patron à écarter',flush=True)
    np.savez_compressed(WORK/(hero+'-mannequin.npz'),**data)


if __name__ == '__main__':
    for name in (sys.argv[1:] or FILES): mannequin(name)
