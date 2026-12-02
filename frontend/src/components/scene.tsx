'use client';
import { useState, type CSSProperties } from 'react';
export type SurfPose = 'paddle' | 'carve' | 'tube' | 'aerial' | 'wipeout' | 'celebrate';
const cells: Record<SurfPose, string> = { paddle:'0% 0%', carve:'50% 0%', tube:'100% 0%', aerial:'0% 100%', wipeout:'50% 100%', celebrate:'100% 100%' };
export function Scene({level, pose, pending}: {level: number; pose: SurfPose; pending: boolean}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [spriteFailed, setSpriteFailed] = useState(false);
  return <div className={`scene ${pending ? 'scene-pending' : ''}`} aria-label={`Escenario de Playa Hermosa; maniobra pendiente ${level} de 5${level === 5 ? ', maniobra final' : ''}`}>
    {/* Native images keep the local SVG fallback independent of image optimization. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="coast" src={imageFailed ? '/assets/coast-fallback.svg' : '/assets/playa-hermosa.webp'} onError={() => setImageFailed(true)} alt="Una ola turquesa rompe frente al atardecer de Playa Hermosa" />
    <div className="scene-shade" />
    <div className="spot-label"><span className="location-pin">⌖</span><span>PLAYA HERMOSA<small>Garabito, Costa Rica · 9.57° N, 84.59° O</small></span></div>
    <div className="condition"><span>↗</span> Buenas olas<small>Atardecer · Testnet</small></div>
    <div className={`surfer surfer-${pose}`} style={{'--level':level, backgroundPosition:cells[pose], backgroundImage:`url('/assets/${spriteFailed ? 'surfer-fallback.svg' : 'surfer-atlas.png'}')`, backgroundSize:spriteFailed ? 'contain' : '300% 200%'} as CSSProperties} role="img" aria-label={`Surfista: ${pose}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/surfer-atlas.png" hidden alt="" onError={() => setSpriteFailed(true)} />
    </div>
    <div className="sea-spray" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <div className="scene-bottom"><span>EL OCÉANO PONE LAS REGLAS.</span><span>Vos elegís hasta dónde llegar.</span></div>
  </div>;
}
