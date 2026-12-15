"""FANGSHIFT • surface de correction basse dimension des manteaux.

Le solveur de crease.py contraint les distances sur le patron posé. Ici on
remonte ses corrections vers le bassin, puis on apprend une base en commun
pour le tissu, les points de couture, le passepoil et les pièces montées.
Aucun numéro de mouvement ou de frame n'est nécessaire dans le moteur.
"""
from crease import Item,Sheet,CACHE,HOME,ease
import numpy as np
from scipy import sparse
from scipy.sparse.linalg import splu
from scipy.spatial.distance import cdist
from scipy.linalg import solve,eigh
import argparse,sys,gzip,zlib,struct
from pathlib import Path
PI=np.pi
W=48
H=0
POINTS=W*H
SLOTS=24
K=104
PACK=0.00146
BAND=5.5
MIN=.04
SLOPE=1.0

def local_pose(j):
    u=j[:,[7,13,8,14]]-j[:,[6,12,7,13]]
    u/=np.linalg.norm(u,axis=2,keepdims=True)
    u[:,2:]*=.52
    return u.reshape((len(u),12))

def geometry(m,stiff=.026):
    from surface_marks import Chart,nested,seam_prior
    global H, POINTS
    sheets=[Sheet(m,name) for name in m.tags]
    charts=[]
    H=0
    for a in sheets:
        a.ch=Chart(a,H,W)
        H=a.ch.end
        charts.append(a.ch)
    POINTS=W*H
    bary=[]
    parts=[]
    omega=[]
    prior=sparse.eye(POINTS)*.00024
    for a in sheets:
        data=np.load(CACHE/(m.id+'_'+a.name.split(' ')[0]+'.npz'))
        delta=data['delta']
        assert len(delta)==m.frames
        a.ch.height=H
        X=a.ch.grid()
        a.sample=X.astype(np.float32)
        prior+=a.ch.regular(stiff)+seam_prior(a)
        wt=np.ones(a.N)
        bary.append(X)
        parts.append(delta)
        omega.append(wt)
    if m.id=='smog':
        iv=next(i for i,s in enumerate(sheets) if s.split)
        inner=next(i for i,s in enumerate(sheets) if s.under and not s.split)
        parts[iv]=nested(m,sheets[iv],sheets[inner],parts[iv],parts[inner],np.arange(m.frames))
    mat=sparse.vstack(bary)
    at=mat.T@sparse.diags(np.concatenate(omega))
    fitted=splu((at@mat+prior).tocsc())
    q=np.concatenate(parts,axis=1)
    y=np.zeros((len(q),POINTS,3),np.float32)
    for i in range(0,len(q),16):
        batch=q[i:i+16]
        b=at@batch.transpose(1,0,2).reshape((mat.shape[0],-1))
        y[i:i+16]=fitted.solve(b).reshape(POINTS,-1,3).transpose(1,0,2)
    return sheets,y.reshape(len(q),-1)

def centres(x,n):
    used=[0]
    distance=np.full(len(x),1.e9)
    for i in range(n):
        d=np.sum((x-x[used[-1]])**2,axis=1)
        distance=np.minimum(distance,d)
        if i<n-1:used.append(np.argmax(distance))
    return np.array(used)

def kernels(x,c,band=None,minimum=MIN):
    G=np.exp(-(BAND if band is None else band)*cdist(x,c,'sqeuclidean'))
    return G/(minimum+np.sum(G,axis=1,keepdims=True))

def fit(x,y,train,n,k,ref):
    # Choix déterministe de poses éloignées. Les immobilités du menu ne
    # prennent ainsi jamais le pas sur les poses de transition plus rares.
    g=train[centres(x[train],min(len(train),k))]
    c=x[g]
    g2=train[centres(x[train],min(len(train),k*3))]
    sample=y[g2].astype(np.float64)
    vals,Q=eigh(sample@sample.T,subset_by_index=(len(sample)-n,len(sample)-1))
    comp=(Q[:,::-1].T@sample)/np.sqrt(vals[::-1])[:,None]
    # Les coefficients signés sont stockés sur un octet avec un facteur
    # propre à chaque mode. La hauteur du vertex n'entre jamais dans le rig.
    scale=np.max(np.abs(comp),axis=1)/127.
    quantized=np.rint(comp/scale[:,None]).clip(-127,127).astype(np.int8)
    comp=quantized*scale[:,None]
    a=kernels(x,c)
    K=a[train]
    latent=y[train]@comp.T
    # Repos exact et poids amortis à grande distance du nuage de poses.
    neutral=kernels(ref,c)
    gram=K.T@K+.00085*np.eye(len(c))+45.*neutral.T@neutral
    coeff=solve(gram,K.T@latent,assume_a='pos')*scale[None,:]
    # Contrainte d'égalité, pas une simple pondération. La planche du
    # patron doit conserver exactement les points du drapé Blender.
    line=solve(gram,neutral.T,assume_a='pos')
    coeff-=line@((neutral@coeff)/(neutral@line))
    delta=((a@coeff)@quantized).astype(np.float32)
    delta=np.clip(np.rint(delta/PACK),-127,127)*PACK
    return delta,c,coeff,quantized

def write(id,c,coeff,q,path,marks):
    mesh=(HOME/'assets'/(id+'.mesh')).read_bytes()
    sig=struct.unpack('<I',mesh[-8:-4])[0]
    head=struct.pack('<6I4f',1,sig,W,H,len(c),len(q),PACK,BAND,MIN,SLOPE)
    payload=head+c.astype('<f4').tobytes()+coeff.astype('<f4').tobytes()+q.tobytes()+marks.tobytes()
    data=gzip.compress(payload,compresslevel=9,mtime=0)
    path.mkdir(exist_ok=True,parents=True)
    (path/(id+'.drape')).write_bytes(data)
    print(id,'apprentissage',len(c),'centres',len(q),'modes',len(data),'octets')

def apply(mat,raw):
    out=[]
    for block in np.array_split(raw.reshape((len(raw),POINTS,3)),11):
        y=mat@block.transpose(1,0,2).reshape(POINTS,-1)
        out.append(y.reshape(mat.shape[0],-1,3).transpose(1,0,2))
    return np.concatenate(out,axis=0)

def run(m,sets,y,train,n,k,preview=False,details=False):
    x=local_pose(m.joints)
    rest=local_pose(m.orig[None])
    result,c,P,component=fit(x,y,train,n,k,rest)
    held=np.setdiff1d(np.arange(m.frames),train)
    delta=(result-y).reshape(m.frames,-1,3)
    print('rms sur le champ mm',round(float(np.sqrt(np.mean(delta**2))*1000),2),end=' ')
    if len(held):
        print('réserve',len(held),'poses',round(float(np.sqrt(np.mean(delta[held]**2))*1000),2))
    else:print()
    for a in sets:
        estimate=apply(a.sample,result)
        if details:
            p=a.posed+apply(a.sample,y)
            a.metrics(p,'filtre spatial')
            del p
        a.metrics(a.posed+estimate,'moteur')
    if preview:
        from surface_marks import atlas
        marks=atlas(m,[a.ch for a in sets],HOME)
        write(m.id,c,P,component,CACHE,marks)
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('id',choices=['smog','echo'])
    parser.add_argument('--all',action='store_true')
    parser.add_argument('--details',action='store_true')
    parser.add_argument('--modes',type=int)
    parser.add_argument('--centres',type=int)
    parser.add_argument('--smooth',type=float)
    args=parser.parse_args()
    # Les trois pans de Smog descendent sous le genou. Les changements
    # de contact au retour du pied demandent une base plus locale.
    if args.id=='smog':
        BAND,PACK,SLOTS,K=10.,.00165,42,168
    m=Item(args.id)
    smooth=.024 if args.id=='smog' else .026
    sets,y=geometry(m,smooth if args.smooth is None else args.smooth)
    train=np.arange(m.frames)
    if not args.all:train=train[train%4!=3]
    run(m,sets,y,train,args.modes or SLOTS,args.centres or K,args.all,args.details)
