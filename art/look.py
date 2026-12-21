from jelly import *; from PIL import Image
S=9; out=Image.new("RGB",(W*S*2+10,(H*S+8)*5),(35,35,35)); n=0
for pal in PALETTES.values():
    for st,s in STAGES.items():
        if n>=10: break
        cv=blank(); cx=36; shadow(cv,cx,s["rx"],0,pal); antenna(cv,cx+.5,GROUND-1.75*s["ry"],s["ant"],1.2,pal); body(cv,[(cx,GROUND,s["rx"],s["ry"])],pal); im=shrink(cv); face(im,st,cx,GROUND,s["ry"],pal,mood=["open","happy","open"][n%3])
        a=to8(im); bg=Image.new("RGBA",(W,H),(10,12,34,255)); bg.alpha_composite(Image.fromarray(a,"RGBA")); out.paste(bg.convert("RGB").resize((W*S,H*S),0),((n%2)*(W*S+10),(n//2)*(H*S+8))); n+=1
out.save("look.png")
