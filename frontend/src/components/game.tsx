'use client';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '@/hooks/use-game';
import { useAudio } from '@/hooks/use-audio';
import { chance, CONTRACT_ID, EXPLORER, shortAddress } from '@/lib/config';
import { Icon } from './icon';
import { Scene } from './scene';
import { Panels } from './panels';

export default function Game() {
  const game=useGame();
  const audio=useAudio(game.outcome);
  const help=useRef<HTMLDialogElement>(null);
  const [tourStep,setTourStep]=useState(0);
  const tourSteps=[
    {eyebrow:'PASO 1 · CONECTÁ',title:'Entrá a la ola',body:'Conectá una wallet compatible y asegurate de estar en Stellar Testnet. Friendbot te da XLM de prueba para las comisiones.',tip:'Podés elegir entre varias wallets; algunas necesitan una extensión o app instalada.'},
    {eyebrow:'PASO 2 · REMÁ',title:'Empezá una corrida',body:'Remar crea una ola nueva. Todavía no cuenta como maniobra: la primera elección aparece después de entrar.',tip:'La ola tiene cinco maniobras para llegar a una Ola Perfecta.'},
    {eyebrow:'PASO 3 · ELEGÍ',title:'Surfeá a tu manera',body:'Carving Seguro busca avanzar con menor riesgo. Tubo Aéreo es más arriesgado y da una recompensa mayor si aterriza. Podés elegir cualquiera desde el primer intento.',tip:'Cada acierto hace crecer la recompensa de las siguientes maniobras.'},
    {eyebrow:'PASO 4 · GUARDÁ',title:'Decidí cuándo volver a la orilla',body:'Salir de la ola guarda lo que llevás acumulado. Si hay una caída, se pierde lo que todavía no habías guardado.',tip:'Al completar las cinco maniobras, la Ola Perfecta se guarda automáticamente y termina esa corrida.'},
    {eyebrow:'PASO 5 · CONFIRMÁ',title:'Cada jugada ocurre en Stellar',body:'Remar, cada maniobra y salir requieren firma y confirmación de la wallet. La animación muestra el resultado después de confirmarse en Testnet.',tip:'Usá “Ver en Stellar” para abrir la transacción y sus eventos. No hay apuestas ni dinero real.'},
  ];
  const level=game.wave?.level || 1;
  const completed=game.wave?.streak || 0;
  const remaining=game.wave ? Math.max(0,game.wave.expires_at_ledger-game.snapshot.ledger) : 0;
  const busy=game.stage!=='idle';
  const canPlay=!!game.address && game.online && !busy;
  useEffect(() => {
    if(localStorage.getItem('ola:onboarding:v2')) return;
    const timer=window.setTimeout(()=>{setTourStep(0);help.current?.showModal();},350);
    return ()=>window.clearTimeout(timer);
  },[]);
  const startTour=()=>{setTourStep(0);if(help.current&&!help.current.open)help.current.showModal();};
  const skipTour=()=>{localStorage.setItem('ola:onboarding:v2','seen');help.current?.close();};
  const nextTour=()=>tourStep===tourSteps.length-1?skipTour():setTourStep(step=>step+1);
  const play=(method:'paddle_in'|'perform_trick'|'exit_wave',aggressive=false) => {
    if(method==='paddle_in') audio.play('paddle');
    else if(method==='perform_trick') audio.play(aggressive?'aerial':'carve');
    void game.act(method,aggressive);
  };
  return <main className="game-shell h-screen overflow-hidden">
    <header className="header">
      <div className="brand"><span className="brand-icon"><Icon name="wave" size={35}/></span><div><h1>DOMANDO <em>LA OLA</em></h1><span>UN ARCADE CON SABOR A PURA VIDA</span></div></div>
      <div className="header-right"><span className="network"><i className={game.online?'connected':''}/><span>Stellar <b>Testnet</b></span></span><a className="header-contract-link" href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer" aria-label="Ver contrato en Stellar" title="Ver contrato en Stellar"><Icon name="external" size={14}/><span>Ver contrato</span></a><button className="sound-toggle" aria-label={audio.enabled?'Silenciar sonido':'Activar sonido'} aria-pressed={audio.enabled} onClick={audio.toggle}><Icon name={audio.enabled?'sound':'mute'} size={16}/><span>{audio.enabled?'Sonido activo':'Sonido apagado'}</span></button><button className={`wallet-button ${game.address?'is-connected':''}`} aria-label={game.address?`Wallet conectada ${shortAddress(game.address)}. Toca para desconectar.`:'Conectar wallet'} disabled={game.connecting || busy} onClick={game.address?game.disconnect:game.connect}><Icon name="wallet" size={18}/>{game.connecting?'Conectando…':game.address?<span className="wallet-copy"><strong>Wallet conectada</strong><small>{shortAddress(game.address)}</small></span>:'Conectar wallet'}</button></div>
    </header>
    <div className="game-intro"><span className="tour-invite">¿Primera vez? <small>Conocé el juego en una guía breve.</small></span><button className="rules-button" aria-label="Abrir guía paso a paso de cómo se juega" onClick={startTour}><span>Cómo se juega</span><small>Guía de 5 pasos</small><Icon name="info" size={16}/></button></div>
    <div className="play-layout">
      <section className="play-area" aria-label="Juego">
        <div className="stage-wrap"><Scene level={level} pose={game.pose} pending={busy}/>
          <div className="wave-hud"><div><span>{game.wave?'EN ESTA OLA':'LISTO PARA REMAR'}</span><strong>{game.wave?.points.toLocaleString('es-CR') || '0'}<small>PTS</small></strong></div><div className="wave-level"><span>{game.wave?`${completed}/5 MANIOBRAS COMPLETADAS`:'0/5 MANIOBRAS COMPLETADAS'}</span><div className="level-pips" aria-label={`${completed} de 5 maniobras completadas; sigue la maniobra ${level} de 5`}>{[1,2,3,4,5].map(n=><i key={n} className={`${game.wave && n<=completed?'filled':''} ${n===level?'current':''}`}>{n}</i>)}</div><small className="next-trick">{game.wave?(level===5?'ÚLTIMA MANIOBRA · NIVEL 5 PENDIENTE':`SIGUE MANIOBRA ${level}/5 · NIVEL ${level}`):'SIGUE LA MANIOBRA 1/5 · NIVEL 1'}</small></div></div>
          <div className="ttl-chip" title="Duración lógica de la ola; el TTL físico de la red puede ser mayor"><span className={`live-dot ${game.wave?'connected':''}`}/>{game.wave?`${remaining} ledgers para que rompa`:'15 ledgers · cada ola cuenta'}<div><i style={{width:`${game.wave?Math.min(100,remaining/15*100):100}%`}}/></div></div>
        </div>
        <div className="controls">
          <div className="game-status" role="status" aria-live="polite"><span className={busy?'status-spinner':'status-wave'}>{busy?'':'≈'}</span><p>{game.error || game.message}</p>{game.hash && <div className={`tx-state ${game.txStatus}`}><div className="tx-state-copy">{game.wave && <strong>Run actual <span>{game.wave.level===5?'Maniobra final pendiente':'Siguiente maniobra'} {game.wave.streak+1}/5 · nivel {game.wave.level} · {game.wave.points.toLocaleString('es-CR')} pts · racha {game.wave.streak}</span></strong>}<span>{game.txStatus==='confirmed'?'Transacción confirmada':game.txStatus==='failed'?'Transacción fallida':'Pendiente de confirmación'}</span></div><a href={`${EXPLORER}/tx/${game.hash}`} target="_blank" rel="noreferrer" title="Abrir esta jugada en el explorador de Stellar">Ver en Stellar <Icon name="external" size={13}/></a></div>}</div>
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
    <dialog ref={help} className="help-dialog tour-dialog" aria-labelledby="tour-title" onCancel={event=>{event.preventDefault();skipTour();}}>
      <div className="tour-topline"><span className="session-label">GUÍA DE JUEGO</span><button className="icon-button" aria-label="Saltar guía" onClick={skipTour}><Icon name="close"/></button></div>
      <div className="tour-progress" role="progressbar" aria-label="Progreso de la guía" aria-valuemin={1} aria-valuemax={tourSteps.length} aria-valuenow={tourStep+1}><i style={{width:`${((tourStep+1)/tourSteps.length)*100}%`}}/></div>
      <section className="tour-copy" aria-live="polite"><span className="tour-step-count">{tourSteps[tourStep].eyebrow}</span><h2 id="tour-title">{tourSteps[tourStep].title}</h2><p>{tourSteps[tourStep].body}</p><div className="tour-tip"><strong>PARA TENER EN CUENTA</strong><p>{tourSteps[tourStep].tip}</p></div></section>
      <div className="tour-footer"><button className="tour-skip" onClick={skipTour}>Saltar guía</button><div className="tour-nav">{tourStep>0&&<button className="tour-back" onClick={()=>setTourStep(step=>Math.max(0,step-1))}>Atrás</button>}<button className="wallet-button" onClick={nextTour}>{tourStep===tourSteps.length-1?'Empezar a jugar':'Siguiente'}</button></div></div>
      <a className="contract-link" href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer">Ver contrato en Stellar <Icon name="external" size={13}/></a>
    </dialog>
  </main>;
}
