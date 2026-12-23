"""驗收牌組的正解：python3 accept.py dd <種子組json(每行四家牌)> <輸出>；python3 accept.py slam <輸入(每行兩手牌與候選花色)> <輸出>。需要 pip install endplay"""
import json,sys,random
from endplay.types import Deal,Player,Denom
from endplay.dds import calc_all_tables
R='23456789TJQKA';DN=[Denom.clubs,Denom.diamonds,Denom.hearts,Denom.spades,Denom.nt];P=[Player.north,Player.east,Player.south,Player.west]
pb=lambda h:'.'.join(''.join(R[c%13] for c in sorted(h,reverse=True) if c//13==u) for u in (3,2,1,0));mk=lambda x:Deal('N:'+' '.join(map(pb,x)))
_,mode,inp,out=sys.argv;L=[json.loads(l) for l in open(inp)];f=open(out,'w');random.seed(5)
if mode=='dd':
    for i in range(0,len(L),32):
        for h,t in zip(L[i:i+32],calc_all_tables([mk(x) for x in L[i:i+32]])):f.write(json.dumps([h,[[t[s,p] for p in P] for s in DN]])+'\n')
else:
    c=[0,0]
    for x in L: # {"n":[...],"s":[...],"st":[花色...]}：另外兩家重發 50 次，看做成 12 墩的比例
        rest=[q for q in range(52) if q not in x['n'] and q not in x['s']];B=[]
        for _ in range(50):random.shuffle(rest);B.append([x['n'],rest[:13],x['s'],rest[13:]])
        ex=[d for k,d in enumerate(DN) if k not in x['st']];best=0
        T=[]
        for i in range(0,50,25):T+=list(calc_all_tables([mk(b) for b in B[i:i+25]],ex))
        for k in x['st']:best=max(best,sum(max(t[DN[k],P[0]],t[DN[k],P[2]])>11 for t in T)/50)
        if best>=.6 or best<=.4:
            q=0 if best>=.6 else 1
            if c[q]<400:c[q]+=1;f.write(json.dumps({**x,'p':best})+'\n');f.flush()
        if min(c)>=400:break
