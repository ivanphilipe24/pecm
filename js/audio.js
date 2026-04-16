/**
 * ANTIGRAVITY — audio.js
 * Procedural horror audio via Web Audio API.
 * All sounds generated in real-time — no files needed.
 */

const Audio = (() => {
  let ctx, master;
  let droneOsc, droneGain, drone2;
  let heartInterval, ambiInterval;
  let noiseBuffer;
  let chaseGain, chaseOsc;
  let isChasing = false;

  function init(){
    if(ctx) return;
    try{
      ctx = new (window.AudioContext||window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      _mkNoise();
    }catch(e){ console.warn('Audio init failed',e); }
  }

  function resume(){ if(ctx&&ctx.state==='suspended') ctx.resume(); }

  function _mkNoise(){
    const len = ctx.sampleRate*2;
    noiseBuffer = ctx.createBuffer(1,len,ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
  }

  /* ── ambient drone ──────────────────────────────── */
  function startDrone(){
    if(!ctx) return; stopDrone();

    droneOsc = ctx.createOscillator();
    droneOsc.type='sawtooth'; droneOsc.frequency.value=55;
    drone2 = ctx.createOscillator();
    drone2.type='sine'; drone2.frequency.value=57.5;

    const filt = ctx.createBiquadFilter();
    filt.type='lowpass'; filt.frequency.value=200; filt.Q.value=3;
    droneGain = ctx.createGain(); droneGain.gain.value=0;

    droneOsc.connect(filt); drone2.connect(filt);
    filt.connect(droneGain); droneGain.connect(master);
    droneOsc.start(); drone2.start();
    droneGain.gain.linearRampToValueAtTime(0.12,ctx.currentTime+3);

    // random sub-bass hits
    ambiInterval = setInterval(()=>{
      if(!ctx) return;
      const o=ctx.createOscillator(); o.type='sine';
      o.frequency.value=25+Math.random()*15;
      const g=ctx.createGain(); g.gain.value=0.06;
      o.connect(g); g.connect(master); o.start();
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+2);
      o.stop(ctx.currentTime+2);
    },4000+Math.random()*3000);
  }

  function stopDrone(){
    try{ droneOsc&&droneOsc.stop(); }catch(e){}
    try{ drone2&&drone2.stop(); }catch(e){}
    droneOsc=drone2=null;
    if(droneGain){ droneGain.disconnect(); droneGain=null; }
    if(ambiInterval){ clearInterval(ambiInterval); ambiInterval=null; }
  }

  /* ── footsteps ──────────────────────────────────── */
  let lastStep=0;
  function playStep(running){
    if(!ctx) return;
    const now=Date.now(), iv=running?220:360;
    if(now-lastStep<iv) return; lastStep=now;
    const o=ctx.createOscillator(); o.type='triangle'; o.frequency.value=70+Math.random()*30;
    const g=ctx.createGain(); g.gain.value=0.08;
    const n=ctx.createBufferSource(); n.buffer=noiseBuffer;
    const ng=ctx.createGain(); ng.gain.value=0.03;
    const f=ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value=300;
    o.connect(g); g.connect(f); n.connect(ng); ng.connect(f); f.connect(master);
    o.start(); n.start();
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.12);
    ng.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.08);
    o.stop(ctx.currentTime+0.15); n.stop(ctx.currentTime+0.1);
  }

  /* ── waka-waka (entity nearby) ──────────────────── */
  let wakaTimer=0;
  function playWaka(proximity){
    if(!ctx||proximity<0.15) return;
    const now=Date.now();
    const iv = 400 - proximity*250;
    if(now-wakaTimer<iv) return; wakaTimer=now;

    const freq = 180+Math.random()*40;
    const o=ctx.createOscillator(); o.type='square'; o.frequency.value=freq;
    o.frequency.linearRampToValueAtTime(freq*(Math.random()>0.5?1.3:0.7),ctx.currentTime+0.08);
    const g=ctx.createGain(); g.gain.value=proximity*0.15;
    const dist=ctx.createWaveShaper();
    const curve=new Float32Array(256);
    for(let i=0;i<256;i++){const x=(i*2)/256-1; curve[i]=Math.tanh(x*3);}
    dist.curve=curve;
    o.connect(dist); dist.connect(g); g.connect(master); o.start();
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.15);
    o.stop(ctx.currentTime+0.18);
  }

  /* ── chase music (distorted classic theme) ──────── */
  function startChase(){
    if(!ctx||isChasing) return; isChasing=true;
    chaseOsc=ctx.createOscillator(); chaseOsc.type='sawtooth'; chaseOsc.frequency.value=140;
    chaseGain=ctx.createGain(); chaseGain.gain.value=0;
    const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=400; f.Q.value=5;
    chaseOsc.connect(f); f.connect(chaseGain); chaseGain.connect(master);
    chaseOsc.start();
    chaseGain.gain.linearRampToValueAtTime(0.08,ctx.currentTime+1);
    // heartbeat
    heartInterval=setInterval(()=>{
      if(!ctx) return;
      const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=45;
      const g=ctx.createGain(); g.gain.value=0.18;
      o.connect(g); g.connect(master); o.start();
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.3);
      o.stop(ctx.currentTime+0.35);
    },600);
  }

  function stopChase(){
    isChasing=false;
    if(chaseGain) chaseGain.gain.linearRampToValueAtTime(0,ctx.currentTime+0.5);
    setTimeout(()=>{
      try{ chaseOsc&&chaseOsc.stop(); }catch(e){}
      chaseOsc=null; if(chaseGain){chaseGain.disconnect();chaseGain=null;}
    },600);
    if(heartInterval){clearInterval(heartInterval);heartInterval=null;}
  }

  /* ── collect memory ─────────────────────────────── */
  function playCollect(){
    if(!ctx) return;
    [440,550,660,880].forEach((f,i)=>{
      const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=f;
      const g=ctx.createGain(); g.gain.value=0;
      o.connect(g); g.connect(master); o.start();
      const t=ctx.currentTime+i*0.06;
      g.gain.setValueAtTime(0.0001,t);
      g.gain.exponentialRampToValueAtTime(0.12,t+0.03);
      g.gain.exponentialRampToValueAtTime(0.001,t+0.25);
      o.stop(t+0.28);
    });
  }

  /* ── death sound ────────────────────────────────── */
  function playDeath(){
    if(!ctx) return; stopDrone(); stopChase();
    const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=300;
    o.frequency.exponentialRampToValueAtTime(20,ctx.currentTime+3);
    const g=ctx.createGain(); g.gain.value=0.35;
    const d=ctx.createWaveShaper();
    const c=new Float32Array(256);
    for(let i=0;i<256;i++){const x=(i*2)/256-1;c[i]=Math.tanh(x*8);}
    d.curve=c;
    o.connect(d); d.connect(g); g.connect(master); o.start();
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+3.5);
    o.stop(ctx.currentTime+4);
  }

  /* ── portal spawn ───────────────────────────────── */
  function playPortal(){
    if(!ctx) return;
    const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=40;
    const s=ctx.createOscillator(); s.type='sine'; s.frequency.value=1100;
    s.frequency.exponentialRampToValueAtTime(700,ctx.currentTime+2);
    const og=ctx.createGain(); og.gain.value=0.25;
    const sg=ctx.createGain(); sg.gain.value=0.04;
    o.connect(og); og.connect(master);
    s.connect(sg); sg.connect(master);
    o.start(); s.start();
    og.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+2.5);
    sg.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+2);
    o.stop(ctx.currentTime+3); s.stop(ctx.currentTime+2.5);
  }

  /* ── level complete ─────────────────────────────── */
  function playVictory(){
    if(!ctx) return; stopDrone(); stopChase();
    [262,330,392,523,659,784].forEach((f,i)=>{
      const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=f;
      const g=ctx.createGain(); g.gain.value=0;
      o.connect(g); g.connect(master); o.start();
      const t=ctx.currentTime+i*0.1;
      g.gain.setValueAtTime(0.001,t);
      g.gain.exponentialRampToValueAtTime(0.15,t+0.04);
      g.gain.exponentialRampToValueAtTime(0.001,t+1.2);
      o.stop(t+1.3);
    });
  }

  /* ── UI click ───────────────────────────────────── */
  function click(){
    if(!ctx) return;
    const o=ctx.createOscillator(); o.type='square'; o.frequency.value=900;
    const g=ctx.createGain(); g.gain.value=0.06;
    o.connect(g); g.connect(master); o.start();
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.05);
    o.stop(ctx.currentTime+0.06);
  }

  return {
    init,resume,startDrone,stopDrone,
    playStep,playWaka,startChase,stopChase,
    playCollect,playDeath,playPortal,playVictory,click,
  };
})();
