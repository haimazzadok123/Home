import re
from phonikud_onnx import Phonikud
nk=Phonikud('nik.onnx')
# words the diacritics model gets wrong, or call signs written as digits
FIX=[('כידון 1','כידון אֶחָד'),('ענק 1','עֲנָק אֶחָד'),('זיק 1','זִיק אֶחָד'),('מפעיל 1','מַפְעִיל אֶחָד'),('צפע 1','צֶפַע אֶחָד'),('רפאים 1','רְפָאִים אֶחָד'),('מכ״ם','מכם'),('המכ״ם','המכם'),('מכ״מים','מכמים'),('כטב״מים','כטבמים'),('הכטב״ם','הכטבם'),('נ״מ','נון מם'),('ג׳יפים',"ג'יפים"),('ג׳יפ',"ג'יפ"),('הנ״מ','הנון מם')]
OWN={'מכם':'מָכָּם','המכם':'הַמָּכָּם','מכמים':'מָכָּמִים','הכטבם':'הַכַּטְבָּם','כטבמים':'כַּטְבָּמִים','נון':'נוּן','מם':'מֵם','רות':'רוּת'}
def nq(t):
    for a,b in FIX:t=t.replace(a,b)
    o=[]
    for w in nk.add_diacritics(t.translate({c:None for c in range(0x591,0x5c8)}) if False else t).split(' '):
        w=re.sub('[^\u05b0-\u05bc\u05c1\u05c2\u05c7\u05d0-\u05ea.,!?:\'-]','',w);b=re.sub('[\u05b0-\u05c7]','',w);m=re.match('^(.*?)([.,!?:]*)$',b);o.append(OWN[m[1]]+m[2] if m[1] in OWN else w)
    return ' '.join(o)
