/** The look of solid models on the radar: dark surfaces shaped by a cool light, a bright rim, and faint scan lines. */
export const LIT = `
vec3 lit(vec3 tint,vec3 N,vec3 V,float tone,float y,float near){
  float d=max(dot(N,normalize(vec3(-.55,.62,.56))),0.),b=max(dot(N,normalize(vec3(.8,.15,-.5))),0.),r=pow(max(0.,1.-abs(dot(N,V))),3.);
  vec3 c=mix(tint*tint,tint,.45)*tone*(.022+.34*d*d*d+.075*d+.05*b+.03*max(N.y,0.));
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.75,1.05,1.2),.08);
  c+=tint*r*.34*(.4+.6*tone);
  return c*(1.+near*.09*sin(y*46.));}
float ln1(float v,float t){float f=fwidth(v);return (1.-smoothstep(t,t+1.2,abs(fract(v-.5)-.5)/max(f,1e-5)))*clamp(1.2-f*3.,0.,1.);}
`;
