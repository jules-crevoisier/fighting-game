"""Formes secondaires en pose. Dépliage des phalanges vers un poing
et groupes de déformation du tissu pour le solveur de jeu.
"""
from loom import *
def rotate(u,v):
    # Shortest swing, applied ring by ring so the finger sections keep their volume.
    w=np.cross(u,v)
    x,y,z=w
    K=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    return np.eye(3)+K+K@K/max(1e-8,1+np.dot(u,v))
def grip(v,origin,side,index,id):
    if len(v)==286:
        from dexterity import grip as clenched
        return clenched(v,origin,side,index,id)
    segments=9
    p=v[:,:3].reshape(-1,segments,3)
    n=v[:,3:6].reshape(-1,segments,3)
    m=p[:,:-1].mean(1)
    # Index nearest the thumb. Opposing pad of the thumb wraps the other digits.
    s=side
    length={'kiba':.96,'smog':.97,'echo':1.04,'oni':1.33}[id]
    if index==0:
        controls=[[0,-21,23],[-.008,-34,39],[-14,-43,46],[-32,-56,42],[-48,-68,27],[-52,-73,10]]
    else:
        z=(index-2.5)*20.5
        arch=4.5*(index in (1,4))
        controls=[[5+z*.37,-49,z],[19+z*.16,-66,z],[22+z*.079,-84+arch,z],[13+z*.055,-95+arch,z],[-10+z*.036,-96+arch,z*.988],[-28,-92+arch,z*.971],[-35,-76+arch,z*.942],[-33,-60+arch,z*.913],[-22,-51+arch,z*.889]]
    controls=np.array(controls)*[s,1,1]*.001*length+origin
    controls[0]=m[0]
    t=np.concatenate(([0.],np.cumsum(np.linalg.norm(np.diff(controls,axis=0),axis=1))))
    k=np.linspace(0,1,len(p))
    curve=CubicSpline(t/t[-1],controls,bc_type='natural')
    centers=curve(k)
    axes=unit(curve(k,1));raw=unit(np.gradient(m,axis=0))
    dst=[]
    for j in range(len(p)):
        R=rotate(raw[j],axes[j])
        pts=centers[j]+(p[j]-m[j])@R.T*(1+.075*sin(k[j]*pi))
        nrm=n[j]@R.T
        dst.append(np.column_stack([pts-p[j],nrm]))
    return np.vstack(dst)
def half_flex(v,target,count):
    # Transporter les anneaux sur une trajectoire dont le pas est la
    # moyenne des deux longueurs. Plier les doigts par interpolation
    # cartésienne seule écourterait les deux dernières phalanges.
    a=v[:,:3].reshape(-1,count,3)
    b=a+target[:,:3].reshape(a.shape)
    ac=a[:,:-1].mean(axis=1)
    bc=b[:,:-1].mean(axis=1)
    da=np.diff(ac,axis=0);db=np.diff(bc,axis=0)
    step=unit(unit(da)+unit(db))*.5*(np.linalg.norm(da,axis=1)+np.linalg.norm(db,axis=1))[:,None]
    spine=(ac[0]+bc[0])*.5+np.vstack((np.zeros((1,3)),step.cumsum(0)))
    ta=unit(np.gradient(ac,axis=0));tb=unit(np.gradient(bc,axis=0));tm=unit(np.gradient(spine,axis=0))
    point=np.empty_like(a)
    for k in range(len(a)):
        ring_a=(a[k]-ac[k])@rotate(ta[k],tm[k]).T
        ring_b=(b[k]-bc[k])@rotate(tb[k],tm[k]).T
        point[k]=spine[k]+.5*(ring_a+ring_b)
    return (point-.5*(a+b)).reshape((-1,3))
def extra(id,v,groups,anchor):
    # Unused packets compress to a few bytes. The base mesh and Blender re-export stay compatible.
    out=np.zeros((len(v),7),'i1')
    soft=[]
    for name,i,n,_ in groups:
        a=v[i:i+n]
        b=int(a[0,8]);q=out[i:i+n]
        item=name.replace('Passepoil • ','')
        if item.startswith('Doigt ') or item=='Pouce':
            index=0 if item=='Pouce' else int(item[-1])
            target=grip(a,anchor[b],-1 if b==5 else 1,index,id)
            q[:,:3]=np.clip(np.round(target[:,:3]*800),-127,127).astype('i1')
            q[:,3:6]=np.round(target[:,3:]*127).astype('i1')
            q[:,6]=1
            legacy=len(a)!=286
            arc=half_flex(a,target,9 if legacy else 13)
            if index==0 and not legacy:
                # Déployer d'abord le pouce pour qu'il se pose sur les autres
                # doigts au dernier tiers de la course, jamais entre eux.
                travel=smooth((np.repeat(np.linspace(0,1,len(a)//13),13)-.073)/.761)
                scale=np.array([1.54,1.209,1.364]) if id=='oni' else 1.
                arc+=travel[:,None]*scale*np.array([.0185 if b==5 else -.0185,.009,.005])
            soft.append(arc)
        elif item=='Pagne' and id=='oni':
            q[:,6]=7
        elif id=='kiba' and (item=='Pan de lin' or item.startswith('Plastron •')):
            q[:,6]=8
        elif id=='echo' and item.startswith(('Pochette','Sangle • ceinture')):
            q[:,6]=9 if np.mean(a[:,1])>.94 else 10
        elif id=='kiba' and (item in ('Tablier • dos','Pan de lin • dos') or item.startswith('Dossière •')):
            q[:,6]=11
        elif id=='echo' and item=='Dragonne' and a[:,0].min()<0.<a[:,0].max():
            # La grande anse relie les jambes. La petite dragonne latérale
            # garde le mouvement libre d'un ruban. Un anneau de six côtés
            # possède un septième sommet dupliqué sur la couture UV.
            anneaux=a[:,:3].reshape(-1,7,3)
            assert np.max(np.abs(anneaux[:,0]-anneaux[:,-1]))<1e-6
            centres=anneaux[:,:6].mean(1)
            pas=np.linalg.norm(np.diff(centres,axis=0),axis=1)
            assert np.all(pas>0.) and abs(pas.sum()-.82006)<.0001
            # Les trois octets de normale du poing sont libres ici.
            # Deux pour la longueur d'arc et un pour l'angle de section.
            s=(np.r_[0.,pas.cumsum()]*(2./pas.sum())-1.)*127
            q[:,3]=np.repeat(np.rint(s),7)
            q[:,4]=np.repeat(np.rint((s-np.rint(s))*127),7)
            q[:,5]=np.tile((0,1,2,3,-2,-1,0),len(anneaux))
            q[:,6]=12
        elif item.startswith(('Imperméable','Double patte','Rabat')):
            q[:,6]=2
        elif item.startswith(('Doublure • poncho','Sous-veste','Jupe •')):
            q[:,6]=3
        elif item.startswith(('Ruban','Dragonne','Boucle de serrage','Cordon • ourlet')):
            q[:,6]=4
        elif item in ('Flex • retour','Languette','Cordon','Lacet','Lanière'):
            q[:,6]=5
        elif item.startswith('Pochette') and id=='smog' and np.mean(a[:,1])<.882 and np.mean(a[:,2])>0:
            q[:,6]=6
    arc=np.vstack(soft)
    assert np.isfinite(arc).all() and len(arc)==np.count_nonzero(out[:,6]==1)
    mid=np.clip(np.round(arc*2500),-127,127).astype('i1')
    (OUT/(id+'.fold')).write_bytes(gzip.compress(mid.tobytes(),compresslevel=8,mtime=0))
    (OUT/(id+'.form')).write_bytes(gzip.compress(out.tobytes(),compresslevel=8,mtime=0))
if __name__=='__main__':
    for id in (sys.argv[1:] or ['kiba','smog','echo','oni']):
        d=json.loads((CACHE/(id+'.json')).read_text(encoding='utf-8'))
        extra(id,np.load(CACHE/(id+'.npz'))['v'],d['groups'],np.array(d['bind']))
