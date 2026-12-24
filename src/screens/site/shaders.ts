/** Shader text shared by the map and the tent view. */
export const INST = `layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 k;layout(location=3) in vec4 at;layout(location=4) in vec4 id;layout(location=5) in vec4 sc;
vec3 stand(vec3 q){q*=sc.xyz;float c=cos(at.w),s=sin(at.w);return vec3(at.x+q.x*c-q.z*s,at.y+q.y,at.z+q.x*s+q.z*c);}
vec3 turn(vec3 v){v/=max(sc.xyz,vec3(1e-3));float c=cos(at.w),s=sin(at.w);return normalize(vec3(v.x*c-v.z*s,v.y,v.x*s+v.z*c));}
`;
/** The colour of a material under daylight, and how much light it gives off itself. */
export const PAINT = `
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
uniform sampler2D noise;
float grain(vec2 p){return texture(noise,p/64.).r;}
vec4 paint(int m,vec3 l,vec3 N){
  vec3 c=vec3(.8);float e=0.;
  if(m==0)c=vec3(.86,.85,.81)*(.97+.03*sin(l.x*9.+l.z*9.));
  else if(m==1)c=vec3(.93,.92,.89);
  else if(m==3)c=vec3(.62,.64,.66);
  else if(m==4)c=vec3(.055,.06,.07);
  else if(m==5){c=vec3(.07,.06,.05);e=.05;}
  else if(m==6){vec2 q=l.xz*1.25;float d=abs(fract(q.x+.5)-.5)+abs(fract(q.y+.5)-.5);c=mix(vec3(.05,.17,.17),vec3(.62,.52,.33),(smoothstep(.03,.0,abs(d-.36))*.75+smoothstep(.12,.08,d)*.5))*(.86+.28*h21(floor(l.xz*90.)));}
  else if(m==7)c=vec3(.74,.70,.63)*(.97+.03*sin(l.x*34.)*sin(l.z*34.));
  else if(m==8)c=vec3(.95,.95,.94);
  else if(m==9)c=vec3(.13,.33,.36)*(.9+.1*sin(l.z*70.));
  else if(m==10)c=vec3(.45,.3,.18)*(.86+.2*grain(vec2(l.x*3.+l.y*30.,l.z*3.+l.y*4.)));
  else if(m==11)c=vec3(.9,.91,.92);
  else if(m==12){c=vec3(.35,.7,.95);e=.8;}
  else if(m==32){float g=smoothstep(.4,2.2,l.y);c=mix(vec3(.04,.2,.3),vec3(.25,.6,.8),g)+.12*step(.5,fract(l.y*6.))*step(fract(l.z*2.),.6);e=.75;}
  else if(m==13){c=vec3(1.,.86,.66);e=1.9;}
  else if(m==14){c=vec3(.1,.85,.42);e=1.1;}
  else if(m==15)c=vec3(.72,.06,.05);
  else if(m==16){float r=abs(fract(l.x/1.2)-.5);c=mix(vec3(.06,.27,.15),vec3(.75,.64,.36),smoothstep(.485,.495,r)+.25*smoothstep(.02,.0,abs(r-.42)));}
  else if(m==17)c=vec3(.66,.69,.72);
  else if(m==18){c=vec3(.95,.45,.12);e=.5;}
  else if(m==19)c=vec3(.95,.96,.96);
  else if(m==20)c=vec3(.42,.66,.72);
  else if(m==21)c=vec3(.46,.44,.41);
  else if(m==22)c=vec3(.55,.68,.72);
  else if(m==23)c=vec3(.84,.86,.86)*(.97+.03*step(.04,fract(l.x*.8+l.z*.8)));
  else if(m==24)c=vec3(.88,.82,.68)*(.93+.07*sin(l.x*2.+l.z*2.));
  else if(m==26)c=vec3(.7,.71,.72);
  else if(m==27){vec2 g=abs(fract(l.xz/.6)-.5);c=vec3(.68,.68,.65)*(1.-.25*step(.485,max(g.x,g.y)));}
  else if(m==28)c=vec3(.33,.37,.42);
  else if(m==29)c=vec3(.52,.5,.46);
  else if(m==30)c=vec3(.42,.39,.35);
  else if(m==31)c=vec3(.8,.78,.72);
  return vec4(c,e);
}
`;
/** The projected look: dark surfaces shaped by a cool light, a bright rim and faint scan lines. */
export const LIT = `
vec3 lit(vec3 tint,vec3 N,vec3 V,float tone,float y,float near){
  float d=max(dot(N,normalize(vec3(-.55,.62,.56))),0.),b=max(dot(N,normalize(vec3(.8,.15,-.5))),0.),r=pow(max(0.,1.-abs(dot(N,V))),3.);
  vec3 c=mix(tint*tint,tint,.45)*tone*(.022+.34*d*d*d+.075*d+.05*b+.03*max(N.y,0.));
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.75,1.05,1.2),.08);
  c+=tint*r*.34*(.4+.6*tone);
  return c*(1.+near*.09*sin(y*46.));}
`;
/** Shadow lookup with soft edges. */
export const SHADE = `uniform highp sampler2DShadow sun;uniform mat4 SM;uniform float soft;
float shade(vec3 w,vec3 N){vec4 q=SM*vec4(w+N*soft*1.4,1.);vec3 s=q.xyz/q.w*.5+.5;if(any(greaterThan(abs(s-.5),vec3(.5))))return 1.;float a=0.,x=1./float(textureSize(sun,0).x);for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2)a+=texture(sun,vec3(s.xy+vec2(i,j)*x*.9,s.z-.0008));vec2 b=abs(s.xy-.5);return mix(a/4.,1.,smoothstep(.43,.5,max(b.x,b.y)));}
`;
/** Tent numbers, drawn from a strip of digits: \`q\` runs from the middle of the number, one digit is one high. */
export const NUMBER = `uniform sampler2D glyphs;uniform float arab;
float number(float v,vec2 q){float n=v>99.5?3.:v>9.5?2.:1.;float w=.6;vec2 u=vec2(q.x/w+n*.5,q.y+.5);if(u.x<0.||u.x>=n||u.y<0.||u.y>1.)return 0.;float i=floor(u.x),d=mod(floor(v/pow(10.,n-1.-i)+.001),10.);vec2 t=vec2((d+.5+(fract(u.x)-.5)*.9)/10.,(1.-u.y+arab)*.5);vec2 g=q/w;return textureGrad(glyphs,t,vec2(dFdx(g.x)*.09,-dFdx(q.y)*.5),vec2(dFdy(g.x)*.09,-dFdy(q.y)*.5)).r;}
`;
