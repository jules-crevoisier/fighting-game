# python3 tex.py in.glb couleur.png relief.png out.glb [taille] : remplace les textures
import json,struct,io,sys
from PIL import Image
f,c,r,o=sys.argv[1:5];sz=int(sys.argv[5]) if len(sys.argv)>5 else 4096
d=open(f,'rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);B=d[28+n:];new=b'';im={v['bufferView']:i for i,v in enumerate(j['images'])}
m=j['materials'][0];base=j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
for k,v in enumerate(j['bufferViews']):
  b=B[v.get('byteOffset',0):][:v['byteLength']]
  if k in im:
    e=io.BytesIO();p=Image.open(c if im[k]==base else r).convert('RGB');p=p.resize((sz,sz),Image.LANCZOS) if p.size[0]!=sz else p;p.save(e,'JPEG',quality=93,subsampling=0);b=e.getvalue();j['images'][im[k]]['mimeType']='image/jpeg'
  new+=b'\0'*(-len(new)%4);v['byteOffset']=len(new);v['byteLength']=len(b);new+=b
new+=b'\0'*(-len(new)%4);j['buffers'][0]['byteLength']=len(new);J=json.dumps(j).encode();J+=b' '*(-len(J)%4)
open(o,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(new))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(new),b'BIN\0')+new)
