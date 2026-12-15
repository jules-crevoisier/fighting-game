"""FANGSHIFT · Confection de la pointe de capuche et des deux signes 白狐.
Le fil est monté au-dessus du tissu simulé, indépendamment de la densité
de l'atlas. Les deux caractères sont dessinés en traits, en millimètres.
"""
from etch import *
from scipy.interpolate import LinearNDInterpolator

# (épaisseur, polyligne) dans le plan de lecture du temple.
GLYPHS=[
 (2.35,[(9.8,-1.),(7.,3.2)]),
 (2.15,[(3.,2.),(2.4,18.55)]),
 (2.25,[(2.15,2.88),(16.7,2.56)]),
 (2.26,[(16.12,1.9),(16.33,18.71)]),
 (1.89,[(2.53,9.3),(16.48,9.21)]),
 (2.23,[(1.94,17.42),(16.52,17.31)]),
 (1.8,[(5.93,21.2),(3.3,25.3),(-.2,28.42)]),
 (1.78,[(.57,22.26),(3.76,25.31),(5.16,30.04),(4.33,37.99),(3.56,39.73),(1.2,39.33)]),
 (1.92,[(-.33,34.41),(2.62,31.61),(4.6,28.52)]),
 (1.95,[(17.9,21.28),(13.99,22.56),(8.11,23.61)]),
 (1.82,[(8.17,23.18),(8.5,31.4),(7.7,36.73),(6.21,39.87)]),
 (1.82,[(11.36,23.45),(11.17,31.78),(10.16,38.39),(14.6,37.39)]),
 (1.76,[(13.74,34.62),(15.46,39.8)]),
 (1.94,[(14.3,23.27),(15.14,31.64),(16.6,36.28),(19.69,39.86)])
]

def crest(m,reverse=False):
    # Project only the vector embroidery onto the curved panel. Sampling a
    # regular 2D chart there would distort the lower character around the lip.
    u,v=np.meshgrid(np.linspace(.007,.16,39),np.linspace(.127,.442,37))
    q=np.column_stack([u.ravel(),v.ravel()])
    xyz=m.at(q)[0]*1000.
    center=m.at(np.array([.079,.290]))[0]*1000.
    xy=(xyz-center)@np.array([[.891,.0],[0.,-.882],[-.454,.471]])
    lookup=LinearNDInterpolator(xy,q)
    def project(pos):
        x,y=np.moveaxis(pos,-1,0)
        x=x-9.14;y=y-19.8
        if reverse:x=-x
        chart=lookup(np.stack([x*1.127+.21*y,-.205*x+y*.985],axis=-1))
        assert np.isfinite(chart).all(),'Insigne hors panneau'
        return chart
    for j,(width,points) in enumerate(GLYPHS):
        pts=np.asarray(points)
        arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=-1))]
        curve=CubicSpline(arc/arc[-1],pts,bc_type='natural')
        def stroke(x,y):
            # Conserver le sens du triangle en inversant le tracé.
            if reverse:x=1.-x
            path=curve(y)
            tangent=unit(curve(y,1))
            perp=np.stack([tangent[...,1],-tangent[...,0]],-1)
            press=(.82+.24*sin(pi*y)+.058*cos(pi*y*2.7+j))*width
            return project(path+perp*((x-.5)*press)[...,None])
        height=.77+.085*(j%5)
        m.surface('Capuche • insigne',stroke,height,'363239',(1,max(2,round(arc[-1]/2.53))),.117,.0,.88)

def crown(A):
    hood=find(A,'Capuche • sergé')
    m=Mount(A,hood)
    x,y,z=hood['p'].T
    u,v=hood['uv'].T
    # Both lips meet in a single dart down the centre of the hood. Sew the
    # coincident edge points as well as their normals, as for the back seam.
    b=hood['p'].reshape((*hood['grid'],3))
    c=hood['n'].reshape((*hood['grid'],3))
    q=np.linalg.norm(b[:,0]-b[:,-1],axis=1)<.005
    b[q,0]=b[q,-1]=.5*(b[q,0]+b[q,-1])
    c[q,0]=c[q,-1]=unit(.5*(c[q,0]+c[q,-1]))
    m.seam('Capuche • crête',[(0,.009),(0,.111),(0,.206),(0,.296)],'8e8a8a',.84,.54,20,.13,.09)
    m.seam('Capuche • crête',[(.5,.008),(.5,.31),(.497,.611),(.5,.94)],'888589',.84,.53,31,.13,.1)
    for flip in [False,True]:
        m=Mount(A,hood,flip)
        m.seam('Capuche • biais',[(0,.291),(0,.42),(0,.72),(0,.985)],'45444a',1.72,.38,39,.2,.17)
        m.seam('Capuche • surjet',[(0,.228),(.008,.257),(.014,.274),(.015,.39),(.014,.625),(.017,.81),(.017,.948)],'aba8a6',.81,.71,34,.16,.09)
        m.seam('Capuche • revers',[(0,.149),(.06,.144),(.154,.151),(.204,.167)],'c9c7c4',.51,.27,12,.09,.04)
        m.seam('Capuche • prise',[(.397,.084),(.354,.298),(.313,.59),(.291,.968)],'bcbbbe',.87,.48,26,.14,.12)
    crest(Mount(A,hood))
