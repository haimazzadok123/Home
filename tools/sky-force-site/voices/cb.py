import numpy as np,onnxruntime as ort,librosa,soundfile as sf,sys,time
from tokenizers import Tokenizer
so=ort.SessionOptions();import os;so.intra_op_num_threads=int(os.environ.get('TH','4'))
S=lambda n:ort.InferenceSession('cb/onnx/'+n,so)
tok=Tokenizer.from_file('cb/tokenizer.json');enc=emb=lm=dec=None
def load():
    global enc,emb,lm,dec
    enc,emb,lm,dec=S('speech_encoder.onnx'),S('embed_tokens.onnx'),S('language_model_q4.onnx'),S('conditional_decoder.onnx')
def voice(p):
    a,_=librosa.load(p,sr=24000);return enc.run(None,{'audio_values':a[None].astype(np.float32)})
def say(text,vo,ex=.5,temp=.7,seed=0,mx=260,minp=.05,topp=.95):
    rng=np.random.default_rng(seed);ids=np.array([tok.encode('[he]'+text).ids],dtype=np.int64);pos=np.where(ids>=6561,0,np.arange(ids.shape[1])[None]-1).astype(np.int64);cond,pt,xv,pf=vo
    gen=[6561];past={f'past_key_values.{l}.{k}':np.zeros((1,16,0,64),np.float32) for l in range(30) for k in('key','value')};inp={'input_ids':ids,'position_ids':pos,'exaggeration':np.array([ex],np.float32)};mask=None;keys=list(past)
    for i in range(mx):
        e=emb.run(None,inp)[0]
        if i==0:e=np.concatenate((cond,e),1);mask=np.ones((1,e.shape[1]),np.int64)
        o=lm.run(None,{'inputs_embeds':e,'attention_mask':mask,**past});lg=o[0][0,-1].astype(np.float64)
        u=np.array(sorted(set(gen)));lg[u]=np.where(lg[u]<0,lg[u]*1.3,lg[u]/1.3);p=np.exp((lg-lg.max())/temp);p/=p.sum();p[p<minp*p.max()]=0;od=np.argsort(-p);c=np.cumsum(p[od]);p[od[np.searchsorted(c,topp*c[-1])+1:]]=0;p/=p.sum();t=int(rng.choice(len(p),p=p));gen.append(t)
        if t==6562:break
        inp={'input_ids':np.array([[t]]),'position_ids':np.array([[i+1]]),'exaggeration':inp['exaggeration']};mask=np.concatenate([mask,np.ones((1,1),np.int64)],1);past=dict(zip(keys,o[1:]))
    st=[x for x in gen[1:] if x<6561];w=dec.run(None,{'speech_tokens':np.concatenate([pt,np.array([st],dtype=np.int64)],1),'speaker_embeddings':xv,'speaker_features':pf})[0].squeeze();return w,gen[-1]==6562
