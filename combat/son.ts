// Sons du combat, fabriqués à la volée : aucun fichier à charger.
export class Son {
  private c?:AudioContext;private sortie!:GainNode;private bruit!:AudioBuffer;muet=false
  /** Le navigateur n'autorise le son qu'après un premier geste du joueur. */
  reveiller(){
    if(this.c){if(this.c.state==='suspended')void this.c.resume();return}
    const c=this.c=new AudioContext(),k=c.createDynamicsCompressor();this.sortie=c.createGain();this.sortie.gain.value=.55;this.sortie.connect(k).connect(c.destination)
    this.bruit=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=this.bruit.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  }
  basculer(){this.muet=!this.muet;if(this.c)this.sortie.gain.value=this.muet?0:.55;return this.muet}
  private pret(){return !!this.c&&this.c.state==='running'}
  /** Souffle filtré : air, tissu, gravier. */
  private filtre(type:BiquadFilterType,f0:number,f1:number,duree:number,vol:number,q=.8,retard=0){
    if(!this.pret())return;const c=this.c!,t=c.currentTime+retard,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.bruit;f.type=type;f.Q.value=q
    f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+duree);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+duree);s.connect(f).connect(g).connect(this.sortie);s.start(t,Math.random()*.6,duree+.02)
  }
  /** Corps grave qui tombe : la masse d'un coup. */
  private masse(f0:number,f1:number,duree:number,vol:number,type:OscillatorType='sine',retard=0){
    if(!this.pret())return;const c=this.c!,t=c.currentTime+retard,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+duree)
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+duree);o.connect(g).connect(this.sortie);o.start(t);o.stop(t+duree+.02)
  }
  souffle(fort:number,retard=0){this.filtre('bandpass',500+fort*200,1900-fort*500,.12+fort*.08,.16+fort*.10,1.4,retard)}
  coup(fort:number){
    this.filtre('highpass',2600,900,.05+fort*.03,.55);this.filtre('lowpass',1700,160,.13+fort*.10,.8+fort*.2);this.masse(170-fort*35,42,.16+fort*.14,.75+fort*.25)
    if(fort>.5)this.masse(95,30,.35,.7,'triangle',.02);if(fort>1){this.masse(70,24,.9,1,'sine',.0);this.filtre('lowpass',900,60,.9,.8,.6,.02)}
  }
  garde(fort:number){this.filtre('bandpass',1500,500,.09,.6,2);this.masse(240,110,.09,.35,'triangle');if(fort>.5)this.masse(110,60,.16,.4)}
  pas(v:number){this.filtre('lowpass',700,180,.10,.28*v)}
  chute(){this.masse(110,34,.28,.9);this.filtre('lowpass',900,120,.30,.6)}
  charge(){this.masse(60,300,.75,.35,'sawtooth');this.filtre('bandpass',300,3800,.8,.35,2);this.masse(520,1040,.5,.12,'triangle',.05)}
  ko(){this.masse(80,22,1.4,1);this.filtre('lowpass',1400,50,1.2,.7)}
  cloche(){for(const [f,v] of [[660,.28],[991,.16],[1650,.08]])this.masse(f,f*.995,.9,v,'triangle')}
}
