'use strict';

// Ribbon geometry is in the plane of a 400 × 600 card. Each station gives the
// two woven edges and the amount of light on the face at that turn of the silk.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('wrapped')) return;
  const gift = document.querySelector('#gift');
  const stack = gift.querySelector('.bundle');
  const ties = gift.querySelector('.bindings');
  const button = gift.querySelector('#untie');
  const silk = gift.querySelector('#silk');
  const ctx = silk.getContext('2d', {willReadFrequently:true});
  if (!ctx || !allCards.length) {
    root.classList.remove('wrapped');
    return;
  }

  const mix = (a, b, t) => a + (b - a) * t;
  const unit = x => Math.min(1, Math.max(0, x));
  const smooth = (a,b,x) => {
    const t = unit((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const sin = t => Math.sin(Math.PI * unit(t));
  const sample = (a, b, c, d, t) =>
    b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)));

  // A folded strip has two independently curved hems. Interpolate along both
  // so the specular highlights and fine woven lines stay attached as it opens.
  let moving = false, restingPixels;
  function ribbon(stations, {fan = false, shadow = 8, fold = false, seam = true} = {}) {
    const rows = [];
    const last = stations.length - 1;
    for (let i = 0; i < last; i++) {
      const a = stations[Math.max(0,i-1)], b = stations[i];
      const c = stations[i+1], d = stations[Math.min(last,i+2)];
      const count = Math.max(4, Math.ceil(Math.hypot(b[0]-c[0], b[1]-c[1]) / (moving ? 7 : 2.5)));
      for (let j = 0; j < count; j++) rows.push(b.map((v,k) => sample(a[k],v,c[k],d[k],j/count)));
    }
    rows.push(stations[last]);
    const path = new Path2D();
    for (const row of rows) path.lineTo(row[0],row[1]);
    if (fan) {
      const a = rows.at(-1), b = rows.at(-3);
      const dx = a[0]+a[2]-b[0]-b[2], dy = a[1]+a[3]-b[1]-b[3];
      const ratio = .34 * Math.hypot(a[0]-a[2],a[1]-a[3]) / Math.max(.1,Math.hypot(dx,dy));
      path.lineTo((a[0]+a[2])/2 - dx*ratio,(a[1]+a[3])/2 - dy*ratio);
    }
    for (let i=rows.length-1; i>=0; --i) path.lineTo(rows[i][2],rows[i][3]);
    path.closePath();
    ctx.save();
    if (shadow) {
      const px = silk.width / (moving ? 1200 : 640);
      ctx.shadowColor = 'rgba(46,6,6,.43)';
      ctx.shadowBlur = shadow * px;
      ctx.shadowOffsetY = shadow * .56 * px;
      ctx.shadowOffsetX = shadow * .18 * px;
    }
    ctx.fillStyle = '#b60820';
    ctx.fill(path);
    ctx.restore();
    ctx.save();
    ctx.clip(path);
    // Lay short sections across the cloth, with a dark roll at each hem.
    for (let i=1;i<rows.length;i++) {
      const a=rows[i-1], b=rows[i];
      const k=mix(a[4],b[4],.5);
      const tone = value => {
        const v = Math.max(0,k*value);
        return 'rgb(' + Math.round(Math.min(250,61+188*v)) + ',' +
          Math.round(1+12*v+111*Math.max(0,v-.78)) + ',' +
          Math.round(14+26*v+86*Math.max(0,v-.81)) + ')';
      };
      const grad=ctx.createLinearGradient(a[0],a[1],a[2],a[3]);
      for (const [pos,gain] of (fold ? creased : plain)) grad.addColorStop(pos,tone(gain));
      ctx.beginPath();
      ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(b[2],b[3]);ctx.lineTo(a[2],a[3]);
      ctx.closePath();
      ctx.strokeStyle=grad;ctx.fillStyle=grad;
      ctx.lineWidth=1.25;
      ctx.stroke();ctx.fill();
    }
    // A fine woven selvedge and lengthwise sheen, both following the curve.
    function thread(t, color, width) {
      ctx.beginPath();
      for(const [x,y,u,v] of rows) ctx.lineTo(mix(x,u,t),mix(y,v,t));
      ctx.strokeStyle=color; ctx.lineWidth=width;ctx.stroke();
    }
    if(!moving) for(let i=1;i<35;i++) thread(i/35,i%2 ? '#ffedd915' : '#42011b15',.52);
    if(seam) for(const t of [.039,.961]) {
      thread(t,'#61031f7a',1.9);
      thread(t,'#ffc7a9b0',.68);
    }
    ctx.restore();
  }

  const plain=[[0,.56],[.03,.98],[.08,1.09],[.22,1.025],[.48,.968],[.81,1.025],[.94,1.1],[1,.62]];
  const creased=[[0,.5],[.045,1],[.12,1.12],[.27,.92],[.42,.66],[.53,.87],[.68,1.1],[.86,.84],[.97,.99],[1,.54]];

  // Peel from the knot towards each edge. The free end rolls up and over the edge.
  function band(length, angle, peel, vertical) {
    ctx.save();
    ctx.rotate(angle);
    const start = (length + 42) * peel;
    const height = sin(peel) * 60;
    const lengthLeft = length - start;
    if (lengthLeft > 0) {
      const stations=[];
      for(let i=0;i<=8;i++) {
        const t=i/8;
        const x=start+t*lengthLeft;
        const wave=height*(1-t)**2;
        const hem=24*(1-.36*sin(peel)*(1-t));
        const curl=Math.sin(1.3*peel*Math.PI)*(1-t)**2;
        const light = .81 + .082*Math.sin(x/24) + .12*Math.cos(x/61)
          + .26*curl - .21*Math.exp(-((length-x)/5));
        stations.push([x-wave*.09,-hem-wave*.36,x+wave*.09,hem-wave*.36,light]);
      }
      ribbon(stations,{shadow:vertical?5:3});
    }
    ctx.restore();
  }

  // Each loop rolls over a dark return, leaving the mouth of the bow visible.
  function loop(side, progress, tug) {
    const slip=smooth(.08,.56,progress);
    if(slip>=1)return;
    ctx.save();
    ctx.scale(side*(side===1?1:.94),side===1?.94:1);
    ctx.rotate((side===1?.075:-.04) + .6*slip);
    ctx.translate(30*slip,0);
    ctx.scale((1-slip)**.68, (1-slip)**.58);
    ctx.rotate(-tug*.11);
    ribbon([
      [5,-6,7,15,.31], [35,-5,44,23,.20], [83,-21,98,30,.19],
      [122,-40,136,24,.47], [147,-66,155,3,.96], [147,-68,159,-14,.62]
    ],{shadow:12,seam:false});
    ribbon([
      [147,-68,159,-14,.72], [140,-80,153,-23,1.03],
      [117,-90,131,-31,1.24], [93,-87,106,-28,.97],
      [61,-68,74,-11,.66], [37,-46,44,2,1.06],
      [16,-24,18,12,.5], [5,-21,8,14,.30]
    ],{shadow:5,fold:true});
    ctx.restore();
  }

  // Invert the tilted canvas plane once on pickup. Distances are in the same
  // 400 x 600 units as the satin, even when the viewport is much wider.
  function inSilkPlane(clientX, clientY, m) {
    const x=clientX-layout.w/2, y=clientY-layout.h/2;
    const a=m.m11-x*m.m14, b=m.m21-x*m.m24, u=x*m.m44-m.m41;
    const c=m.m12-y*m.m14, d=m.m22-y*m.m24, v=y*m.m44-m.m42;
    const k=400/layout.cardWidth/(a*d-b*c);
    return {x:(u*d-v*b)*k, y:(v*a-u*c)*k+18};
  }

  // Pin a point of the strip to the finger. There is slack between knot and
  // grip and a short free tip beyond it. The hems follow the local normal.
  function tensioned(side, progress, run, shape) {
    const {x,y,startX,startY,distance,release}=grip;
    const loosen=smooth(0,.37,progress);
    const reach=Math.hypot(startX,startY);
    const after=Math.max(24,Math.min(137,253-reach));
    const px=x-side*19*loosen;
    const py=y-7*loosen;
    const len=Math.max(1,Math.hypot(px,py));
    const ux=px/len, uy=py/len;
    const tension=smooth(60,360,len);
    const drop=(33*(1-tension)+7)*Math.min(1,len/95);
    const blend=smooth(0,44,distance);
    const trail=sin(release);
    const loose=smooth(0,.80,release);
    const points=[];
    for(let i=0;i<=16;i++) {
      const t=i/16;
      const q=t*6;
      const left=shape[Math.floor(q)],right=shape[Math.ceil(q)];
      const initialX=side*mix(left[0]+left[2],right[0]+right[2],q%1)*.5;
      const initialY=mix(left[1]+left[3],right[1]+right[3],q%1)*.5;
      const f=Math.min(1,i/12);
      const end=Math.max(0,(i-12)/4);
      const wave=Math.sin(f*Math.PI);
      const slide=side*(1-t*.45)*run*520;
      // The hand is station 12. The loose tail rolls outward on release.
      const tx=f*px+ux*end*after*(1-end*.55)+wave*(side*drop*.47+Math.sin(f*6)*5);
      const ty=f*py+uy*end*after*(1-end*.55)+after*.65*end*end+wave*drop;
      const X=mix(initialX,tx,blend)+slide+ux*trail*46*t;
      const Y=mix(initialY,ty,blend)+run*run*t*430+loose*t*86+trail*Math.sin(6*t)*24;
      points.push([X,Y]);
    }
    const rows=points.map(([x,y],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(16,i+1)];
      const dx=b[0]-a[0], dy=b[1]-a[1], t=i/16;
      const h=(18+7*t+3*Math.sin(t*9+progress*2)) / Math.max(.01,Math.hypot(dx,dy));
      const light=.84+.17*Math.sin(t*11+progress*4)-.35*(1-smooth(0,.18,t));
      return [x-dy*h,y+dx*h,x+dy*h,y-dx*h,light];
    });
    ctx.save();
    ctx.globalAlpha=1-smooth(.66,1,run);
    ribbon(rows,{fan:true,shadow:10});
    ctx.restore();
  }

  function tail(side, progress, tug) {
    const pull=smooth(0,.39,progress);
    const run=grip ? smooth(.025,.76,grip.release) : smooth(.31,.89,progress);
    if (run>=1) return;
    const engaged=side===tug;
    const shorter=side===-1;
    const shape=shorter ? [
      [-3,2,21,15,.42],[18,33,58,19,.51],[26,62,78,43,1.04],
      [51,96,94,67,1.21],[69,136,118,102,.72],[82,182,137,152,1.10],[99,206,153,173,.92]
    ] : [
      [-6,6,19,2,.35],[13,42,55,13,.62],[48,85,86,42,1.16],
      [72,106,121,73,.79],[84,147,140,132,.61],[89,184,150,175,1.11],[106,227,160,204,1.01]
    ];
    if (engaged && grip) return tensioned(side,progress,run,shape);
    const rows=shape.map(([x,y,u,v,s],i)=>{
      const t=i/(shape.length-1);
      const slack=engaged?pull:pull*.27;
      const bend=slack*t*t;
      const drift=run*520*(1-t*.315);
      const ripple=52*sin(run)*Math.sin(t*5+run*5);
      const x0=drift + (engaged ? 80*pull : 50*pull)*t+20*bend;
      const y0=32*run+465*run*run*t + ripple + (engaged ? 63*pull*t : -22*pull*t);
      return [side*(x0+x),y+y0,side*(x0+u-16*sin(run)),v+y0,s+.12*Math.sin(t*8+progress*6)];
    });
    ctx.save();
    ctx.globalAlpha=1-smooth(.66,1,run);
    ribbon(rows,{fan:true,shadow:13});
    ctx.restore();
  }

  function satin(progress, side) {
    moving=progress>0 || !!grip;
    // Extend the drawing plane beyond the gift while the pointer is captured,
    // without allocating a full-screen canvas for the pulsing idle pose.
    const scale=layout.cardWidth/400;
    let pixels=moving?Math.min(1160,Math.round(size*3.5)):restingPixels;
    let w=pixels,h=pixels,px=pixels/(moving?1200:640);
    if (grip) {
      const cw=Math.ceil(Math.max(3*layout.cardWidth,1.45*layout.w+70));
      const ch=Math.ceil(Math.max(3*layout.cardWidth,1.45*layout.h+70));
      const density=Math.min(1.15,2500/Math.max(cw,ch));
      w=Math.round(cw*density);h=Math.round(ch*density);
      px=density*scale;
      if(silk.width!==w || silk.height!==h) {
        silk.style.width=cw+'px';
        silk.style.height=ch+'px';
        silk.style.margin=(-ch/2)+'px 0 0 '+(-cw/2)+'px';
      }
    } else if (silk.style.width) {
      silk.style.removeProperty('width');
      silk.style.removeProperty('height');
      silk.style.removeProperty('margin');
    }
    if(silk.width!==w) silk.width=w;
    if(silk.height!==h) silk.height=h;
    silk.classList.toggle('loose',moving);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.setTransform(px,0,0,px,w/2,h/2-18*px);
    const peel=grip ? grip.release : progress;
    const vertical=smooth(.23,.88,peel);
    const horizontal=smooth(.29,.94,peel);
    ties.children[0].style.opacity=ties.children[1].style.opacity=1-smooth(.52,.9,vertical);
    ties.children[2].style.opacity=ties.children[3].style.opacity=1-smooth(.52,.9,horizontal);
    band(200,Math.PI,horizontal,false);
    band(200,0,horizontal,false);
    band(282,-Math.PI/2,vertical,true);
    band(318,Math.PI/2,vertical,true);
    ctx.translate(side*19*smooth(0,.37,progress),7*smooth(0,.37,progress));
    tail(-1,progress,side);
    tail(1,progress,side);
    loop(-1,progress+(side===1?.025:0),progress);
    loop(1,progress+(side===-1?.025:0),progress);
    const lose=smooth(.21,.56,progress);
    if (lose<1) {
      ctx.save();
      ctx.rotate(.13+side*lose*.72);
      ctx.scale(1+.15*sin(lose),1-lose);
      ribbon([
        [-28,-25,-25,23,.31],[-22,-29,-20,25,.66],[-12,-30,-13,28,1.06],
        [-5,-29,-4,27,1.20],[8,-29,11,27,.87],[18,-25,22,25,.64],[26,-21,29,18,.33]
      ],{shadow:6});
      ctx.restore();
    }
  }

  // The two landscape prints are packed on their sides. All ten are face down.
  function part(parent, className) {
    const el = document.createElement('div');
    el.className = className;
    parent.append(el);
    return el;
  }
  const inputs=new AbortController();
  const on=(target,name,fn) => target.addEventListener(name,fn,{signal:inputs.signal});
  const leaves=allCards.map((link, i) => {
    const wide=link.classList.contains('wide');
    const sheet=part(stack,wide?'sheet horizontal':'sheet');
    sheet.style.zIndex=allCards.length-i;
    const art=link.querySelector('img');
    const print=part(sheet,'face front');
    const image=art.cloneNode(false);
    image.alt='';
    print.append(image);
    on(art,'load', () => {
      if (sheet.isConnected && image.src !== art.src) image.src = art.src;
    });
    const reverse=paper.querySelector('.back').cloneNode(true);
    typeset(link,reverse.querySelector('.verse'));
    sheet.append(reverse);
    for (const edge of ['left','right','top','bottom']) part(sheet,'edge '+edge);
    return {art, sheet, wide, i};
  });
  const cuffs = Array.from({length:4},(_,i) => part(ties,'binding'+(i>1?' side':'')));
  const releaseOrder=[0,5,2,7,1,9,4,8,3,6];
  let size, timer, frameId, depth, layout, held, begin, base, tilt=0, sway=0;
  let cursorX=0, cursorY=0, grip=null, pull=0, hand=1;
  let state='waiting';

  function measure() {
    size=button.offsetWidth;
    const cardWidth=button.getBoundingClientRect().width;
    const unitDepth=parseFloat(getComputedStyle(leaves[0].sheet.querySelector('.edge.left')).width);
    depth=unitDepth || 1.55;
    const d=depth*leaves.length;
    // The cuffs bend around all the layers down to the underside.
    for(let i=0;i<4;i++) {
      const side=i>1, dir=i%2?1:-1;
      const x=side ? dir*cardWidth*.5 : 0;
      const y=side ? -cardWidth*.045 : dir*cardWidth*.75;
      cuffs[i].style.transform='translate(-50%,-50%) translate3d('+x+'px,'+y+'px,'+(-d/2+depth*.5)+'px) rotate'+(side?'Y':'X')+'(90deg)';
    }
    restingPixels=Math.round(Math.min(1240,cardWidth*1.6*Math.min(2.35,Math.max(1.6,devicePixelRatio))));
    for(const {sheet,i,wide} of leaves) {
      sheet.style.setProperty('--pose','translateZ('+(-i*depth)+'px) rotateY(180deg) rotateZ('+(wide?90:0)+'deg)');
    }
    const vp=gift.getBoundingClientRect();
    const grid=document.querySelector('.gallery').getBoundingClientRect();
    const fit=Math.min(1, vp.width*.93 / grid.width, vp.height*.76 / grid.height);
    const narrow=vp.height>=vp.width;
    layout={w:vp.width,h:vp.height,narrow,cardWidth};
    if(silk.width!==restingPixels) satin(pull,hand);
    for(const leaf of leaves) {
      const r=leaf.art.getBoundingClientRect();
      const cx=r.x+r.width/2, cy=r.y+r.height/2;
      const dx=cx-grid.x-grid.width/2, dy=cy-grid.y-grid.height/2;
      const k=leaf.i;
      leaf.landX=cx-vp.width/2;
      leaf.landY=cy-vp.height/2;
      leaf.scale=(leaf.wide?r.height:r.width)/cardWidth;
      // Let the whole set turn face-up within the viewport before extending
      // to offscreen rows of a scrollable phone or tablet gallery.
      if (narrow) {
        const gap=Math.min(vp.height*.15,vp.width*.384);
        leaf.fanX=(k%2?1:-1)*Math.min(vp.width*.22,gap*.76);
        leaf.fanY=(Math.floor(k/2)-2)*gap;
        leaf.fanScale=gap*(leaf.wide ? .68 : .55)/cardWidth;
      } else if (vp.width>vp.height && fit<.82) {
        const pitch=Math.min(vp.width/8.12,vp.height*.236);
        leaf.fanX=[-3,-1.59,0,1.59,3][k%5]*pitch;
        leaf.fanY=(k<5?-.88:.88)*pitch;
        leaf.fanScale=pitch*.94/cardWidth;
      } else {
        leaf.fanX=dx*fit*.97;
        leaf.fanY=dy*fit + (Math.sin(k*7.7)-.3)*vp.height*.014;
        leaf.fanScale=leaf.scale*fit*.84;
      }
      leaf.direction=Math.sign(leaf.fanX) || (dy<0?1:-1);
    }
  }

  function rest(t) {
    const beat=Math.pow(.5-.5*Math.cos(t*.00328),2);
    const wave=Math.sin(t*.00175);
    const aim=1+.037*beat+.015*pull;
    const rx=5+wave*1.25-sway*4;
    const ry=-8+tilt*6+beat*1.8;
    const rz=-3.2+wave*.55;
    stack.style.setProperty('--camera',stackPose(aim,rx,ry,rz));
    base={aim,rx,ry,rz};
  }
  function stackPose(scale,x,y,z) {
    return 'perspective(1550px) scale('+scale+') rotateX('+x+'deg) rotateY('+y+'deg) rotateZ('+z+'deg)';
  }
  function idle(now) {
    if(state!=='waiting')return;
    if(!held) {
      tilt=mix(tilt,cursorX,.1);
      sway=mix(sway,cursorY,.1);
      rest(now-begin);
    }
    if(held && held.dirty) {
      satin(pull,hand);
      held.dirty=false;
    }
    frameId=requestAnimationFrame(idle);
  }

  function deal(ms) {
    const {w,h,narrow}=layout;
    if(!root.classList.contains('dealing'))root.classList.add('dealing');
    const level=smooth(0,620,ms);
    stack.style.setProperty('--camera',stackPose(1+.04*(1-level),-5*(1-level),3*hand*(1-level),-1*(1-level)));
    root.style.setProperty('--arrival',smooth(narrow?1470:1000,narrow?2170:1730,ms));
    // Spread first, then catch light on the edges, turn and settle into each measured slot.
    for (const leaf of leaves) {
      const {sheet,i,wide,direction:dir}=leaf;
      const order=releaseOrder[i];
      const t=unit((ms-order*35)/2100);
      const spread=1-(1-unit(t/.61))**2.35;
      const settle=smooth(.70,1,t);
      const arc=sin(t/.78);
      const flip=smooth(.026,.50,t);
      const flutter=sin(t/.98)*Math.sin(t*6.2+i*.83);
      const dx=mix(leaf.fanX*spread,leaf.landX,settle);
      const dy=mix(leaf.fanY*spread,leaf.landY,settle);
      const x=dx+dir*arc*(.029*w)*Math.cos(i*1.8);
      const y=dy-h*(narrow ? .024 : .045)*arc*Math.sin(i*1.84+.6);
      const z=-i*depth*(1-spread)+arc*(125-order*26)+flutter*21;
      const scale=mix(mix(1,leaf.fanScale,spread),leaf.scale,settle);
      const roll=(wide?90*(1-smooth(.05,.58,t)):0);
      const yaw=dir*(180*(1-flip)+10*flutter);
      const bank=dir*arc*(14+10*Math.sin(i*1.37))+flutter*8;
      const pitch=arc*(24*Math.sin(i*3.6+.76))+flutter*17;
      sheet.style.setProperty('--pose','translate3d('+x+'px,'+y+'px,'+z+'px) rotateZ('+bank+'deg) rotateX('+pitch+'deg) rotateY('+yaw+'deg) rotateZ('+roll+'deg) scale('+scale+')');
      sheet.style.setProperty('--expose',smooth(.03,.15,t));
      sheet.style.setProperty('--shade',.27*(1-Math.abs(Math.cos(yaw*Math.PI/180))));
      sheet.style.setProperty('--gloss',.38*sin((flip-.52)/.5));
    }
  }

  function animateGift(now) {
    const elapsed=Math.max(0,now-begin);
    const strip=unit(elapsed/845);
    if (strip<1) {
      const u=smooth(0,1,strip);
      const q=mix(pull,1,strip*(1.4-.4*strip));
      if (grip) grip.release=strip;
      satin(q,hand);
      stack.style.setProperty('--camera',stackPose(mix(base.aim,1.04,u)-.04*sin(strip/.66),
        mix(base.rx,-5,u),mix(base.ry,3*hand,u)+hand*6*sin(strip),mix(base.rz,-1,u)));
    } else {
      if (!silk.hidden) {
        silk.hidden=ties.hidden=true;
        silk.width=silk.height=1;
      }
      deal(elapsed-845);
    }
    if (elapsed<3270) frameId=requestAnimationFrame(animateGift);
    else finish();
  }

  function finish() {
    if(state==='done')return;
    state='done';
    document.dispatchEvent(new Event('unwrapping'));
    clearTimeout(timer);
    clearTimeout(window.giftFallback);
    cancelAnimationFrame(frameId);
    inputs.abort();
    const focus=document.activeElement===button;
    root.classList.remove('wrapped','untying','dealing');
    root.style.removeProperty('--arrival');
    gift.remove();
    if (focus && !viewer.open) allCards[0].focus({preventScroll:true});
  }

  function untie() {
    if(state!=='waiting')return;
    if (reduceMotion.matches) return finish();
    clearTimeout(timer);
    state='playing';
    document.dispatchEvent(new Event('unwrapping'));
    window.giftFallback=setTimeout(finish,5500);
    cancelAnimationFrame(frameId);
    root.classList.add('untying');
    held=null;
    begin=performance.now();
    frameId=requestAnimationFrame(animateGift);
  }

  function samplePull(e) {
    const at=inSilkPlane(e.clientX,e.clientY,held.matrix);
    const distance=Math.hypot(at.x-held.startX,at.y-held.startY);
    if(!grip && distance<3)return;
    grip={...at,startX:held.startX,startY:held.startY,distance,release:0};
    // Only tension the loop during the drag, however far the end travels.
    pull=.32*(1-Math.exp(-distance/180));
    held.dirty=true;
  }
  on(button,'pointerdown',e=>{
    if(state!=='waiting'||held||e.button!==0)return;
    clearTimeout(timer);
    button.classList.add("pulling");
    const matrix=new DOMMatrix(getComputedStyle(silk).transform);
    const at=inSilkPlane(e.clientX,e.clientY,matrix);
    held={id:e.pointerId,matrix,startX:at.x,startY:at.y,dirty:false};
    hand=at.x<0?-1:1;
    button.setPointerCapture(e.pointerId);
  });
  on(button,'pointermove',e=>{
    if(state!=='waiting')return;
    if (held) {
      if(held.id===e.pointerId)samplePull(e);
      return;
    }
    cursorX=clamp((e.clientX-layout.w/2)/size*2,1);
    cursorY=clamp((e.clientY-layout.h/2)/size*1.33,1);
  });
  on(button,'pointerleave',()=>{cursorX=cursorY=0});
  on(button,'pointerup',e=>{
    if(held?.id!==e.pointerId)return;
    samplePull(e);
    untie();
  });
  function cancelPull() {
    if(!held || state!=='waiting')return;
    button.classList.remove("pulling");
    held=grip=null;
    pull=0;
    satin(0,1);
    timer=setTimeout(untie,10000);
  }
  on(button,'pointercancel',cancelPull);
  on(button,'lostpointercapture',cancelPull);
  on(window,'blur',cancelPull);
  on(button,'click',untie);
  on(window,'keydown',e=>{if(e.key==='Escape')finish()});
  on(window,'popstate',finish);
  on(window,'hashchange',finish);
  on(reduceMotion,'change',finish);
  on(window,'resize',()=>{if(state==='waiting'){cancelPull();measure()}else finish()});
  if (window.scrollY>0 || viewer.open || reduceMotion.matches) return finish();
  measure();
  begin=performance.now();
  idle(begin);
  timer=setTimeout(untie,10000);
  document.fonts.ready.then(()=>{if(state==='waiting')measure()});
  clearTimeout(window.giftFallback);
})();
