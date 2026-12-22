import sys,json
from PIL import Image,ImageDraw
d,who=sys.argv[1],sys.argv[2];C={'goat':[['legBf','legFf','tail','body0','legBn','legFn','horns','head_idle'],['legBf','legFf','tail','body1','legBn','legFn','horns','head_blink'],['legBf','legFf','tail','body2','legBn','legFn','horns','head_chew'],['legBf','legFf','tail','body0','legBn','legFn','horns','head_burp'],['legBf','legFf','tail','body0','legBn','legFn','iron','head_strain'],['legBf','legFf','tail','body0','legBn','legFn','horns','head_shock']],
'man':[['legF','legN','torso0','armF_idle','head_idle','armN_idle'],['armF_low','legF','legN','torso0','head_blink','armN_low'],['armF_low','legF','legN','torso1','head_open','armN_low'],['armF_idle','legF','legN','torso0','head_happy','armN_idle'],['armF_low','legF','legN','torso0','head_shock','armN_low']]}[who]
px=json.load(open(f'{d}/{who}.json'))['px'];o=Image.new('RGB',(px*3,px*2),(35,81,97))
for i,L in enumerate(C):
    for n in L:
        im=Image.open(f'{d}/{who}_{n}.png').convert('RGBA');o.paste(im,(i%3*px,i//3*px),im)
o.save(f'{d}/{who}-sheet.jpg',quality=88)
