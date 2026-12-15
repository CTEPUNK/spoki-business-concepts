'use strict';

// Curve the stock along its long grain. A row of short tangents keeps length
// constant as the sheet bows. The existing quaternion still orients the whole card.
(() => {
  const count = 22;
  const parts = [];
  const curl = document.createElement('div');
  curl.className = 'curl';
  curl.setAttribute('aria-hidden', 'true');
  let across, length, step, sign, timer, last, pressure = 0, speed = 0;
  let x = 0, y = 0, toX = 0, toY = 0, target = 0;
  const sample = new Float64Array(count + 1);
  const depth = new Float64Array(count + 1);
  const angles = new Float64Array(count);

  // A single high resolution print is sampled by all the sections. Position the
  // grain, reflection and shading relative to that same surface, including on the back.
  function build() {
    across = width > height;
    length = across ? width : height;
    step = length / count;
    sign = turningBack ? -1 : 1;
    curl.style.setProperty('--w', width+'px');
    curl.style.setProperty('--h', height+'px');
    const original = paper.querySelector(turningBack ? '.back' : '.front');
    if (!turningBack) curl.style.setProperty('--print', 'url("' + large.currentSrc + '")');
    for (let i=0; i<count; ++i) {
      const section = document.createElement('div');
      section.className = 'section';
      const clip = document.createElement('div');
      clip.className = 'slice ' + (turningBack ? 'reverse' : 'print');
      // All front sections sample one decoded print without creating more img elements.
      const surface = original.cloneNode(turningBack);
      if (!turningBack) surface.classList.toggle('matted', large.classList.contains('matted'));
      // The extra pixel is inside the adjacent tangent to seal subpixel seams.
      const axis = across ? 'width' : 'height';
      section.style[axis] = step+'px';
      section.style[across?'left':'top'] = (length-step)/2+'px';
      clip.style[axis] = (step + (i < count-1 ? 1.35 : 0))+'px';
      const slot = across && turningBack ? count-i-1 : i;
      const start = slot*step - (across && turningBack && i<count-1 ? 1.35 : 0);
      surface.style[across?'left':'top'] = -start+'px';
      clip.append(surface);
      section.append(clip);
      const rims = across ? ['top','bottom'] : ['left','right'];
      if (i===0) rims.push(across?'left':'top');
      if (i===count-1) rims.push(across?'right':'bottom');
      for (const side of rims) {
        const rim = document.createElement('div');
        rim.className = 'edge '+side;
        section.append(rim);
      }
      curl.append(section);
      parts.push(section);
    }
    paper.append(curl);
    paper.classList.add('bending');
  }

  function reset() {
    cancelAnimationFrame(timer);
    timer = last = target = pressure = speed = 0;
    if (!parts.length) return;
    paper.classList.remove('bending');
    curl.remove();
    curl.replaceChildren();
    curl.style.removeProperty('--print');
    parts.length = 0;
  }
  flattenPaper = reset;

  function bend() {
    const along = across ? x : y, cross = across ? y : x;
    // Integrate the tangent on either side of the pressure point. The rim
    // opposite the finger lifts, and the contact side rolls gently away.
    for (let i=0; i<count; ++i) {
      const t = (2*i+1)/count-1;
      const a = sign*pressure*(.082*t + .102*Math.tanh(2.6*(t-along)) - .115*along);
      angles[i] = a;
      sample[i+1] = sample[i] + step*Math.cos(a);
      depth[i+1] = depth[i] + step*Math.sin(a);
    }
    const z0 = depth[count/2] + sign*pressure*length*.024;
    const tilt = (across?-1:1)*cross*sign*pressure*.093;
    curl.style.transform = (across?'rotateX(':'rotateY(')+tilt+'rad)';
    // Keep the wash of light continuous over the curved illustration.
    curl.style.setProperty('--light-x', (50+x*sign*47)+'%');
    curl.style.setProperty('--light-y', (50+y*47)+'%');
    curl.style.setProperty('--wash', pressure);
    for (let i=0; i<count; ++i) {
      const offset = (sample[i]+sample[i+1])/2 - sample[count/2];
      const z = (depth[i]+depth[i+1])/2 - z0;
      const translation = across ? offset+'px,0,' : '0,'+offset+'px,';
      const rotation = across ? 'rotateY('+(-angles[i]) : 'rotateX('+angles[i];
      parts[i].style.transform = 'translate3d('+translation+z+'px) '+rotation+'rad)';
    }
  }

  function tick(now) {
    timer = 0;
    if (!viewer.open || closing || reduceMotion.matches) return reset();
    const dt = last ? Math.min(.042, (now-last)/1000) : .016;
    last = now;
    const k = 1 - Math.exp(-dt*17);
    x += (toX-x)*k;
    y += (toY-y)*k;
    // Substeps make the damped response independent of the screen refresh rate.
    for(let i=0;i<6;i++) {
      speed += ((target-pressure)*475 - 34*speed)*dt/6;
      pressure += speed*dt/6;
    }
    const atRest = Math.abs(target-pressure)<.002 && Math.abs(speed)<.02;
    if (atRest && !target) return reset();
    if (!parts.length) build();
    bend();
    if (!atRest || Math.abs(toX-x)+Math.abs(toY-y)>.002) timer=requestAnimationFrame(tick);
    else last=0;
  }

  function wake(value) {
    target=value;
    if (!timer && (value || parts.length)) timer=requestAnimationFrame(tick);
  }
  function hover(e) {
    if (e.pointerType==='touch' || !viewer.open || closing || drag ||
        reduceMotion.matches || frame.style.transform || !large.complete || !large.naturalWidth) return;
    const rect = frame.getBoundingClientRect();
    const mx = e.clientX - rect.left - rect.width/2;
    const my = e.clientY - rect.top - rect.height/2;
    // Intersect the pointer ray with the original plane, even after a flip or roll.
    const m = new DOMMatrix(getComputedStyle(paper).transform);
    const a=m.m11-mx*m.m14, b=m.m21-mx*m.m24;
    const c=m.m12-my*m.m14, d=m.m22-my*m.m24;
    const det=a*d-b*c;
    if(Math.abs(det)<.4) return wake(0);
    const u=2*(mx*d-my*b)/(width*det), v=2*(my*a-mx*c)/(height*det);
    if(Math.max(Math.abs(u),Math.abs(v))>1.06) return wake(0);
    toX=clamp(u,1);
    toY=clamp(v,1);
    if(!parts.length) { x=toX; y=toY }
    wake(Math.min(1, Math.abs(det)*1.65-.55));
  }
  frame.addEventListener('pointerenter',hover);
  frame.addEventListener('pointermove',hover);
  frame.addEventListener('pointerleave',()=>wake(0));
  viewer.addEventListener('close',reset);
  reduceMotion.addEventListener('change',reset);
  window.addEventListener('blur',reset);

})();
