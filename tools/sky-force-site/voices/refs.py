import librosa,soundfile as sf,numpy as np
a,_=librosa.load('cb/default_voice.wav',sr=24000);f0=lambda x:np.nanmedian(librosa.pyin(x,fmin=60,fmax=400,sr=24000)[0]);print('default',len(a)/24000,'s f0',f0(a))
for n,k in(('lo',.86),('mid',.94),('hi',1.08),('top',1.16)):
    # slower and deeper, or faster and higher: a different throat, then the speed is put back
    b=librosa.resample(a,orig_sr=24000,target_sr=24000/k);b=librosa.effects.time_stretch(b,rate=1/k);sf.write(f'ref_{n}.wav',b,24000);print(n,f0(b))
