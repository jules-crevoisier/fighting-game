# betes.py dossier : profils noirs des têtes, face à droite, crâne et mâchoire séparés (SVG + repères JSON)
import sys,json,os,numpy as np,cv2
out=sys.argv[1]; os.makedirs(out,exist_ok=True); rng=np.random.default_rng(11)
def courbe(p,n=10):   # Catmull-Rom ; un point à 3 valeurs est un angle vif
    p=[np.array(q[:2],float) for q in p] if 0 else p; P=[np.array(q[:2],float) for q in p]; vif=[len(q)>2 for q in p]; o=[]
    for i in range(len(P)-1):
        b,c=P[i],P[i+1]; a=P[i-1] if i and not vif[i] else b-(c-b)*.3; d=P[i+2] if i+2<len(P) and not vif[i+1] else c+(c-b)*.3
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def dents(a,b,defs,sens):   # le long de a->b ; defs = (position, largeur, hauteur, penche)
    a,b=np.array(a,float),np.array(b,float); u=(b-a); L=np.linalg.norm(u); u/=L; v=np.array([-u[1],u[0]])*sens; P=[tuple(a)]
    if u[0]<0: v=-v
    for s,l,h,pe in sorted(defs): 
        q=a+u*s*L; tip=q+v*h+np.array([pe,0]); m1=q-u*l/2; m2=q+u*l/2; P+=[m1,(m1+tip)/2+v*0+(tip-m1)@u*u*-.10,tip,(m2+tip)/2-(m2-tip)@u*u*.18,m2]
    return [np.array(p,float) for p in P]+[b]
def bete(nom,haut_dos,haut_dents,haut_fin,bas_dents,bas_fin,rep,oeil):
    H=np.r_[courbe(haut_dos),np.array(haut_dents),courbe(haut_fin)]; B=np.r_[np.array(bas_dents),courbe(bas_fin)]
    d=lambda P:'M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in P)+' Z'
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800"><g id="bas"><path d="{d(B)}"/></g><g id="haut"><path d="{d(H)}"/></g><g id="oeil" fill="{rep["couleur"]}"><path d="{d(oeil)}"/></g><g id="reperes" fill="none">'+''.join(f'<circle id="{k}" cx="{v[0]}" cy="{v[1]}" r="3"/>' for k,v in rep.items() if k!='couleur')+'</g></svg>'
    open(f'{out}/{nom}.svg','w').write(svg); json.dump(dict(cadre=[1000,800],reperes=rep,haut=H.round(1).tolist(),bas=B.round(1).tolist(),oeil=np.array(oeil).round(1).tolist()),open(f'{out}/{nom}.json','w'))
    ims=[]
    for ang in (0,16,34):
        im=np.full((800,1000,3),(150,195,215),np.uint8); h=np.array(rep['charniere']); t=np.radians(ang); R=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]]); t2=-t*.35; R2=np.array([[np.cos(t2),-np.sin(t2)],[np.sin(t2),np.cos(t2)]])
        f=lambda P,R:[np.round(((np.array(P)-h)@R.T+h)*16).astype(np.int32)]
        cv2.fillPoly(im,f(B,R),(12,10,8),cv2.LINE_AA,4); cv2.fillPoly(im,f(H,R2),(12,10,8),cv2.LINE_AA,4); c=tuple(int(rep['couleur'][i:i+2],16) for i in(5,3,1)); cv2.fillPoly(im,f(oeil,R2),c,cv2.LINE_AA,4); ims.append(im)
    return np.hstack(ims)
fuse=lambda x,y,l,h,a:[(x+np.cos(a)*u*l-np.sin(a)*v*h,y+np.sin(a)*u*l+np.cos(a)*v*h) for u,v in((-1,.1),(-.5,-.8),(.2,-1),(1,-.1),(.4,.7),(-.4,.8))]
um=[(s,l,h,p) for s,l,h,p in((.10,20,34,-16),(.17,16,22,-8),(.25,24,50,-18),(.33,16,26,-10),(.40,20,40,-14),(.48,26,64,-22),(.56,16,28,-8),(.63,22,48,-16),(.71,18,34,-12),(.78,28,84,-26),(.86,20,46,-14),(.93,24,66,-20))]
lm=[(s,l,h,p) for s,l,h,p in((.14,18,26,-12),(.22,22,40,-16),(.31,16,24,-8),(.39,24,52,-18),(.47,16,28,-10),(.55,20,40,-14),(.64,26,62,-20),(.72,16,30,-8),(.80,22,48,-14),(.90,30,88,-22))]
m=bete('murene',[(10,250,1),(60,205),(110,232),(150,168),(215,150),(300,150),(352,170),(398,158),(440,182),(520,232),(620,262),(720,270),(772,262),(796,226),(818,232),(822,274),(872,300),(894,336),(880,366,1)],
 [np.array((872,372))]+dents((872,372),(292,440),[(1-s,l,h,p) for s,l,h,p in um],1),[(292,440,1),(240,500),(150,560),(60,590),(10,600,1)],
 dents((300,452),(842,398),lm,-1),[(842,398,1),(872,372),(888,380),(880,420),(820,452),(740,468),(640,498),(540,520),(450,560),(380,548),(300,600),(200,640),(60,660),(10,650,1),(10,560,1),(150,500),(300,452,1)],
 dict(charniere=[292,442],oeil=[392,226],bout_haut=[886,350],bout_bas=[880,392],couleur='#2FD9A8'),fuse(398,226,40,17,.20))
ud=[(.10,30,96,-6),(.24,20,40,-4),(.36,24,48,-6),(.48,24,40,-6),(.60,26,46,-6)]; ld=[(.93,34,104,4),(.78,20,36,2),(.66,24,42,0),(.54,24,38,0)]
d=bete('dogue',[(10,330,1),(40,262),(74,284),(104,226),(140,240),(172,190),(206,186,1),(196,110),(222,28,1),(276,92),(312,166,1),(352,146),(430,152),(498,178),(532,226),(552,262),(620,256),(690,246),(742,226),(790,236),(812,276),(800,316),(784,336),(800,376),(796,410,1)],
 dents((796,410),(560,446),ud,1),[(560,446,1),(548,500),(500,528),(446,500),(400,470),(330,450,1),(280,540),(180,600),(60,630),(10,640,1)],
 dents((340,462),(752,440),ld,-1),[(752,440,1),(796,438),(818,470),(806,530),(760,566),(690,574),(610,590),(540,640),(500,716),(462,650),(400,650),(350,742),(300,680),(180,720),(60,712),(10,720,1),(10,600,1),(200,540),(340,462,1)],
 dict(charniere=[336,456],oeil=[486,250],bout_haut=[798,404],bout_bas=[800,452],couleur='#FFC043'),fuse(486,250,36,15,.28))
cv2.imwrite('/tmp/be.png',np.vstack([m,d])); cv2.imwrite(f'{out}/planche.jpg',np.vstack([m,d]))
