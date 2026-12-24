# planche_visages.py : ajoute à la planche finale les visages en jeu, avant et après (avant à gauche)
import cv2,numpy as np
S='/mnt/project-files/studio/'; av=cv2.imread('/tmp/avant.png'); ap=cv2.imread(S+'moteur/planche-persos/garde.png')
z=lambda i,x,y:cv2.resize(i[y:y+170,x:x+170],(640,640),interpolation=cv2.INTER_CUBIC)
r=np.hstack([z(i,x,y) for x,y in((550,415),(1150,355)) for i in(av,ap)])
for k,t in enumerate(('AVANT','APRES','AVANT','APRES')): cv2.putText(r,t,(640*k+20,50),cv2.FONT_HERSHEY_DUPLEX,1.3,(0,0,0),7,16); cv2.putText(r,t,(640*k+20,50),cv2.FONT_HERSHEY_DUPLEX,1.3,(255,255,255),2,16)
p=S+'personnages/etapes/22-comparaison-finale.jpg'; b=cv2.imread(p)[:1440]; cv2.imwrite(p,np.vstack([b,r]),[1,92]); cv2.imwrite('/tmp/v.jpg',r)
