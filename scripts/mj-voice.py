# 產生 12 生肖語音（需要 sherpa-onnx、Kokoro multi-lang v1.1 與 SenseVoice 模型，在模型所在的資料夾執行，輸出到 out/）
import sherpa_onnx,numpy as np,json,os,subprocess,sys,soundfile as sf,re
from pypinyin import lazy_pinyin
d='kokoro-multi-lang-v1_1/'
t=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',dict_dir=d+'dict',lexicon=d+'lexicon-us-en.txt,'+d+'lexicon-zh.txt'),num_threads=2)))
a='sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/'
asr=sherpa_onnx.OfflineRecognizer.from_sense_voice(model=a+'model.int8.onnx',tokens=a+'tokens.txt',language='zh',use_itn=False,num_threads=2)
def hear(x,sr):
    x=np.concatenate([np.zeros(sr//4),x,np.zeros(sr//4)]).astype('float32')
    s=asr.create_stream();s.accept_waveform(sr,x);asr.decode_stream(s);return s.result.text
def py(s): return lazy_pinyin(re.sub(r'[^一-鿿]','',s))
def score(want,got):
    import difflib
    n=lambda l:[p.replace('zh','z').replace('ch','c').replace('sh','s').replace('ng','n') for p in l]
    w,g=n(py(want)),n(py(got));return difflib.SequenceMatcher(None,w,g).ratio() if g else 0
# sid, 半音, 語速
V=dict(rat=(41,3,1.15),ox=(68,-2,1.0),tiger=(88,-2,1.1),rabbit=(23,1.5,1.1),dragon=(101,-3.5,.95),snake=(47,0,.95),horse=(61,0,1.2),sheep=(43,1,1.0),monkey=(75,4,1.2),rooster=(40,2,1.15),dog=(65,2,1.1),pig=(85,-1.5,1.0))
K=['hi','chi','pon','kan','hu','zimo','hua','ting','lose','nice','hurry','sorry']
L=dict(
rat=['大家好，今天要賺飽飽！','吃！好吃！','碰！通通搬回家！','槓！囤起來！','胡啦！小錢變大錢！','自摸！發財啦！','補花！','聽牌囉！','啊！我的起司！','打得真好！','快一點嘛，時間就是金錢！','不好意思啦！'],
ox=['各位好，我慢慢打。','吃！','碰！','槓！穩穩的！','胡了！一步一腳印！','自摸！努力有回報！','補花。','我聽牌了。','唉，白忙一場。','打得不錯。','不急，但是請出牌。','歹勢，承讓了。'],
tiger=['老虎來了，小心一點！','吃掉！','碰！閃開！','槓！','胡了！通通給我拿來！','自摸！全部投降吧！','補花！','聽牌！怕了吧！','可惡！再來一局！','有兩下子！','快出牌！','認輸吧！'],
rabbit=['嗨！一起玩吧！','吃！紅蘿蔔！','碰碰！','槓！跳起來！','胡了胡了！好開心！','自摸！跳跳跳！','補花，好漂亮！','人家聽牌了！','嗚嗚，好難過。','你好厲害喔！','快點快點！','對不起嘛！'],
dragon=['本座駕到。','吃！','碰！','槓！飛龍在天！','胡了！天下歸我！','自摸！龍騰四海！','補花！','本座聽牌了。','竟敢贏本座！','有前途。','還不出牌？','承讓。'],
snake=['呵呵，等你們很久了。','吃，我的了。','碰！','槓，嚇到了嗎？','胡了，別想逃。','自摸，真美妙。','補花，真香。','我聽牌了，小心喔。','真是討厭。','不錯嘛。','慢慢想，我等你。','呵呵，謝謝招待。'],
horse=['出發！馬到成功！','吃！','碰！衝啊！','槓！全速前進！','胡了！馬到成功！','自摸！一馬當先！','補花！','聽牌！準備衝刺！','哎呀，馬失前蹄！','好球！','快快快！衝啊！','先走一步！'],
sheep=['大家好，請多多指教。','我要吃。','碰，不好意思。','槓！','胡了，三羊開泰！','自摸！喜氣洋洋！','補花！','我好像聽牌了。','好可惜喔。','好棒喔！','可以出牌了嗎？','真的很抱歉。'],
monkey=['嘿嘿，俺來也！','吃！香蕉給我！','碰！嘿嘿！','槓！翻個跟斗！','胡啦！哈哈哈！','自摸！俺最厲害！','補花！','聽牌啦，猜猜聽什麼！','哇！怎麼這樣！','厲害厲害！','快點啦，急死猴子了！','嘿嘿，拿來吧！'],
rooster=['早安！起床打麻將囉！','吃！','碰！看我的！','槓！站起來！','胡了！一鳴驚人！','自摸！金雞報喜！','補花！','注意！我聽牌了！','太丟臉了！','漂亮！','天都亮了，快出牌！','這就是實力！'],
dog=['汪！我來陪你們玩！','吃！好香！','碰！汪汪！','槓！我咬住了！','胡了！旺旺旺！','自摸！旺到爆！','補花！','我聞到了，聽牌！','嗚，沒有骨頭了。','好厲害，給你拍拍手！','快丟牌給我！','還是好朋友喔！'],
pig=['吃飽了，來打牌吧。','吃！我最愛吃！','碰！','槓！吃到飽！','胡了！豬事大吉！','自摸！吃大餐囉！','補花！','我聽牌了，等開飯！','肚子又餓了。','讚喔！','再不打我要睡著了。','謝謝請客！'])
N='一二三四五六七八九'
T=[c+'萬' for c in N]+[c+'筒' for c in N]+[c+'條' for c in N]+['東風','南風','西風','北風','紅中','發財','白板']
T=[x if i<31 else x for i,x in enumerate(T)]
def trim(x,sr):
    w=sr//100;e=np.array([np.abs(x[i:i+w]).max() for i in range(0,len(x)-w,w)]);k=np.where(e>.02)[0]
    if not len(k): return x
    return x[max(0,k[0]*w-w*2):min(len(x),(k[-1]+4)*w)]
def synth(txt,sid,speed):
    best=None
    for i,(s,tx) in enumerate([(speed,txt),(speed*.9,txt),(speed*.8,txt),(speed*.9,txt.replace('！','。')),(speed*.75,'，'+txt)]):
        r=t.generate(tx,sid=sid,speed=s);x=trim(np.array(r.samples),r.sample_rate);g=hear(x,r.sample_rate);q=score(txt,g)
        if best is None or q>best[0]+.01: best=(q,x,r.sample_rate,g)
        if q>=.99: break
    return best
FX=dict(dragon='aecho=0.8:0.7:45|90:0.25|0.15',sheep='vibrato=f=7:d=0.25')
def finish(x,sr,ch):
    semi=V[ch][1];p=2**(semi/12);sf.write('/tmp/v.wav',x,sr)
    f=f'asetrate={int(sr*p)},aresample=24000,atempo={1/p:.4f},'+(FX[ch]+',' if ch in FX else '')+'acompressor=threshold=-18dB:ratio=3:makeup=4dB'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/v.wav','-af',f,'-ac','1','-ar','24000','/tmp/w.wav'],check=True)
    y,_=sf.read('/tmp/w.wav');y=trim(y,24000);y=y/np.abs(y).max()*.85
    n=240;y[:n]*=np.linspace(0,1,n);y[-n:]*=np.linspace(1,0,n);return y
os.makedirs('out',exist_ok=True);meta=json.load(open('out/voice.json')) if os.path.exists('out/voice.json') else {}
bad=[]
for ch in (sys.argv[1:] or V):
    sid,_,sp=V[ch];buf=[];off={};pos=0
    for k,txt in list(zip(K,L[ch]))+[(f't{i}',x+'！') for i,x in enumerate(T)]:
        q,x,sr,g=synth(txt,sid,sp*(1.1 if k[0]=='t' and k!='ting' else 1));y=finish(x,sr,ch)
        if q<.8: bad.append((ch,k,txt,g,round(q,2)))
        off[k]=[round(pos/24000,3),round(len(y)/24000,3)];buf+=[y,np.zeros(4800)];pos+=len(y)+4800
    sf.write('/tmp/s.wav',np.concatenate(buf),24000)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/s.wav','-c:a','libmp3lame','-b:a','40k',f'out/{ch}.mp3'],check=True)
    meta[ch]=off;json.dump(meta,open('out/voice.json','w'),separators=(',',':'));print(ch,round(pos/24000,1),'s',{k:v[1] for k,v in off.items() if k in K},flush=True)
json.dump(bad,open('bad.json','w'),ensure_ascii=False);print(*bad,sep='\n');print('DONE')
