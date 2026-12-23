import numpy as np,os,json,glob
import os; R=os.environ.get('ICT_FACEKIT','/tmp/ICT-FaceKit')+'/FaceXModel/'
def v(f): return np.array([[float(x) for x in l.split()[1:4]] for l in open(f) if l.startswith('v ')])
F=[];UVI=[];VT=[];MAT=[];m=''
for l in open(R+'generic_neutral_mesh.obj'):
    if l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('usemtl'): m=l.split()[1]
    elif l.startswith('f '):
        p=[x.split('/') for x in l.split()[1:]]; F.append(([int(x[0])-1 for x in p]+[-1])[:4]); UVI.append(([int(x[1])-1 for x in p]+[-1])[:4]); MAT.append(m)
V=v(R+'generic_neutral_mesh.obj'); conv=lambda a:np.c_[a[:,0],-a[:,2],a[:,1]]
d={'V':conv(V),'F':np.array(F),'UVI':np.array(UVI),'VT':np.array(VT),'MAT':np.array(MAT)}
for n in json.load(open(R+'vertex_indices.json'))['expressions']+['PupilDilate_L','PupilDilate_R']: d['E_'+n]=conv(v(R+n+'.obj')-V).astype(np.float32)
I=np.stack([conv(v(R+f'identity{i:03d}.obj')-V) for i in range(100)]).astype(np.float32); d['I']=I
np.savez('/tmp/w/ict.npz',**d); print({k:x.shape for k,x in d.items() if k[0]!='E'},d['V'].min(0),d['V'].max(0),set(MAT))
f=np.array(F)[:11144]; np.savez('/tmp/w/ict_tete.npz',V=d['V'],F=f)
