'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
export function useAudio(outcome?: {kind:'landed'|'wipeout'|'saved';id:number}) {
  const [enabled,setEnabled] = useState(false);
  const context = useRef<AudioContext>();
  const ocean = useRef<GainNode>();
  const last = useRef(0);
  const initialize = useCallback(async () => {
    if (!context.current) {
      const ctx = new AudioContext(); context.current=ctx;
      const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
      const data=buffer.getChannelData(0);
      let brown=0;
      for(let i=0;i<data.length;i++) { brown=(brown+Math.random()*.08-.04)/1.02; data[i]=brown; }
      const source=ctx.createBufferSource(); source.buffer=buffer; source.loop=true;
      const filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=850;
      const gain=ctx.createGain(); gain.gain.value=.16; ocean.current=gain;
      source.connect(filter); filter.connect(gain); gain.connect(ctx.destination); source.start();
    }
    await context.current.resume();
  },[]);
  useEffect(() => {
    const activate=() => {
      if(localStorage.getItem('ola:sound')==='on') { void initialize(); setEnabled(true); }
    };
    document.addEventListener('pointerdown',activate,{once:true});
    return ()=> { document.removeEventListener('pointerdown',activate); void context.current?.close(); context.current=undefined; };
  },[initialize]);
  const toggle=useCallback(async () => {
    if(enabled) { await context.current?.suspend(); setEnabled(false); localStorage.setItem('ola:sound','off'); }
    else { await initialize(); setEnabled(true); localStorage.setItem('ola:sound','on'); }
  },[enabled,initialize]);
  useEffect(()=> {
    const ctx=context.current;
    if(!enabled || !ctx || !outcome || outcome.id===last.current) return;
    last.current=outcome.id;
    const notes=outcome.kind==='saved'?[523,659,784,1046]:outcome.kind==='landed'?[440,659]:[180,90];
    notes.forEach((hz,i)=> {
      const start=ctx.currentTime+i*.12;
      const oscillator=ctx.createOscillator(); oscillator.type='sine'; oscillator.frequency.value=hz;
      const gain=ctx.createGain(); gain.gain.setValueAtTime(0,start); gain.gain.linearRampToValueAtTime(.12,start+.02); gain.gain.exponentialRampToValueAtTime(.001,start+.3);
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(start); oscillator.stop(start+.32);
    });
  },[outcome,enabled]);
  return {enabled,toggle};
}
