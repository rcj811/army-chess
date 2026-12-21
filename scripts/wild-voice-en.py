# 產生 Hue Hustle（變色大戰英文版）的 12 位角色語音。需要 sherpa-onnx、kokoro-multi-lang-v1_0、sherpa-onnx-whisper-base.en
# 在模型所在的資料夾執行：python3 <本檔>，輸出到 out-en/（複製到 en/assets/wild/voice/）
import sherpa_onnx,numpy as np,json,os,subprocess,sys,soundfile as sf,re,difflib
d='kokoro-multi-lang-v1_0/'
t=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',dict_dir=d+'dict',lexicon=d+'lexicon-us-en.txt,'+d+'lexicon-zh.txt'),num_threads=2)))
a='sherpa-onnx-whisper-base.en/base.en-'
asr=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=a+'encoder.int8.onnx',decoder=a+'decoder.int8.onnx',tokens=a+'tokens.txt',num_threads=2)
def hear(x,sr):
    s=asr.create_stream();s.accept_waveform(sr,np.concatenate([np.zeros(sr//4),x,np.zeros(sr//2)]).astype('float32'));asr.decode_stream(s);return s.result.text
W={'two':'2','four':'4','one':'1'}
n=lambda s:''.join(W.get(w,w) for w in re.sub(r'[^a-z0-9 ]','',s.lower().replace('-',' ')).split())
def trim(x,sr):
    w=sr//100;e=np.array([np.abs(x[i:i+w]).max() for i in range(0,len(x)-w,w)]);k=np.where(e>.02)[0]
    return x if not len(k) else x[max(0,k[0]*w-w*2):min(len(x),(k[-1]+4)*w)]
# 聲音編號（每個角色一種英文聲音）、半音、語速
V=dict(phd=(9,0,1.05),master=(16,0,1.12),bachelor=(4,1,1.12),prof=(26,0,1.0),acad=(27,-2,.95),zhuang=(14,0,1.05),doctor=(21,0,1.05),lawyer=(22,0,1.08),sci=(18,1.5,1.15),astro=(2,0,1.0),scholar=(25,-2,.95),math=(15,1,1.12))
K=['one','skip','rev','plus','four','red','yellow','green','blue','win','got','chal','swap','hurt','hi','nice','hurry','sorry']
C=['Red!','Yellow!','Green!','Blue!']
L=dict(
phd=['Last card!','Skip that question!','Reverse the conclusion!','Plus two, further reading!','Plus four, rewrite your thesis!',*C,'I win, and I graduate!','You forgot to call it!','Show me the evidence!','Let us swap our data!','How long will this take to read!','Hello everyone, the doctor is in.','What a brilliant argument!','May we have a card, please?','Sorry, and thank you.'],
master=['Last card!','Skipping you!','Change of direction!','Plus two, good luck!','Plus four, we work late tonight!',*C,'I win, finally done!','Caught you, you did not call!','Is that really true?','Swap with me!','Another all nighter!','Hi everyone, grad student here.','You are too good!','Hurry up, I have a paper to write!','Sorry, sorry!'],
bachelor=['Only one card left!','Skipping you!','Turn it around!','Plus two, just for you!','Plus four, surprise!',*C,'I win, amazing!','Got you, you did not call!','I do not believe you!','Swap cards with me!','That is way too many!','Hi everyone, I just graduated!','Wow, that was great!','Quick, quick!','I am so sorry!'],
prof=['Attention, last card.','Please sit this one out.','Let us go back a page.','Plus two, for homework.','Plus four, the final report.',*C,'I win. Class is over!','You were not paying attention!','Are you quite sure?','Let us trade places.','That is a lot of homework.','Good morning, class.','Very good, extra credit!','Time is up, please.','Sorry, that was a hard one.'],
acad=['I have one card left.','Wait a moment, young one.','Let us look back.','Plus two, take your time.','Plus four, study them well.',*C,'I win, thank you all.','You forgot to call it.','Something is not right here.','Let us exchange ideas.','These are too heavy for me.','Good evening to you all.','The young are impressive!','No rush, think it over.','Much obliged.'],
zhuang=['Only one card remains!','Step aside!','Turn around!','Plus two, a gift from the king!','Plus four, by royal order!',*C,'I win, top of the class!','How dare you stay silent!','I smell a trick!','Hand over your cards!','This is an outrage!','Your champion is here!','What fine work!','Play your card at once!','You are too kind!'],
doctor=['Last card!','You need some rest.','Let us change direction.','Take two, twice a day.','Plus four, stay overnight.',*C,'I win, a full recovery!','You did not call, be careful.','I need another check up.','Let us swap for a while.','I need a break.','Hello, how are we feeling?','You are doing very well!','Next, please.','This will not hurt a bit.'],
lawyer=['Last card!','You have no right to speak!','Objection!','Plus two, sign here!','Plus four, case closed!',*C,'I win. The case is closed!','You stayed silent, and I have proof!','I object to that!','Let us make a deal!','I will appeal!','Order, order, everyone.','A very good point!','Answer the question, please!','Sorry, rules are rules.'],
sci=['Last card!','Skip this step!','Reverse reaction!','Plus two, for science!','Plus four, it is going to blow!',*C,'I win, the experiment worked!','I observed that you did not call!','That is not scientific!','Swap samples!','The experiment failed!','Hello, let us do some science!','That is amazing!','Quick, it is about to blow!','Sorry, it was an accident!'],
astro=['Last card, like a shooting star!','Skipping you!','The stars turn back!','Plus two, stars for you!','Plus four, a meteor shower!',*C,'I win, shining bright!','I saw that, you did not call!','Let me take a closer look!','Trade places!','I fell into a black hole!','Hello, the stars are lovely tonight.','You are dazzling!','The sun is almost up!','Oh, sorry about that!'],
scholar=['Only one card left.','One moment.','Turn back now.','Plus two, copy the book.','Plus four, learn it by heart.',*C,'I win, but learning never ends.','You forgot to call it, my friend.','Is that so?','A fair exchange.','I should have studied more.','Welcome, friends from far away.','You learn quickly!','Time is worth more than gold.','Do forgive me.'],
math=['Last card!','Cancel that term!','Flip the sign!','Plus two!','Plus four, correct!',*C,'I win, proof complete!','You did not call, wrong answer!','The odds are against that!','Substitute!','So many cards!','Hello, let us do some math!','That is perfect!','Calculation time is over!','Sorry, I worked it out.'])
def synth(txt,sid,sp):
    best=None
    for s,tx in [(sp,txt),(sp*.92,txt),(sp*.85,txt),(sp*.92,txt.replace('!','.')),(sp*.8,txt.replace('!','.'))]:
        r=t.generate(tx,sid=sid,speed=s);x=trim(np.array(r.samples),r.sample_rate);g=hear(x,r.sample_rate);q=difflib.SequenceMatcher(None,n(txt),n(g)).ratio()
        if best is None or q>best[0]+.01: best=(q,x,r.sample_rate,g)
        if q>=.97: break
    return best
def finish(x,sr,semi):
    p=2**(semi/12);sf.write('/tmp/ve.wav',x,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/ve.wav','-af',f'asetrate={int(sr*p)},aresample=24000,atempo={1/p:.4f},acompressor=threshold=-18dB:ratio=3:makeup=4dB','-ac','1','-ar','24000','/tmp/we.wav'],check=True)
    y,_=sf.read('/tmp/we.wav');y=trim(y,24000);y=y/np.abs(y).max()*.85;m=240;y[:m]*=np.linspace(0,1,m);y[-m:]*=np.linspace(1,0,m);return y
os.makedirs('out-en',exist_ok=True);bad=[]
meta=json.load(open('out-en/voice.json')) if os.path.exists('out-en/voice.json') else {}
for ch,(sid,semi,sp) in V.items():
    if sys.argv[1:] and ch not in sys.argv[1:]: continue   # 只重錄指定角色
    assert len(L[ch])==len(K),ch
    buf=[];off={};pos=0
    for k,txt in zip(K,L[ch]):
        q,x,sr,g=synth(txt,sid,sp);y=finish(x,sr,semi)
        if q<.85: bad.append((ch,k,txt,g,round(q,2)))
        off[k]=[round(pos/24000,3),round(len(y)/24000,3)];buf+=[y,np.zeros(4800)];pos+=len(y)+4800
    sf.write('/tmp/se.wav',np.concatenate(buf),24000)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/se.wav','-c:a','libmp3lame','-b:a','40k',f'out-en/{ch}.mp3'],check=True)
    meta[ch]=off;json.dump(meta,open('out-en/voice.json','w'),separators=(',',':'));print(ch,round(pos/24000,1),flush=True)
print(*bad,sep='\n');print('DONE')
