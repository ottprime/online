// @ts-nocheck
import React from 'react'
export function Space(){
 const ref=React.useRef(null)
 React.useEffect(()=>{
 const cv=ref.current
 const ctx=cv.getContext('2d'),tau=Math.PI*2
function paint(){
 const W=cv.clientWidth,H=cv.clientHeight,m=W<=720,d=Math.min(devicePixelRatio,1.6),c=ctx
 if(!W||!H)return
 cv.width=W*d;cv.height=H*d;c.scale(d,d)
 let seed=3784;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function glow(x,y,r,colors){let g=c.createRadialGradient(x,y,0,x,y,r);colors.forEach(([a,b])=>g.addColorStop(a,b));c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
 function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
 const X=m?W*.5:W*.774,Y=m?252:H*.49,R=m?109:Math.min(W*.209,H*.351)
 c.fillStyle='#03091b';c.fillRect(0,0,W,H)
 glow(X,Y,W*.76,[[0,'#1c518f'],[.46,'#0c2857'],[1,'#03091b00']])
 for(let i=0;i<W*H/470;i++){let x=rand()*W,y=rand()*H,r=rand()**5;dot(x,y,.23+r*.96,'rgba(215,237,255,'+(.14+rand()*.65)+')');if(r>.976)glow(x,y,6,[[0,'#c7e6ff88'],[1,'#84cbff00']])}
 let rise=true,r=rise?Math.max(W*1.08,740):R,x=rise?W/2:X,y=rise?H*.54+r:Y
 glow(x,y,r+(rise?150:r*.37),[[0,'#4289f5'],[r/(r+(rise?150:r*.37)),'#63beff'],[1,'#004bec00']])
 c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip()
 c.fillStyle='#061331';c.fillRect(0,0,W,H)
 let g=c.createRadialGradient(x-r*.32,y-r*.35,0,x-r*.32,y-r*.35,r*1.35);['#8ad6ff','#368cca','#194985','#0a1a42','#02071e'].forEach((col,i)=>g.addColorStop(i/4,col));c.fillStyle=g;c.fillRect(0,0,W,H)
 c.save();c.translate(x,y);c.rotate(rise?0:-.35)
 for(let i=0;i<850;i++){let v=rise?-r+rand()*H*.35:(rand()*2-1)*r,a=rand();c.beginPath();c.moveTo(-r,v);for(let j=-1;j<=1.05;j+=.045)c.lineTo(j*r,v+r*(.085*(1-j*j)+.01*Math.sin(j*12+v*.08)+.005*Math.sin(j*28+v*.03)+rand()*.004));c.strokeStyle=i%3?'rgba(181,231,255,'+a*.14+')':'rgba(2,25,76,'+a*.28+')';c.lineWidth=.25+rand()*1.7;c.stroke()}c.restore()
 glow(x+r*.51,y+r*.48,r*1.47,[[0,'#01051aff'],[.56,'#020720ee'],[.87,'#03123655'],[1,'#05285400']])
 if(rise){let shade=c.createLinearGradient(0,y-r,0,H);shade.addColorStop(0,'#0a285b88');shade.addColorStop(.8,'#02081aff');c.fillStyle=shade;c.fillRect(0,0,W,H)}
 c.restore()
 const a=rise?-Math.PI/2:-2.28,u=x+r*Math.cos(a),v=y+r*Math.sin(a)
 glow(u,v,rise?135:r*.37,[[0,'#fff'],[.08,'#fff1c7'],[.28,'#ffb65185'],[1,'#ffaf3900']])

}

let timer
const watch=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(paint,90)});watch.observe(cv)
paint()

 return ()=>{clearTimeout(timer);watch.disconnect()}
 },[])
 return <canvas aria-hidden="true" ref={ref} className="hz-stars"/>
}
