"""每張牌的 DD 損失：python3 loss.py a.jsonl [b.jsonl ...]（同一批牌）。用 DDS 逐張計算出牌前後的墩數差"""
import json,sys,math
from endplay.types import Deal,Player,Denom,Card
from endplay.dds import analyse_all_plays
R='23456789TJQKA';S='CDHS';DN=[Denom.clubs,Denom.diamonds,Denom.hearts,Denom.spades,Denom.nt];P=[Player.north,Player.east,Player.south,Player.west]
pb=lambda h:'.'.join(''.join(R[c%13] for c in sorted(h,reverse=True) if c//13==u) for u in (3,2,1,0))
def losses(f):
    D=[json.loads(l) for l in open(f)];out=[]
    for i in range(0,len(D),20):
        B=D[i:i+20];ds=[]
        for x in B:
            d=Deal('N:'+' '.join(pb(h) for h in x['h']));d.trump=DN[x['c']['st']];d.first=P[(x['c']['by']+1)%4];ds.append(d)
        for x,sol in zip(B,analyse_all_plays(ds,[[Card(S[c//13]+R[c%13]) for c in x['cards']] for x in B])):
            t=list(sol);own={c:s for s,h in enumerate(x['h']) for c in h};k=x['c']['by']&1;r={'decl':0,'lead':0,'def':0}
            for j,c in enumerate(x['cards'][:len(t)-1]):
                dl=t[j+1]-t[j]
                if own[c]&1==k:r['decl']+=max(0,-dl)
                else:r['lead' if j==0 else 'def']+=max(0,dl)
            r['made']=x['made']>=x['c']['lv']+6;out.append(r)
    return out
def st(v):
    n=len(v);m=sum(v)/n;s=math.sqrt(sum((a-m)**2 for a in v)/n);return m,1.96*s/math.sqrt(n)
L=[losses(f) for f in sys.argv[1:]]
for f,l in zip(sys.argv[1:],L):
    print(f,len(l),' '.join('%s %.3f±%.3f'%(k,*st([x[k] for x in l])) for k in('decl','lead','def')),'made %.3f'%(sum(x['made'] for x in l)/len(l)))
    if l is not L[0]:print('   與第一個的配對差',' '.join('%s %+.3f±%.3f'%(k,*st([b[k]-a[k] for a,b in zip(L[0],l)])) for k in('decl','lead','def')))
