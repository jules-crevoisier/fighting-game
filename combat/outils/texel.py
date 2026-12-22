# position de chaque texel de la tete -> vue de face a l'echelle ; garde (texel->xyz)
import json,struct,numpy as np
from PIL import Image
d=open('travail/bag.glb','rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);B=d[28+n:]
def A(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
  return np.frombuffer(B,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
p=j['meshes'][0]['primitives'][0];V=A(p['attributes']['POSITION']).astype(float);N=A(p['attributes']['NORMAL']).astype(float);U=A(p['attributes']['TEXCOORD_0']).astype(float);F=A(p['indices']).reshape(-1,3).astype(int)
R=4096;c=V[F].mean(1);nz=N[F].mean(1)[:,2]
S=F[(c[:,1]>1.50)&(c[:,2]>0)&(abs(c[:,0])<.09)&(nz>.15)];print(len(S))
Y,X,P=[],[],[]
for f in S:
  uv=U[f]*R-.5;lo=np.floor(uv.min(0)-1.5).astype(int);hi=np.ceil(uv.max(0)+1.5).astype(int);gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));q=np.column_stack([gx.ravel(),gy.ravel()])
  M=np.array([uv[1]-uv[0],uv[2]-uv[0]]).T
  if abs(np.linalg.det(M))<1e-6:continue
  b=np.linalg.solve(M,(q-uv[0]).T).T;l=np.column_stack([1-b.sum(1),b]);e=1.5/np.sqrt(abs(np.linalg.det(M)));k=(l>-e).all(1)
  Y.append(q[k,1]);X.append(q[k,0]);P.append(l[k]@V[f])
Y=np.clip(np.concatenate(Y),0,R-1);X=np.clip(np.concatenate(X),0,R-1);P=np.vstack(P);np.savez('travail/texel.npz',Y=Y,X=X,P=P);print(len(Y),'texels',P.min(0),P.max(0))
T=np.asarray(Image.open('travail/bag-couleur.png').convert('RGB'));ppm=10000
o=np.argsort(P[:,2]);px=((P[o,0]+.075)*ppm/1).astype(int);py=((1.66-P[o,1])*ppm).astype(int);k=(px>=1)&(px<1499)&(py>=1)&(py<1499);im=np.zeros((1500,1500,3),np.uint8)
for a in(-1,0,1):
  for b in(-1,0,1):im[py[k]+a,px[k]+b]=T[Y[o][k],X[o][k]]
im[py[k],px[k]]=T[Y[o][k],X[o][k]];Image.fromarray(im).save('travail/facexy.png')
