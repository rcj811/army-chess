// 雙明手解牌＋「照常理打完」的快速模擬。編譯：見 build.sh
#include <stdint.h>
#define BITS 18
#define SZ (1<<BITS)
static int H[16],AL[4],KEY[SZ][5];static uint8_t VAL[SZ],BEST[SZ];static int TR=4,nodes,cap,late;static unsigned stampv;
int IN[64];int *in_ptr(void){return IN;}
#define hib(m) (31-__builtin_clz(m))
#define low(m) __builtin_ctz(m)
#define pop(m) __builtin_popcount(m)
static inline int min(int a,int b){return a<b?a:b;}
static int quick(int s,int left){int p=s*4,a=((s+1)&3)*4,b=((s+3)&3)*4,P=((s+2)&3)*4,q=0,ta=TR<4?H[a+TR]:0,tb=TR<4?H[b+TR]:0;
 for(int u=0;u<4;u++){int m=H[p+u];if(!m)continue;int rest=AL[u],n=0;while(rest){int t=hib(rest);if(!(m>>t&1))break;rest&=~(1<<t);n++;}if(!n)continue;int la=pop(H[a+u]),lb=pop(H[b+u]);if(n>=la&&n>=lb&&n>=pop(H[P+u]))n=pop(m);if(u!=TR){if(ta&&la<n)n=la;if(tb&&lb<n)n=lb;}q+=n;}
 return q<left?q:left;}
static int suitKey(int u){int k=1;for(int m=AL[u];m;){int t=hib(m),b=1<<t;m&=~b;k=k<<2|(H[u]&b?0:H[4+u]&b?1:H[8+u]&b?2:3);}return k;}
static int foll(int s,int k,int u,int w,int wu,int wr,int left,int need,int c0,int c1,int c2);
static int lead(int s,int left,int need,int mv,int*bm);
static int top(int s,int left,int need){if(need<=0)return 1;if(need>left||late)return 0;if(++nodes>cap){late=1;return 0;}
 int q=quick(s,left);if(s&1){if(left-q<need)return 0;}else if(q>=need)return 1;
 if(TR<4&&AL[TR]){int t=1<<hib(AL[TR]),ns=((H[TR]|H[8+TR])&t)!=0;if(ns?need<=1:left-1<need)return ns;}
 if(left==1){int w=s,ws=-1,wr=-1;for(int i=0;i<4;i++){int x=(s+i)&3;for(int u=0;u<4;u++)if(H[x*4+u]){int r=hib(H[x*4+u]);if(ws<0||(u==ws?r>wr:u==TR)){w=x;ws=u;wr=r;}}}return !(w&1);}
 int k0=suitKey(0),k1=suitKey(1),k2=suitKey(2),k3=suitKey(3),k4=(int)(stampv<<2|s);uint32_t h=(uint32_t)k0*0x9E3779B1u^(uint32_t)k1*0x85EBCA6Bu^(uint32_t)k2*0xC2B2AE35u^(uint32_t)k3*0x27D4EB2Fu^(uint32_t)(s+1)*0x165667B1u;h^=h>>15;h*=0x2C1B3C6Du;int ix=(h^h>>13)&(SZ-1),*K=KEY[ix],mv=0;
 if(K[0]==k0&&K[1]==k1&&K[2]==k2&&K[3]==k3&&K[4]==k4){int v=VAL[ix],lo=v&15,hi=v>>4;if(lo>=need)return 1;if(hi<need)return 0;mv=BEST[ix];}
 int bm=0,r=lead(s,left,need,mv,&bm);if(late)return 0;
 if(K[0]==k0&&K[1]==k1&&K[2]==k2&&K[3]==k3&&K[4]==k4){int v=VAL[ix],lo=v&15,hi=v>>4;if(r){if(need>lo)lo=need;}else if(need-1<hi)hi=need-1;VAL[ix]=hi<<4|lo;}else{K[0]=k0;K[1]=k1;K[2]=k2;K[3]=k3;K[4]=k4;VAL[ix]=r?left<<4|need:(need-1)<<4;BEST[ix]=0;}if(bm)BEST[ix]=bm;return r;}
static int lead(int s,int left,int need,int mv,int*bm){int o=s*4,ns=!(s&1),L[14],n=0,p1=((s+1)&3)*4,p2=((s+2)&3)*4,p3=((s+3)&3)*4;
 for(int u=0;u<4;u++){int own=H[o+u];if(!own)continue;int pm=H[p2+u],a=H[p1+u],b=H[p3+u],hi=hib(AL[u]),top1=hib(own);for(int m=own;m;){int r=hib(m);m&=~(1<<r);int ab=AL[u]>>(r+1);if(ab&&(own>>(r+1)&(ab&-ab)))continue;int c=u*13+r,v;
  if(c+1==mv)v=990;else if(u==TR)v=r==hi?60:pm>>hi&1?50:10;else{if(r==hi)v=80;else if(pm>>hi&1)v=r==top1?50:70;else if(TR<4&&!pm&&H[p2+TR])v=70;else v=30+pop(own)*2;if(TR<4&&((!a&&H[p1+TR])||(!b&&H[p3+TR])))v-=40;if(r>8&&r!=hi&&!(pm>>hi&1))v-=5;}
  int x=(v+50)<<6|c,j=n++-1;while(j>=0&&L[j]<x){L[j+1]=L[j];j--;}L[j+1]=x;}}
 for(int i=0;i<n;i++){int c=L[i]&63,u=c/13,r=c%13;H[o+u]^=1<<r;int v=foll((s+1)&3,1,u,s,u,r,left,need,c,-1,-1);H[o+u]^=1<<r;if(v==ns){*bm=c+1;return v;}}return !ns;}
static inline void clr(int c){if(c>=0)AL[c/13]&=~(1<<c%13);}
static int end_(int s,int cu,int r,int w,int left,int need,int c0,int c1,int c2){int o=s*4+cu,a=AL[0],b=AL[1],c=AL[2],d=AL[3];H[o]^=1<<r;AL[cu]&=~(1<<r);clr(c0);clr(c1);clr(c2);int x=top(w,left-1,need-(w&1?0:1));AL[0]=a;AL[1]=b;AL[2]=c;AL[3]=d;H[o]^=1<<r;return x;}
static int go(int s,int k,int u,int cu,int r,int w,int wu,int wr,int left,int need,int c0,int c1,int c2){if(k==3)return end_(s,cu,r,w,left,need,c0,c1,c2);int o=s*4+cu,c=cu*13+r;H[o]^=1<<r;int x=foll((s+1)&3,k+1,u,w,wu,wr,left,need,c0,k==1?c:c1,k==2?c:c2);H[o]^=1<<r;return x;}
#define TRY(cu,r,w,wu,wr) {int x=go(s,k,u,cu,r,w,wu,wr,left,need,c0,c1,c2);if(x==ns)return x;}
static inline int dup(int u,int own,int set,int bit){int be=AL[u]&(bit-1);if(!be)return 0;int hb=1<<hib(be);return (own&hb)&&(hb&set);}
static int foll(int s,int k,int u,int w,int wu,int wr,int left,int need,int c0,int c1,int c2){int o=s*4,ns=!(s&1),f=H[o+u],mate=((w-s)&1)==0;
 if(f){int beat=wu==u?f>>(wr+1)<<(wr+1):0,lows=f&~beat;
  if(k==3){if(beat&&(!mate||!lows)){int x=end_(s,u,low(beat),s,left,need,c0,c1,c2);if(x==ns||!lows)return x;return end_(s,u,low(lows),w,left,need,c0,c1,c2);}int x=end_(s,u,low(lows),w,left,need,c0,c1,c2);if(x==ns||!beat)return x;return end_(s,u,low(beat),s,left,need,c0,c1,c2);}
  int tl=!beat||mate||k==1;if(tl&&lows)TRY(u,low(lows),w,wu,wr)
  for(int m=beat;m;){int bit=m&-m,r=low(bit);m&=~bit;if(dup(u,f,beat,bit))continue;TRY(u,r,s,u,r)}
  if(!tl&&lows)TRY(u,low(lows),w,wu,wr)
  for(int m=lows&(lows-1);m;){int bit=m&-m,r=low(bit);m&=~bit;if(dup(u,f,lows,bit))continue;TRY(u,r,w,wu,wr)}
  return !ns;}
 int t=TR<4?H[o+TR]:0,ov=t?(wu==TR?t>>(wr+1)<<(wr+1):t):0,rf=ov&&!mate;
 if(rf){int r=low(ov);TRY(TR,r,s,TR,r)}
 for(int z=0;z<4;z++){if(z==TR||!H[o+z])continue;TRY(z,low(H[o+z]),w,wu,wr)}
 int i=0;for(int m=ov;m;i++){int bit=m&-m,r=low(bit);m&=~bit;if(!i&&rf)continue;if(dup(TR,ov,ov,bit))continue;TRY(TR,r,s,TR,r)}
 for(int z=0;z<4;z++){int m0=z==TR?t&~ov:H[o+z];if(!m0)continue;for(int m=z==TR?m0:m0&(m0-1);m;){int bit=m&-m,r=low(bit);m&=~bit;if(dup(z,m0,m0,bit))continue;TRY(z,r,w,wu,wr)}}
 return !ns;}
static int atLeast(int n,int s,int left,int need){if(need<=0)return 1;if(need>left)return 0;int*T=IN+16;for(int u=0;u<4;u++)AL[u]=H[u]|H[4+u]|H[8+u]|H[12+u];if(!n)return top(s,left,need);int w=0;for(int i=0;i<n;i++){int c=T[i*2+1],b=T[w*2+1];AL[c/13]|=1<<c%13;if(c/13==b/13?c>b:c/13==TR)w=i;}int ws=T[w*2],wc=T[w*2+1];
 if(n==4){for(int i=0;i<4;i++)clr(T[i*2+1]);return top(ws,left-1,need-(ws&1?0:1));}
 return foll(s,n,T[1]/13,ws,wc/13,wc%13,left,need,T[1],n>1?T[3]:-1,n>2?T[5]:-1);}
/* IN[0..15]=手牌位元，IN[16..]=這墩 (座位,牌) */
void begin(int trump){TR=trump;stampv=(stampv+1)&0xfffffff;nodes=0;late=0;}
int solve(int n,int s,int left,int guess,int most){for(int i=0;i<16;i++)H[i]=IN[i];cap=nodes+most;late=0;int lo=0,hi=left,g=guess<1?1:guess>left?left:guess;while(lo<hi){int y=atLeast(n,s,left,g);if(late)return -1;if(y){lo=g;g=lo+1;}else{hi=g-1;g=hi;}}return lo;}
/* ---- 照常理打完 ---- */
static uint32_t R=1;static inline float rnd(void){R^=R<<13;R^=R>>17;R^=R<<5;return (R>>8)*(1.0f/16777216.0f);}void reseed(uint32_t x){R=x?x:1;}
static int pick(int*h,int s,int n,int*ts,int*tc,int tr){int o=s*4;
 if(!n){int b=-1;float B=-1e9f;for(int u=0;u<4;u++){int m=h[o+u];if(!m)continue;int all=h[u]|h[4+u]|h[8+u]|h[12+u],t=hib(m),c=low(m),q=pop(m);float v=q+rnd()*3;if(t==hib(all)){v+=4;c=t;}else if(q>1&&(m>>(t-1)&1)){v+=1.5f;c=t;}if(u==tr)v-=1.5f;if(v>B){B=v;b=u*13+c;}}return b;}
 int u=tc[0]/13,m=h[o+u],w=0;for(int i=1;i<n;i++){int c=tc[i],b=tc[w];if(c/13==b/13?c>b:c/13==tr)w=i;}int wc=tc[w],mate=((ts[w]-s)&1)==0,last=n==3;
 if(m){if(wc/13!=u)return u*13+low(m);int r=wc%13,hi=m>>(r+1)<<(r+1);if(!hi||(last&&mate))return u*13+low(m);if(last)return u*13+low(hi);if(n==1){int all=h[u]|h[4+u]|h[8+u]|h[12+u],t=hib(hi);return u*13+(t==hib(all)&&rnd()<0.6f?t:low(m));}if(mate&&(r>=hib(hi)-1||r>9))return u*13+low(m);int t=hib(hi);while(t>r+1&&(m>>(t-1)&1))t--;return u*13+t;}
 if(tr<4&&!mate&&h[o+tr]){int q=h[o+tr],hi=wc/13==tr?q>>(wc%13+1)<<(wc%13+1):q;if(hi)return tr*13+low(hi);}
 int b=-1;float B=1e9f;for(int x=0;x<4;x++){int q=h[o+x];if(!q)continue;int k=pop(q);float v=low(q)+(x==tr?20:0)-k*0.6f+(k>1&&hib(q)>10?2:0);if(v<B){B=v;b=x*13+low(q);}}return b;}
/* 打完 times 次，回傳座位 0、2 每次的墩數（4 位元一格，最多 7 次） */
int sims(int n0,int s0,int left0,int tr,int times){int out=0;for(int k=0;k<times;k++){int h[16],ts[4],tc[4],n=n0,s=s0,left=left0,w,got=0;for(int i=0;i<16;i++)h[i]=IN[i];for(int i=0;i<n;i++){ts[i]=IN[16+i*2];tc[i]=IN[17+i*2];}
 for(;;){while(n<4){int c=pick(h,s,n,ts,tc,tr);h[s*4+c/13]&=~(1<<c%13);ts[n]=s;tc[n++]=c;s=(s+1)&3;}w=0;for(int i=1;i<4;i++){int c=tc[i],b=tc[w];if(c/13==b/13?c>b:c/13==tr)w=i;}s=ts[w];if(!(s&1))got++;n=0;if(--left<=0)break;}out|=got<<(k*4);}return out;}
