# torsades courtes de Bastien, posées sur le dessus du crâne enroulé -> torsades.npz (repère de la tête)
import sys,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
e=np.load('enr_th1r.npz'); V=e['V']; N=VI.normales(V); k=e['k']; R=e['R']; V0=VI.V0; rng=np.random.default_rng(5)
idx=np.where((np.arange(len(V))<11248)&(V0[:,2]>7.6-.0*V0[:,1])&(np.abs(V0[:,0])<5.6))[0]
idx=idx[(V0[idx,1]<6.8)&(V0[idx,2]>7.9+np.maximum(V0[idx,1]-4,0)*-.15)]
from scipy.spatial import cKDTree
sel=[]; tr=cKDTree(V0[idx][:,:2])      # rangées régulières en quinconce, tirées droit
pas=1.18
for r,y in enumerate(np.arange(-9.5,7,pas*.9)):
    for x in np.arange(-6,6.1,pas)+(pas/2 if r%2 else 0):
        d,i=tr.query([x,y]); 
        if d<.40 and idx[i] not in sel: sel.append(idx[i])
P=[];F=[];T=[];n0=0; m=6; ns=8
for i in sel:
    p=V[i]; n=N[i]; L=rng.uniform(2.3,3.1)*k*(1.15 if V0[i,1]<-3 else 1); r0=rng.uniform(.46,.53)*k; tip=np.array([.10*V0[i,0]+.12*rng.normal(),-.55-.05*V0[i,1]+.12*rng.normal(),-.45])
    d=n.copy(); c=p-n*.35*k; ph=rng.uniform(0,6.28); C=[]; Ds=[]
    for s in range(ns+1): C.append(c.copy()); Ds.append(d.copy()); d=d+tip*.095*(1+s/ns); d/=np.linalg.norm(d); c=c+d*L/ns
    a=np.cross(Ds[0],[0,0,1.]) if abs(Ds[0][2])<.9 else np.cross(Ds[0],[1.,0,0]); a/=np.linalg.norm(a)
    for s in range(ns+1):
        t=s/ns; d=Ds[s]; a=a-(a@d)*d; a/=np.linalg.norm(a); b=np.cross(d,a); r=r0*(1.05-.18*t-.62*max(0,(t-.45)/.55)**1.7)
        for j in range(m):
            th=2*np.pi*j/m; q=1+.36*np.cos(2*(th-ph-t*8.5)); P.append(C[s]+(a*np.cos(th)+b*np.sin(th))*r*q); T.append(t)
    for s in range(ns):
        for j in range(m): A=n0+s*m+j; B=n0+s*m+(j+1)%m; F+=[[A,B,B+m],[A,B+m,A+m]]
    P.append(C[-1]); T.append(1); F+=[[n0+ns*m+j,n0+ns*m+(j+1)%m,n0+(ns+1)*m] for j in range(m)]; n0+=(ns+1)*m+1
np.savez('torsades.npz',V=np.array(P),F=np.array(F),T=np.array(T)); print(len(sel),'torsades',len(F),'triangles')
