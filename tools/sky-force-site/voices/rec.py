import cb,asr,nk,json,sys,os,soundfile as sf,librosa,numpy as np
k,n=int(sys.argv[1]),int(sys.argv[2]);L=json.load(open('lines.json'));cb.load();REF={'c':'ref_lo.wav','m':'cb/default_voice.wav','p':'ref_top.wav','w0':'ref_mid.wav','w1':'ref_hi.wav'};V={}
num=lambda t:t.replace(' 1,',' אחד,').replace(' 1 ',' אחד ')
hush=lambda a:librosa.effects.trim(a,top_db=34,frame_length=1024,hop_length=256)[0]
for i,x in enumerate(L):
    out='raw/'+x['f'].split('/')[1][:-4]
    if i%n!=k or os.path.exists(out+'.json'):continue
    r=REF[x['v']+str(sum(map(ord,x['t']))%2) if x['v']=='w' else x['v']];v=V.setdefault(r,None) or cb.voice(r);V[r]=v;best=None
    hot='!' in x['t'];t=nk.nq(x['t'])
    for s in range(6):
        w,ok=cb.say(t,v,.7 if hot else .5,seed=s*7+i,mx=300,temp=.7 if s<3 else .5);w=hush(w)
        if len(w)<2400:continue
        h=asr.hear(librosa.resample(w,orig_sr=24000,target_sr=16000));d=len(w)/24000/len(x['t']);e=asr.cer(num(x['t']).replace('מכ״ם','מכם'),h)+(0 if ok else .5)+(0 if .035<d<.17 else .3)
        if best is None or e<best[0]:best=(e,w,h)
        if e<=.06:break
    sf.write(out+'.wav',best[1],24000);json.dump({'t':x['t'],'e':round(best[0],2),'h':best[2],'s':len(best[1])/24000},open(out+'.json','w'),ensure_ascii=False)
