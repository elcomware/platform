// Elcomware . EW atelier. Procedural product film, no external artwork.
// C++17. Coordinates on the bench are in centimetres. EW profiles follow mark.svg.
#include <cmath>
#include <cstdio>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <string>
#include <omp.h>
using namespace std;
constexpr float PI = 3.141592654f;
float clamp1(float x){return std::clamp(x,0.f,1.f);}
float sq(float x){return x*x;}
float smooth(float x){x=clamp1(x);return x*x*(3-2*x);}
float step(float a,float b,float x){return smooth((x-a)/(b-a));}
float band(float x,float center,float width,float soft){return step(width+soft,width-soft,fabs(x-center));}
float gauss(float x){return 1/(1+x*x);}
float fract(float x){return x-floor(x);}
float tooth(float x,float p){return fabs(fract(x/p+.5f)-.5f)*p;}
struct V{
 float x=0,y=0,z=0;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V& operator+=(V b){x+=b.x;y+=b.y;z+=b.z;return *this;}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float s)const{return{x*s,y*s,z*s};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V ortho()const{return{-y,x,0};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 float len()const{return sqrt(dot(*this));}
 V unit()const{return *this*(1/(len()+1e-10f));}
};
const V Z{0,0,1},white{1,1,1},gold{1,.775f,.395f},silver{.908f,.943f,1},dark{.101f,.113f,.135f};
V mix(V a,V b,float t){return a+(b-a)*t;}
float mixHash(int x, int y){
 uint32_t h=uint32_t(x)*123612113u + uint32_t(y)*465157621u;
 h=(h^(h>>15))*0x27d4eb2du;
 return (h^(h>>16))*(1.f/4294967296.f)-.5f;
}
float noise(float x,float y){
 int a=floor(x),b=floor(y);float u=smooth(x-a),v=smooth(y-b);
 return (mixHash(a,b)*(1-u)+mixHash(a+1,b)*u)*(1-v)+(mixHash(a,b+1)*(1-u)+mixHash(a+1,b+1)*u)*v;
}
struct Rot{
 float c,s;
 Rot(float a):c(cos(a)),s(sin(a)){}
 V operator()(V p)const{return{p.x*c-p.y*s,p.x*s+p.y*c,p.z};}
};
struct Profile{
 static constexpr int R=128,H=9*R,W=14*R;
 vector<float> img;
 vector<V> points;
 float xmin=100,xmax=-100;
 Profile(vector<V> a):points(a) {
 for(auto &v:points){v.x=(v.x-512)*.01;v.y=(512-v.y)*.01;xmin=min(xmin,v.x);xmax=max(xmax,v.x);}
 img.resize(W*H);
 #pragma omp parallel for num_threads(6)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  V q{(x-W/2)/float(R),(y-H/2)/float(R)};
  float d=1e6; bool in=false;V p=points.back();
  for(auto k:points){V v=k-p,u=q-p;V r=u-v*clamp1(u.dot(v)/v.dot(v));d=min(d,r.dot(r));
   if((p.y>q.y)!=(k.y>q.y)&&p.x+u.y*v.x/v.y>q.x)in=!in;
   p=k;}
  img[y*W+x]=(in?-1:1)*sqrt(d);
 }
 }
 float sdf(V p)const{
  float u=p.x*R+W/2,v=p.y*R+H/2;
  if(u<0||v<0||u>=W-1||v>=H-1)return 2.5;
  int x=clamp(int(u),0,W-2),y=clamp(int(v),0,H-2);u-=x;v-=y;const float *b=img.data()+x+W*y;
  return (1-v)*((1-u)*b[0]+u*b[1])+v*((1-u)*b[W]+u*b[W+1]);
 }
 V grad(V p)const{const V x{.011,0},y{0,.011};return V{sdf(p+x)-sdf(p-x),sdf(p+y)-sdf(p-y)}.unit();}
};
Profile shapes[3]={
 {{{193,292},{468,292},{516,382},{247,382},{200,467},{345,467},{394,557},{201,557},{247,642},{439,642},{488,732},{193,732},{71,512}}},
 {{{359,415},{460,415},{619,715},{610,732},{528,732}}},
 {{{508,292},{611,292},{786,620},{846,512},{726,292},{830,292},{952,512},{830,732},{744,732},{678,608},{629,696},{579,601},{627,512}}}
};
struct Part{V p;float h;};
struct Film{
 V eye,right,up,look;Part pieces[3];
 float scale,time,lightX,shineY,spread;
 Film(float t):time(t){
 float a=t*PI*2;
 float orbit=-.10+.278*sin(a-.30), pitch=.63+.265*sin(a+.73);
 float dolly=.5f-.5f*cos(a);
 right={cos(orbit),-sin(orbit)};V y=right.ortho();
 up=y*cos(pitch)+Z*sin(pitch);look=y*sin(pitch)-Z*cos(pitch);
 eye=look*(-32.f)+Z*(.06+(.5*dolly));scale=21.9f+2.6f*dolly;
 lightX=.25*sin(a+.64);shineY=.08*cos(a);
 spread=step(.005,.995,dolly);
 for(int i=0;i<3;i++){
  float lift=smooth(.5-.5*cos(a+(i-1)*.36));
  pieces[i]={{(i-1)*.55f*spread,(i==1?-.44f:.07f)*spread,0},.54f+(i==1?.98f:1.32f)*lift};
 }
 }
 V reflect(V view,V n,V tint,float rough)const{
  V r=n*(2*n.dot(view))-view;
  float u=r.x+.39*r.y-.19*r.z-lightX,v=r.y-.4*r.x+shineY;
  float a=.16+.27*clamp1(.5+.5*r.z);
  a+=.47f*step(-.45,.1,u);
  a+=.49f*band(u,-.18,.18,rough+.019);
  a-=.28f*band(u,.29,.105,rough+.01);
  a+=.84f*band(u,.505,.07,rough+.028);
  a+=.35f*band(v,.54,.09,rough+.09);
  a-=.11f*step(.12,.74,v);
  float soft=band(r.x-.17*r.z,-.56,.24,rough+.1)*step(-.52,.32,r.y);
  float rim=band(r.y+.3*r.x,-.67,.04,rough+.014);
  float glint=band(r.x+lightX,.24,.042,rough*.5+.007);
  a+=.88*soft+.83*rim+.39*glint;
  a*=.52+.48*step(-.42,.6,r.z);
  float fres=1-clamp1(n.dot(view));
  return tint*a+white*((.18*soft+.16*rim+.12*glint+.33*sq(fres))*a+.33*max(0.f,a-1.03f));
 }
 // Vertical ray coordinate z and planar direction with the sign reversed.
 bool casting(int i,V q,V delta,float &best,V &color,V view)const{
  const auto &b=pieces[i];const auto &s=shapes[i];
  V p=q+delta*b.h-b.p;float h=b.h,z=h,th=.475,r=.068;
  if(p.x<s.xmin-.53||p.x>s.xmax+.53||fabs(p.y)>2.85||z<=best)return false;
  float d=s.sdf(p);
  if(d>.75)return false;
  V n=Z;float grain=0,f=.86f;
  if(d> -r){
   // Trace a 45 degree bevel, then the straight wall in object space.
   bool hit=false;
   for(int j=0;j<15;j++){
     float dist=d+max(0.f,r-h+z);
     if(dist<.001){hit=true;break;}
     if(dist>.75f)break;
     float dz=dist/((z>h-r)?2.35f:1.45f);
     z-=dz;if(z<=best||z<h-th)return false;
     p=p-delta*dz;d=s.sdf(p);
   }
   if(!hit)return false;
   n=s.grad(p);
   if(z>h-r){
    float k=step(.074,.059,-d)*step(-.004,.012,-d);
    n=(n*step(.069,.056,-d)+Z*step(-.004,.014,-d)).unit();
    f=.60+.46*step(.0,.016,-d)+.04*k;
   }else{
    float t=h-z;
    f=(.52f+.10f*n.y-.1f*n.x)*(1-.43f*band(t,.397,.022,.006));
    f+=.45*band(t,.357,.005,.004);
    f*=.76+.24*step(th,th-.08f,t);
   }
  }
  best=z;
  float a=noise(p.x*3.3,p.y*124+1.7*p.x),bump=noise(p.x*1.3,p.y*59+1.06*p.x);
  grain=.071*a+.046*bump+.028*noise(p.x*80,p.y*80);
  V tint=i<2?silver:gold;
  float flat=step(.82,1,n.z);
  float glint=gauss((d+.082)*195);
  V c=reflect(view,n,tint,.018+.16*flat);
  float broad=gauss((p.x*.18+p.y*.05-lightX*1.4)*2);
  float streak = band(p.x+.513*p.y+lightX*17,-1.25,.32,1.56);
  float bar = step(-1.45,1.5,p.x*.67-p.y*.31+lightX*10);
  V satin=tint*(.37+.225*bar+.305*streak+.14*broad)+c*.158;
  color=(mix(c,satin,.93*flat)*f+tint*(grain+.041+.20*glint))*step(-1.12,.12,n.z+.26);
  return true;
 }
 float shade(V p)const{
  float occ=1;
  for(int i=0;i<3;i++){
   V r=p-pieces[i].p;float h=pieces[i].h-.475f;
   if(fabs(r.y)>4.4||r.x<shapes[i].xmin-2.3f||r.x>shapes[i].xmax+2.3f)continue;
   float d=shapes[i].sdf(r);
   float cast=shapes[i].sdf(r+V{-.46f,.72f}*(h+.24f));
   occ*=1-.57f*step(.055f+.49f*h,-.06f-.49f*h,cast)/(1+.4*h);
   occ*=1-.8f*step(.22f+.8f*h,-.05f,d)/(1+1.55*h);
   occ*=1-.27f*gauss(max(0.f,d)/(h+.16f));
  }
  return occ;
 }
 float plate(V q)const{
  float a=fabs(q.x)-5.92f,b=fabs(q.y)-3.81f;
  return max(max(a,b),(.45f+a+b)*.7071f);
 }
 V top(V q,V view)const{
  float k=plate(q), x=q.x,y=q.y;
  float grain=noise(x*72,y*72)+.53f*noise(x*123,y*123)+.17f*noise(x*14,y*14);
  float light= .66f+.47f*step(-4,3,y)+.38f*gauss(.40f*(x+y*.8f-1.4f-lightX*5));
  V c=V{.135f,.15f,.180f}*light+white*(grain*.049f);
  if(k>-.095){
    const V dx{.009,0},dy{0,.009};
    V g=V{plate(q+dx)-plate(q-dx),plate(q+dy)-plate(q-dy)}.unit();
    V n=(g+Z).unit();return reflect(view,n,silver,.01)*.41f;
  }
  float rim=band(k,-.193,.013,.006);
  if(k>-.235) c=mix(c,gold*(.47f+.17f*sin(x*1.3+y)),rim);
  // Hairline tool paths, registration crosses and index graduations.
  float bar=band(k,-.50,.008,.006);
  if(k>-.78){
   float t=tooth(x,.125),u=tooth(x,.5);
   float m=(fabs(y)>3.33&&fabs(x)<4.72)?step(3.50f,3.49f,fabs(y))*step(.015f,.005f,t)*step(3.42f-.082f*step(.02,0,u),3.41f-.082f*step(.02,0,u),fabs(y)):0;
   c+=gold*(.21*bar+.22*m);
  }
  float x1=fabs(fabs(x)-4.88),y1=fabs(fabs(y)-2.73);
  float cross=step(.16,.14,max(x1,y1))*step(.018,.006,min(x1,y1));
  c+=gold*(cross*.6f);
  if(fabs(y)<2.74&&fabs(x)<4.9){
   float g=step(.01,.002,min(tooth(x,.28),tooth(y,.28)));
   float j=step(.012,.002,min(tooth(x,1.4),tooth(y,1.4)));
   float path=min(min(shapes[0].sdf(q),shapes[1].sdf(q)),shapes[2].sdf(q));
   c=c*(.67f+.33f*step(-.026,.02,path))+silver*(g*.026+j*.031);
   float trace=gauss((x+4.5f*cos(time*2*PI*2))*.93f);
   c+=gold*(.045f+(.38+.75*trace)*spread)*band(path,.008,.019,.006);
   c+=gold*(.095f*trace*spread)*gauss(path*9);
   float guides=min(fabs(fabs(y)-2.2f),min(fabs(y),fabs(fabs(x)-4.41f)));
   c+=gold*(step(.012,.003,guides)*.19f);
  }
  if(fabs(x)>5.18&&fabs(y)>3.05){
   V d{fabs(x)-5.436f,fabs(y)-3.315f};
   float len=d.len();
   if(len<.162){
    c=dark*.36;
    if(len<.124){
      float phase=atan2(d.y,d.x);
      c=reflect(view,(Z+d*(len> .1f?6.f:1.f)).unit(),gold,.19f)*.69;
      if(len*cos(tooth(phase,PI/3))<.054)c=dark*.6;
    }
   }
  }
  return c*shade(q);
 }
 // A turned drawing pencil. Each span of the axial profile is intersected
 // as a truncated cone. A sharper, two-way cut forms the grip.
 bool pencil(V base,V delta,V view,V &color,float &height)const {
  if(base.y> -2.8f||base.y< -7.3f||fabs(base.x)>9.1f)return false;
  Rot local(.075f),world(-.075f);
  V o=local(base-V{-7.21,-4.66}),v=local(delta);
  o.z=-.39f;v.z=1;
  if(o.x< -1||o.x>15.8||fabs(o.y)>1.91f)return false;
  float best=0;V hit,normal;int mat=0;
  struct Step {float x,r; int mat;};
  static constexpr Step profile[]={
   {0,0,0},{.08f,.021f,0},{.17f,.021f,0},{.19f,.046f,1},{.53f,.046f,1},{.55f,.087f,1},
   {.60f,.087f,1},{1.33f,.292f,1},{1.52f,.292f,2},{1.53f,.32f,2},{1.63f,.32f,2},
   {1.636f,.35f,1},{1.67f,.386f,1},{4.69f,.386f,3},{4.74f,.36f,3},
   {4.76f,.335f,1},{4.92f,.335f,1},{4.95f,.353f,2},{5.075f,.353f,2},
   {5.11f,.364f,4},{11.92f,.364f,4},{11.95f,.391f,2},{12.15f,.391f,2},
   {12.17f,.364f,4},{12.63f,.364f,4},{12.67f,.36f,4},{12.70f,.314f,4},
   {12.74f,.29f,1},{13.12f,.29f,1},{13.16f,.255f,1},{13.19f,.216f,4},{13.92f,.216f,4},
   {13.963f,.179f,4},{13.988f,0,2}};
  for(unsigned i=1;i<sizeof(profile)/sizeof(Step);i++){
   const auto &a=profile[i-1],&b=profile[i];
   if(o.x<a.x-1.3f||o.x>b.x+1.3f)continue;
   float slope=(b.r-a.r)/max(.001f,b.x-a.x);
   float rad=a.r+(o.x-a.x)*slope;
   float A=1+v.y*v.y-sq(slope*v.x),B=o.y*v.y+o.z-rad*slope*v.x,C=o.y*o.y+o.z*o.z-rad*rad;
   float disc=B*B-A*C;
   if(disc<0)continue;
   float t=(-B+sqrt(disc))/A;
   V p=o+v*t;
   if(t<=best||t>.9f||p.x<a.x-.001f||p.x>b.x+.001f)continue;
   best=t;hit=p;normal=V{-slope*(a.r+slope*(p.x-a.x)),p.y,p.z}.unit();mat=b.mat;
  }
  if(best<=0)return false;
  float x=hit.x,r=atan2(hit.y,hit.z)*.386;
  float g=noise(x*118,r*69),weight=1;V pigment=silver;
  if(mat==1)weight=.76;
  if(mat==2) {pigment=gold; weight=.71+.13*sin(x*233);}
  if(mat==4)weight=.122f+.012f*g;
  if(mat==3){
   float u=tooth(x+r,.050f),w=tooth(x-r,.05f);
   float t=step(.006f,.014f,min(u,w));
   weight=(.235f+.21*t)*(.84f+.14f*g);
   if(x<1.83||x>4.52)weight=.78;
   if(band(x,1.77,.025,.007)+band(x,4.57,.025,.007)>.5)weight=.18f;
  }
  if(mat==0)weight=.16;
  if(x>12.78&&x<13.08)weight=.26f+.52f*step(.006,.014,tooth(x,.048));
  V n=world(normal);
  float glint=band(r,.105,.028,.019),edge=band(r,-.385,.016,.014);
  color=reflect(view,n,pigment,.025)*weight+white*((.02f+.028f*g)*weight+.14f*glint+.057f*edge);
  height=best-.32f;
  return true;
 }
 float rect(float x,float y,float w,float h,float r)const {
   float dx=fabs(x)-w+r,dy=fabs(y)-h+r;
   return min(0.f,max(dx,dy))+sqrt(sq(max(dx,0.f))+sq(max(dy,0.f)))-r;
 }
 V bench(V q,V view,V delta)const{
  float x=q.x,y=q.y;float d=plate(q);
  float shade=.38+.55f*step(-9,2,x)+.42f*step(-7,6,y);
  float grain=noise(x*53,y*53)+.52f*noise(x*89,y*89)+.22f*noise(x*13,y*13)+.10f*noise(x*1.5,y*1.5);
  V c=V{.107,.113,.125}*shade+white*(grain*.077f);
  // A rotated sheet of ruled charcoal stock.
  V sheet=Rot(.153f)(q+V{4,-.9});
  float paper=rect(sheet.x,sheet.y,13,7.63,.045);
  if(paper<0){
   float u=sheet.x,v=sheet.y;
   float grid = step(.011,.002,min(tooth(u,.25),tooth(v,.25)));
   float tenth= step(.014,.002,min(tooth(u,1.25),tooth(v,1.25)));
   float edge= band(paper,-.27,.011,.007);
   float diag=.0;
   if(u<0){float r=sqrt(sq(u+4.4f)+sq(v-.63f));
     diag=band(r,4.66,.008,.009)+band(r,4.81,.009,.008)+band(v-.61f,.53f*(u+4.48f),.008,.007);
   }
   c=V{.099,.116,.15}*shade+white*(grain*.044)+silver*(grid*.034+tenth*.051+edge*.18)+gold*(diag*.23);
  }else c=c*(1-.41*step(.20,0,paper));
  // Satin steel architect's rule with alternating divisions.
  Rot toRule(-1.34f);
  V rule=toRule(q-V{-9.6f,.0f});
  float rd=rect(rule.x,rule.y,10.5f,1.20f,.065f);
  if(rd<.82f){
   c=c*(1-step(.55f,0.f,rd)*.63f);
   rule=toRule(q+delta*.134f-V{-9.6f,.0f});
   float t=rule.x+10.2f,h=fabs(rule.y);
   float body=rect(rule.x,rule.y,10.50f,1.20f,.055f);
   if(body<0){
    float g=noise(rule.x*2.3f,rule.y*122);
    float dist=tooth(t,rule.y>0?.127f:.100f);
    float mstep=rule.y>0?.635f:.5f;
    float size=.19f+.13f*step(.024,.015,tooth(t,mstep))+.16f*step(.022,.015,tooth(t,2*mstep));
    float mark=step(.016,.006,dist)*step(1.103f-size,1.108f-size,h);
    float scallop=gauss((h-.97f)*11);
    V metal=reflect(view,Z,silver,.16f);
    c=metal*(.145f+g*.047f+scallop*.033f)+white*.036;
    c=c*(1-.8*mark);
    if(body>-.037)c=reflect(view,V{.67,.13,.72}.unit(),silver,.04)*.44f;
    if(body>-.09&&body<-.068)c=gold*.58;
   }
  }
  // A set of stock samples. A different finish on each metal coupon.
  if(y>3.95f){
   for(int i=0;i<4;i++){
     float xc=4.18f-2.73f*i;
     V center{xc,6.02f+.06f*i};
     V b=q-center;
     float rd=rect(b.x,b.y,1.246,1.66,.12);
     if(rd<.66){
      c=c*(1-.73f*step(.42f,.03f,rd));
      V p=b+delta*.18f;
      float sd=rect(p.x,p.y,1.246,1.66,.12);
      float hole=(p-V{-.94,1.34}).len();
      sd=max(sd,.091f-hole);
      if(sd<0){
       V tint=i==1?gold:silver;
       float strength=i==1?.66f:i==2?.50f:.19f;
       float grain=noise(p.x*120,p.y*2);
       float lighting=.77f+.27f*step(-1,1,p.x+p.y*.27f+lightX*4);
       V v=reflect(view,Z,tint,.31f)*((lighting+.15f*grain)*strength);
       if(sd>-.04)v=v*.59f+tint*((.37f+.23f*step(-.9,.9,p.y)));
       if(i==3)v=v*.65+dark*.42;
       if(sd<-.08f)v+=gold*(.17f*band(sd,-.18,.009,.009));
       c=v;
      }
     }
   }
  }
  if(y< -3.1f&&fabs(x)<8.5f){
    V p=Rot(.075f)(q-V{-7.21f,-4.66f});
    float sd=rect(p.x-7.0f,p.y+.17f,6.91f,.38f,.24f);
    float factor=.77f*step(.43f,0.f,sd)+.14f*step(.91f,0.f,sd);
    c=c*(1-factor*step(.08f,1.86f,p.x)*step(14,13.1,p.x));
  }
  return c*(1-.75f*step(.65,-.02,d))*(.73f+.27f*step(-8.f,0.f,x));
 }
 V trace(float x,float y,float &blur)const{
  V dir=look+(right*(x-.734)+up*y)*(scale/32);
  V view=(dir*-1).unit(),delta{dir.x/dir.z,dir.y/dir.z};
  V q=eye-delta*eye.z;q.z=0;
  float z=0;V c;
  if(q.x> -6.7f&&q.x<6.4f&&fabs(q.y)<6.5f)for(int i=0;i<3;i++)casting(i,q,delta,z,c,view);
  if(z<=0&&!pencil(q-delta*.32f,delta,view,c,z)){
   if(plate(q)<=0) c=top(q,view);
   else{
    V base=q-delta*.32f;
    if(plate(base)<=0){
      c=dark*.68f;float side=plate(q)/(plate(q)-plate(base));
      c+=gold*(.57f*band(side,.44,.078,.039));
    }else c=bench(base,view,delta);
   }
  }
  float fd=(q+delta*z+Z*(z-.62-.88*spread)).dot(look);
  blur=clamp1(fabs(fd)*.277f-.32f);
  float vignette=1-.52f*sq(x-.60f)-1.15f*y*y;
  c=c*vignette;return c;
 }
};
int main(int argc,char**argv){
 if(argc<6){fprintf(stderr,"assembly width height frames start count\n");return 1;}
 const int w=atoi(argv[1]),h=atoi(argv[2]),n=atoi(argv[3]),start=atoi(argv[4]),count=atoi(argv[5]);
 #pragma omp parallel for num_threads(4) schedule(dynamic) ordered
 for(int f=start;f<start+count;f++){
   V aperture[30];
   for(int j=1;j<=30;j++) {float a=2.39996323f*j,r=sqrt(j/30.f);aperture[j-1]={cos(a)*r,sin(a)*r};}
   Film scene(f/float(n));vector<V> rgb(w*h);
   vector<float> blur(w*h);
   for(int y=0;y<h;y++)for(int x=0;x<w;x++){
    const int i=y*w+x;
    rgb[i]=scene.trace((x+.5f)/w,(.5f*h-y-.5f)/w,blur[i]);
   }
   vector<unsigned char> out(w*h*3);
   for(int y=0;y<h;y++)for(int x=0;x<w;x++){
    int i=y*w+x;V c=rgb[i];
    if(blur[i]>.012f){
      float rad=blur[i]*w/233; int k=1;
      for(auto disk:aperture){
       int dx=lrintf(disk.x*rad),dy=lrintf(disk.y*rad);
       int q=clamp(y+dy,0,h-1)*w+clamp(x+dx,0,w-1);
       if(blur[q]+.14>=blur[i]){c=c+rgb[q];k++;}
      }
      c=c*(1.f/k);
    }
    auto put=[](float x){if(x>.9f)x=1.0-.1/(1+10*(x-.9f));return (unsigned char)(clamp1(x)*255+.5);};
    out[3*i]=put(c.x);out[3*i+1]=put(c.y);out[3*i+2]=put(c.z);
   }
   if(argc>=7){
    #pragma omp ordered
    {fwrite(out.data(),1,out.size(),stdout); fprintf(stderr,"Rendered %d\n", f);}
    continue;
   }
   char name[60];snprintf(name,sizeof(name),"frame%04d.ppm",f);FILE *fp=fopen(name,"wb");
   fprintf(fp,"P6\n%d %d\n255\n",w,h);
   fwrite(out.data(),1,out.size(),fp);fclose(fp);fprintf(stderr,"Rendered %d\n",f);
 }
}
