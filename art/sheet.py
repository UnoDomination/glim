import sys; from jelly import *; from PIL import Image, ImageDraw
d="sheets"; S=4; pal,stage=sys.argv[1],sys.argv[2]
z=np.load(f"{d}/glim_{pal}_{stage}.npz"); e=np.load(f"{d}/egg_{pal}.npz"); bgs=[np.load(f"{d}/scene_{n}.npz")[n] for n in ("dawn","day","dusk","night")]
rows=[(k,z[k]) for k in z.files]+[(k,e[k]) for k in e.files]; C=6
out=Image.new("RGB",(60+C*(W*S+4),len(rows)*(H*S+4)),(40,40,40)); dr=ImageDraw.Draw(out)
for r,(k,f) in enumerate(rows):
    dr.text((2,r*(H*S+4)+24),k,fill="white")
    for c in range(C):
        i=int((c+.5)*len(f)/C); b=Image.fromarray(bgs[r%4][(i*3)%150],"RGBA"); b.alpha_composite(Image.fromarray(f[i],"RGBA")); out.paste(b.convert("RGB").resize((W*S,H*S),0),(60+c*(W*S+4),r*(H*S+4)))
out.save("sheet.png")
