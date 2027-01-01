"""컷신 초상 시트(투명 PNG, 한 줄에 여러 포즈) → assets/portraits/<이름>_<번호>.webp
   사용: python3 portrait_cut.py <시트폴더>"""
import sys,os
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
N=dict(uchi=4,gildong=3,janggeum=3,suil=3,mooyoung=2,seolran=2)
CUT=dict(uchi=[(170,525),(185,565),(203,592),(226,627),(238,660),(238,712),(233,790)])   # 1·2번 포즈 소매가 닿은 경계(2배 좌표, 원점 420,300)
src=sys.argv[1]; out=os.path.join(os.path.dirname(__file__),'..','assets','portraits'); os.makedirs(out,exist_ok=True)
for n,k in N.items():
    im=Image.open(f'{src}/{n}.png').convert('RGBA'); a=np.array(im)
    sep=Image.new('L',im.size,0)
    if n in CUT: ImageDraw.Draw(sep).line([(420+x/2,300+y/2) for x,y in CUT[n]],fill=255,width=2)
    sep=np.array(sep)>0
    lab,m=nd.label(nd.binary_erosion((a[...,3]>200)&~sep,iterations=2)); sz=nd.sum(np.ones_like(lab),lab,range(1,m+1)); big=np.argsort(sz)[::-1][:k]+1
    cx=[nd.center_of_mass(lab==b)[1] for b in big]; order=[b for _,b in sorted(zip(cx,big))]
    near=nd.distance_transform_edt(~np.isin(lab,order),return_distances=True,return_indices=True)[1]
    own=lab[near[0],near[1]]                                     # 연기·테두리 같은 옅은 화소는 가까운 몸에 붙인다
    for i,b in enumerate(order):
        c=a.copy(); c[own!=b]=0; p=Image.fromarray(c); p=p.crop(p.getchannel('A').point(lambda v:255*(v>12)).getbbox())
        p=p.resize((round(p.width*680/p.height),680),Image.LANCZOS); p.save(f'{out}/{n}_{i}.webp',quality=84,method=6); print(n,i,p.size,os.path.getsize(f'{out}/{n}_{i}.webp')//1024,'KB')
