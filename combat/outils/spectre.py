# Dessine le spectrogramme de fichiers WAV côte à côte : python3 spectre.py sortie.png a.wav b.wav ... (numpy, scipy, matplotlib)
import sys,glob,os,numpy as np
from scipy.io import wavfile
from scipy.signal import spectrogram
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
fs=sorted(sys.argv[2:]);n=len(fs);cols=3 if n>4 else 2;rows=-(-n//cols)
fig,ax=plt.subplots(rows,cols,figsize=(cols*6.5,rows*3),squeeze=False)
for a,f in zip(ax.flat,fs):
    sr,x=wavfile.read(f);x=x.astype(float)/32768
    m=x.mean(1) if x.ndim>1 else x
    F,T,S=spectrogram(m,sr,nperseg=1024,noverlap=900,nfft=2048)
    a.pcolormesh(T,F[1:],10*np.log10(S[1:]+1e-12),vmin=-95,vmax=-35,cmap='magma',shading='auto',rasterized=True);a.set_yscale('log');a.set_ylim(30,20000)
    side=(x[:,0]-x[:,1]).std()/ (x.std()+1e-9) if x.ndim>1 else 0
    a.set_title(f"{os.path.basename(f)} pk{20*np.log10(abs(x).max()+1e-9):.0f} larg{side:.2f}",fontsize=9)
plt.tight_layout();plt.savefig(sys.argv[1],dpi=70)
