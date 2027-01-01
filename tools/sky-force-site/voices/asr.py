from faster_whisper import WhisperModel
import re,time,librosa
W=WhisperModel('wh',device='cpu',compute_type='int8',cpu_threads=4)
def hear(p):
    s,_=W.transcribe(librosa.load(p,sr=16000)[0] if isinstance(p,str) else p,language='he',beam_size=1);return ' '.join(x.text for x in s).strip()
nz=lambda t:re.sub('[^א-ת0-9 ]','',t.replace('״','').replace('׳','')).split()
def cer(a,b):
    a,b=''.join(nz(a)),''.join(nz(b));d=list(range(len(b)+1))
    for i,x in enumerate(a):
        p=d[:];d[0]=i+1
        for j,y in enumerate(b):d[j+1]=min(p[j+1]+1,d[j]+1,p[j]+(x!=y))
    return d[-1]/max(1,len(a))
