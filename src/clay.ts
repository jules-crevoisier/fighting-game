// Étude de sculpture. Une lumière large, une découpe froide et le retour
// du cyclorama sur les plans orientés vers le sol. Les teintes de pièces
// et la terre grise partagent le même relief.
export const clayLight=`
vec3 maquette(vec3 base,vec3 n,vec3 v,vec3 L,float ao,float shade,vec3 dx,vec3 dy){
  float key=dot(n,L);
  float spot=clamp(dot(n,normalize(v+L)),0.,1.);
  float rim=1.-clamp(dot(n,v),0.,1.);
  float direct=.5*(key+sqrt(key*key+.127));
  float soft=smoothstep(-.46,.86,key);
  float reflected=max(0.,dot(n,normalize(vec3(.64,-.42,.746))));
  float outline=pow(rim,2.38)*(.48+.52*max(0.,n.y));
  // Variation de normale par unité de longueur. La concavité et les
  // strates des chanfreins restent lisibles sur les pièces unies.
  float curve=(dot(dx,dFdx(n))+dot(dy,dFdy(n)))/max(1.e-9,dot(dx,dx)+dot(dy,dy));
  float ridge=clamp(curve*.008,-1.,1.);
  float up=.5+.5*n.y;
  float gobo=1.-.52*shade;
  float radiance=.229+.143*up+.079*reflected+.062*max(0.,-n.y);
  radiance+=(.258*soft+.248*direct)*gobo;
  float spec=.066*pow(spot,33.)+.062*pow(spot,5.);
  float reflectance=.183*outline+.046*pow(max(0.,dot(n,normalize(vec3(.749,.461,-.33)))),4.);
  vec3 warm=vec3(1.,.992,.98);
  vec3 cold=vec3(.78,.876,1.);
  vec3 finish=base*(radiance+.055*ridge)+warm*spec*gobo;
  finish+=cold*reflectance;
  float cavity=ao*(1.41-.41*ao);
  return min(vec3(.971),max(vec3(0.),finish*(.256+.744*cavity)));
}`
// L'épaisseur apparente entre la boucle et le tissu vient de la pose
// courante. Deux anneaux de points sont répartis en spirale dans le cône
// de vue. La longueur physique de la fenêtre est indépendante du zoom.
export const cavityLight=`
#ifdef SCULPT
uniform highp sampler2D profile;
uniform vec4 viewScale;
uniform float viewKind;
float contactShade(vec3 point,vec3 norm){
  if(viewKind==0.)return 0.;
  float perspective=viewKind<0.?-point.z:1.;
  vec2 resolution=vec2(textureSize(profile,0));
  vec2 center=point.xy*viewScale.xy/perspective+.5;
  float pixel=perspective/(resolution.y*viewScale.y);
  vec2 advance=viewScale.xy*.182/perspective;
  const mat2 rotor=mat2(-.73737,.67549,-.67549,-.73737);
  vec2 axis=vec2(.385,.923);
  float occlusion=0.;
  int taps=abs(viewKind)>1.5?32:16;
  for(int j=0;j<32;j++){
    if(j>=taps)break;
    float u=(float(j)+.57)/float(taps);
    float r=u*(.365+.635*u);
    vec2 uv=center+advance*r*axis;
    axis=rotor*axis;
    ivec2 at=ivec2(floor(uv*resolution));
    if(min(uv.x,uv.y)<=0.||max(uv.x,uv.y)>=1.)continue;
    float readZ=texelFetch(profile,at,0).x;
    if(readZ>=.999999)continue;
    float d=readZ*2.-1.;
    float z=viewKind<0.?-viewScale.w/(d+viewScale.z):(d-viewScale.w)/viewScale.z;
    vec2 p=((vec2(at)+.5)/resolution-.5)/viewScale.xy;
    vec3 other=vec3(p*(viewKind<0.?-z:1.),z);
    vec3 gap=other-point;
    float dist=length(gap);
    float facing=(dot(norm,gap)-(.0014+.29*pixel))/max(.0028,dist);
    float aperture=1.-smoothstep(.028,.177,dist);
    occlusion+=max(0.,facing-.049)*aperture;
  }
  return clamp(occlusion*1.52/float(taps),0.,.476);
}
#endif
`
