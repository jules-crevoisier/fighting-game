"""FANGSHIFT • contrôles de la couture au coude sur le modèle livré.

    python tools/sleeve-review.py [--essai] [--gpu] [--full]
    --gpu utilise la capture de tools/skin-review.mjs avec les poses TARGETS.
    --full vérifie tous les clips exportés et mesure aussi le galon au repos.

Le repère des poses vaut 1,335 unité de scène par mètre. Les écarts signalés
ici sont en millimètres du mannequin, calculés après compression.
"""
import json,gzip,struct,sys,os
from pathlib import Path
import numpy as np
import igl
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'art/atelier'))
if '--essai' in sys.argv:os.environ['FANGSHIFT_TRIAL']='1'
import sleeve as s
TARGETS='idle-0,guard-0,skill-18,hook-6,super-21,airPunch-9'.split(',')

def extract(id,data):
    block=gzip.decompress((s.BASE/'assets'/(id+'.sleeve')).read_bytes())
    version,crc,w,n,step,limit=struct.unpack_from('<4I2f',block)
    assert version==1 and crc==data[3]
    ids=np.frombuffer(block,'<u2',w,24)
    assert np.all(np.diff(ids.astype('i4'))>0)
    y=(np.frombuffer(block,'u1',offset=24+w*2).reshape((2,n,w,3)).astype('d')-128)
    y[0]*=step
    y[1]/=56
    return (ids,y,limit)

def skin(id):
    v,p,b,c=data=s.read(id)
    ids,table,limit=extract(id,data)
    result={'arms':[]}
    poses=json.loads((s.SRC/(id+'.poses.json')).read_text(encoding='utf-8'))['clips']
    allposes={f"{clip['key']}-{k}":np.array(frame['bones']).reshape(15,4,4).transpose(0,2,1) for clip in poses for k,frame in enumerate(clip['frames'])}
    frames=allposes if '--full' in sys.argv else {k:allposes[k] for k in TARGETS}
    captured={}
    if '--gpu' in sys.argv:
        for name in TARGETS:
            path=s.BASE/'output/qa'/(id+'-'+name+'.bin')
            captured[name]=np.fromfile(path,dtype='<f4').reshape((len(v),6))
    result['frames']=len(frames)
    for side in (-1,1):
        m=s.Sleeve(id,data,side)
        i=m.bone
        patch_id=np.arange(m.start,m.start+(m.cols+1)*m.rows).reshape((m.rows,-1))
        extra,T,W=s.sewing(m,data)
        p0=patch_id[:,:-1].ravel()
        chosen=np.concatenate([p0,extra])
        count=len(p0)
        nom=np.full(len(v),-1,dtype='i4')
        nom[ids]=np.arange(len(ids))
        k=nom[chosen]
        assert np.all(v[chosen,8]==i)
        active=np.flatnonzero(k>=0)
        def lookup(angle):
            q=min(angle/limit,1.)*(table.shape[1]-1)
            lower=min(int(q),table.shape[1]-2)
            weight=q-lower
            return table[:,lower,k[active]]*(1.-weight)+table[:,lower+1,k[active]]*weight
        quality=[]
        for deg in np.arange(0.,148.01,2.):
            delta=lookup(np.deg2rad(deg))[0]@m.upper
            d=np.zeros((len(chosen),3))
            d[active]=delta
            linear=m.linear(deg)
            after=linear+d[:count]
            quality.append([deg,*m.score(linear,deg),*m.score(after,deg)])
        quality=np.asarray(quality)
        v0=v[chosen]
        pos=(v0[:,:3]*9500).round()/9.5
        norm=(v0[:,3:6]*127.).round()/127.
        ma=v0[:,8].astype(int)
        mb=v0[:,9].astype(int)
        w=v0[:,10].round()[:,None]/255.
        per=[]
        checks=[]
        for name,j in frames.items():
            axes=j[:,:3,:3]
            translation=j[:,:3,3]*1000./s.S
            v1=axes[i]@(b[i+1]-b[i])
            v2=axes[i+1]@(b[i+2]-b[i+1])
            angle=np.arccos(np.clip(s.unit(v1)@s.unit(v2),-1.,1.))
            def project(arm):
                return np.einsum('ijk,ik->ij',axes[arm],pos)+translation[arm]
            delta,normal=lookup(angle)@axes[i].T
            cloth=(1.-w)*project(ma)+w*project(mb)
            cloth[active]+=delta
            edge=cloth[:count][T]
            anchor=np.einsum('ijk,ij->ik',edge,W)
            gap=s.length(anchor-cloth[count:])
            per.append([np.rad2deg(angle),gap.max(),np.mean(gap),np.percentile(gap,99),np.max(gap[(T//m.cols).mean(1)>11])])
            if name in captured:
                raw=captured[name][chosen]
                normal0=np.einsum('ijk,ik->ij',axes[ma],norm)*(1.-w)+np.einsum('ijk,ik->ij',axes[mb],norm)*w
                normal0[active]+=normal
                offset=s.length(cloth+raw[:,:3]*(1000./s.S))
                err=np.rad2deg(np.arccos(np.clip(np.einsum('ij,ij->i',s.unit(normal0),s.unit(raw[:,3:].astype('d'))),-1.,1.)))
                checks.append([offset.max(),err.max(),np.sqrt(np.mean(err**2))])
        per=np.array(per)
        worst=list(frames)[np.argmax(per[:,1])]
        g=np.max(checks,0) if checks else None
        print(id,side,len(frames),'poses • flexion maximale %.1f° • couture max %.2f mm (%s), p99 %.2f mm, hors épaule %.2f mm'%(
              np.max(per[:,0]),np.max(per[:,1]),worst,per[:,3].max(),per[:,4].max()))
        for deg in [90,120,140,148]:
            row=quality[quality[:,0]==deg][0]
            print('  %3d° • rayon p05 %4.1f → %4.1f mm • bord étiré > 55 %%  %4.1f → %4.1f %%'%(deg,row[2],row[7],row[4],row[9]))
        if checks:print('  GPU • écart max %.3f mm, normale %.3f°, RMS %.3f°'%tuple(g))
        result['arms'].append(dict(side=side,angles=quality.round(5).tolist(),seams=per.round(5).tolist(),gpu=g.tolist() if checks else None))
    s.OUT.mkdir(parents=True,exist_ok=True)
    (s.OUT/(id+'-test.json')).write_text(json.dumps(result),encoding='utf-8')
    return result

if __name__=='__main__':
    out=[skin(id) for id in ['smog','echo']]
    for report in out:
        for part in report['arms']:
            assert np.max(np.array(part['seams'])[:,1])<7.,'Galon détaché du triangle porteur'
            assert np.max(np.array(part['angles'])[:61,6])<.75,'Coude écrasé'
            if part['gpu']:assert part['gpu'][0]<1.5,'Écart entre le jeu et le patron'
