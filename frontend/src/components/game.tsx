'use client';
import { useEffect, useState } from 'react';
import { useGame } from '@/hooks/use-game';
import { useAudio } from '@/hooks/use-audio';
import { chance, CONTRACT_ID, EXPLORER, shortAddress } from '@/lib/config';
import { Icon } from './icon';
import { Scene } from './scene';
import { Panels } from './panels';
import { GameTour } from './game-tour';

export default function Game() {
  const game=useGame();
  const audio=useAudio(game.outcome);
  const [tourStep,setTourStep]=useState<number|null>(null);
  const [demoPoints,setDemoPoints]=useState(100);
  const touring=tourStep!==null;
  const wave=touring ? (tourStep>=2 && tourStep<=3 ? {level:tourStep===2?1:2,streak:tourStep===2?0:1,points:tourStep===2?0:demoPoints,expires_at_ledger:game.snapshot.ledger+15} : null) : game.wave;
  const level=wave?.level || 1;
  const completed=wave?.streak || 0;
  const remaining=wave ? Math.max(0,wave.expires_at_ledger-game.snapshot.ledger) : 0;
  const busy=game.stage!=='idle';
  const canPlay=!!game.address && game.online && !busy;
  useEffect(() => {
    try { if(localStorage.getItem('ola:onboarding:v3')) return; } catch { /* Guide also works without browser storage. */ }
    const timer=window.setTimeout(()=>setTourStep(0),350);
    return ()=>window.clearTimeout(timer);
  },[]);
  const startTour=()=>{setDemoPoints(100);setTourStep(0);};
  const skipTour=()=>{
    try { localStorage.setItem('ola:onboarding:v3','seen'); } catch { /* Closing never depends on browser storage. */ }
    setTourStep(null);
  };
  const play=(method:'paddle_in'|'perform_trick'|'exit_wave',aggressive=false) => {
    if(method==='paddle_in') audio.play('paddle');
    else if(method==='perform_trick') audio.play(aggressive?'aerial':'carve');
    void game.act(method,aggressive);
  };
  return <main className="game-shell h-screen overflow-hidden" data-onboarding-active={touring || undefined}>
    <header className="header">
      <div className="brand"><span className="brand-icon"><Icon name="wave" size={35}/></span><div><h1>DOMANDO <em>LA OLA</em></h1><span>UN ARCADE CON SABOR A PURA VIDA</span></div></div>
      <div className="header-right"><span className="network"><i className={game.online?'connected':''}/><span>Stellar <b>Testnet</b></span></span><a className="header-contract-link" href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer" aria-label="Ver contrato en Stellar" title="Ver contrato en Stellar"><Icon name="external" size={14}/><span>Ver contrato</span></a><button className="sound-toggle" aria-label={audio.enabled?'Silenciar sonido':'Activar sonido'} aria-pressed={audio.enabled} onClick={audio.toggle}><Icon name={audio.enabled?'sound':'mute'} size={16}/><span>{audio.enabled?'Sonido activo':'Sonido apagado'}</span></button><button className={`wallet-button ${game.address?'is-connected':''}`} aria-label={game.address?`Wallet conectada ${shortAddress(game.address)}. Toca para desconectar.`:'Conectar wallet'} disabled={game.connecting || busy} onClick={game.address?game.disconnect:game.connect}><Icon name="wallet" size={18}/>{game.connecting?'Conectando…':game.address?<span className="wallet-copy"><strong>Wallet conectada</strong><small>{shortAddress(game.address)}</small></span>:'Conectar wallet'}</button></div>
    </header>
    <div className="game-intro"><span className="tour-invite">¿Primera vez? <small>Conocé el juego en una guía breve.</small></span><button className="rules-button" aria-label="Abrir guía paso a paso de cómo se juega" onClick={startTour}><span>Cómo se juega</span><small>Guía de 5 pasos</small><Icon name="info" size={16}/></button></div>
    <div className="play-layout">
      <section className="play-area" aria-label="Juego">
        <div className="stage-wrap"><Scene level={level} pose={touring?(tourStep===4?'celebrate':tourStep===3?'carve':'paddle'):game.pose} pending={!touring && busy}/>
          {touring && <div className="demo-banner">OLA DE DEMOSTRACIÓN · {tourStep===4?`Ejemplo guardado: ${demoPoints} pts · sin registro on-chain`:'No modifica tu partida ni tu récord'}</div>}
          <div className="wave-hud"><div><span>{wave?'EN ESTA OLA':'LISTO PARA REMAR'}</span><strong>{wave?.points.toLocaleString('es-CR') || '0'}<small>PTS</small></strong></div><div className="wave-level"><span>{wave?`${completed}/5 MANIOBRAS COMPLETADAS`:'0/5 MANIOBRAS COMPLETADAS'}</span><div className="level-pips" aria-label={`${completed} de 5 maniobras completadas; sigue la maniobra ${level} de 5`}>{[1,2,3,4,5].map(n=><i key={n} className={`${wave && n<=completed?'filled':''} ${n===level?'current':''}`}>{n}</i>)}</div><small className="next-trick">{wave?(level===5?'ÚLTIMA MANIOBRA · NIVEL 5 PENDIENTE':`SIGUE MANIOBRA ${level}/5 · NIVEL ${level}`):'SIGUE LA MANIOBRA 1/5 · NIVEL 1'}</small></div></div>
          <div className="ttl-chip" title="Duración lógica de la ola; el TTL físico de la red puede ser mayor"><span className={`live-dot ${wave?'connected':''}`}/>{wave?`${remaining} ledgers para que rompa`:'15 ledgers · cada ola cuenta'}<div><i style={{width:`${wave?Math.min(100,remaining/15*100):100}%`}}/></div></div>
        </div>
        <div className="controls">
          <div className="game-status" role="status" aria-live="polite"><span className={busy?'status-spinner':'status-wave'}>{busy?'':'≈'}</span><p>{touring?(tourStep===4?'Demo terminada. Al cerrar volverás a tu partida real.':tourStep===3?'Maniobra de ejemplo aterrizada. Ahora podés guardar la ola.':'Guía interactiva: probá los controles señalados.'):(game.error || game.message)}</p>{!touring && game.hash && <div className={`tx-state ${game.txStatus}`}><div className="tx-state-copy">{game.wave && <strong>Run actual <span>{game.wave.level===5?'Maniobra final pendiente':'Siguiente maniobra'} {game.wave.streak+1}/5 · nivel {game.wave.level} · {game.wave.points.toLocaleString('es-CR')} pts · racha {game.wave.streak}</span></strong>}<span>{game.txStatus==='confirmed'?'Transacción confirmada':game.txStatus==='failed'?'Transacción fallida':'Pendiente de confirmación'}</span></div><a href={`${EXPLORER}/tx/${game.hash}`} target="_blank" rel="noreferrer" title="Abrir esta jugada en el explorador de Stellar">Ver en Stellar <Icon name="external" size={13}/></a></div>}</div>
          <div className="action-grid">
            <button className="action paddle" disabled={!canPlay || !!game.wave} onClick={()=>play('paddle_in')}><Icon name="wave" size={24}/><span>Remar<small>Empezá una ola</small></span><kbd>01</kbd></button>
            <button className="action carving" disabled={!canPlay || !game.wave} onClick={()=>play('perform_trick',false)}><Icon name="wave" size={24}/><span>Carving Seguro<small>{chance(level,false)}% acierto · +{100*level} pts</small></span></button>
            <button className="action aerial" disabled={!canPlay || !game.wave} onClick={()=>play('perform_trick',true)}><Icon name="bolt" size={24}/><span>Tubo Aéreo<small>{chance(level,true)}% acierto · +{200*level} pts</small></span></button>
            <button className="action exit" disabled={!canPlay || !game.wave?.points} onClick={()=>play('exit_wave')}><Icon name="exit" size={24}/><span>Salir de la Ola<small>Guardá tus puntos</small></span></button>
          </div>
          <div className="controls-foot"><span>{!game.address?'Conectá tu wallet para entrar al agua.':busy?'Tu jugada se resuelve al confirmar en Stellar.':'Cada maniobra requiere tu firma. Si caés, perdés los puntos de esta ola.'}</span>{game.address && <button onClick={game.fund} disabled={game.funding || busy}>{game.funding?'Fondeando…':'XLM de prueba · Friendbot'}</button>}</div>
        </div>
      </section>
      <Panels address={game.address} stats={game.snapshot.stats} board={game.snapshot.board} events={game.events} history={game.history} historyCursor={game.historyCursor} historyLoaded={game.historyLoaded} historyLoading={game.historyLoading} historyLimited={game.historyLimited} historyError={game.historyError} loadMoreHistory={game.loadMoreHistory} online={game.online}/>
    </div>
    {tourStep!==null && <GameTour step={tourStep} onStep={setTourStep} onClose={skipTour} onTrick={aggressive=>{setDemoPoints(aggressive?200:100);setTourStep(3);}}/>}
  </main>;
}
