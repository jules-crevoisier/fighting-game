// Compagnon du drapé calculé hors ligne. À l'armé du genou, le pli qui
// part du flanc doit rester au-dessus de la cuisse, jusque sous l'aisselle.
// Lentille lissée dans la section orthogonale du fémur, unités du squelette.
export const foldGuide=`
void kneeLift(inout vec3 position,vec3 p,vec3 up,vec3 hip,vec3 joint,float side,float sleeve){
  float w=smoothstep(-.082,.121,p.x*side);
  if(w<=0.)return;
  vec3 axis=normalize(joint-hip);
  float raised=dot(axis,up);
  if(raised<=-.32)return;
  vec3 lift=up-raised*axis;
  lift/=max(.025,length(lift));
  vec3 d=position-hip;
  float t=dot(axis,d),a=dot(d,lift);
  float x=length(d-axis*t-lift*a);
  float band=smoothstep(-.32,.30,raised)*smoothstep(-.082,.145,t)*(1.-smoothstep(.572,.724,t));
  band*=smoothstep(-.435,-.171,a)*(1.-smoothstep(.114,.267,x));
  float r=.176-.033*smoothstep(.186,.524,t);
  float amount=clamp(r-.37*x*x/r-a,0.,.413);
  position+=w*sleeve*band*amount*lift;
}

// L'ourlet libre suit le mouvement du bassin. Contre un appui, son
// déplacement latéral s'atténue avant d'atteindre la limite du tricot.
float airGap(vec3 point,vec3 start,vec3 end,float radius){
  vec3 axis=end-start;
  vec3 x=point-start;
  vec3 d=x-axis*clamp(dot(x,axis)/max(.001,dot(axis,axis)),0.,1.);
  float gap=length(d)-radius;
  return smoothstep(0.,0.12,gap);
}`
