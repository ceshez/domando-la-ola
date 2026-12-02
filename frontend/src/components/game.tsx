'use client';
import { useEffect, useRef } from 'react';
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
  const level=game.wave?.level || 1;
  const remaining=game.wave ? Math.max(0,game.wave.expires_at_ledger-game.snapshot.ledger) : 0;
  const busy=game.stage!=='idle';
  const canPlay=!!game.address && game.online && !busy;
  useEffect(() => {
    if(localStorage.getItem('ola:tutorial:v1')) return;
    const timer=window.setTimeout(()=>help.current?.showModal(),350);
    localStorage.setItem('ola:tutorial:v1','seen');
    return ()=>window.clearTimeout(timer);
  },[]);
  const play=(method:'paddle_in'|'perform_trick'|'exit_wave',aggressive=false) => {
    if(method==='paddle_in') audio.play('paddle');
    else if(method==='perform_trick') audio.play(aggressive?'aerial':'carve');
    void game.act(method,aggressive);
  };
  return <main className="game-shell h-screen overflow-hidden">
    <header className="header">
      <div className="brand"><span className="brand-icon"><Icon name="wave" size={35}/></span><div><h1>DOMANDO <em>LA OLA</em></h1><span>UN ARCADE CON SABOR A PURA VIDA</span></div></div>
      <div className="header-right"><span className="network"><i className={game.online?'connected':''}/><span>Stellar <b>Testnet</b></span></span><button className="sound-toggle" aria-label={audio.enabled?'Silenciar sonido':'Activar sonido'} aria-pressed={audio.enabled} onClick={audio.toggle}><Icon name={audio.enabled?'sound':'mute'} size={16}/><span>{audio.enabled?'Sonido activo':'Sonido apagado'}</span></button><button className="icon-button help-button" aria-label="Cómo jugar" onClick={()=>help.current?.showModal()}><Icon name="info"/></button><button className={`wallet-button ${game.address?'is-connected':''}`} aria-label={game.address?`Wallet conectada ${shortAddress(game.address)}. Toca para desconectar.`:'Conectar wallet'} disabled={game.connecting || busy} onClick={game.address?game.disconnect:game.connect}><Icon name="wallet" size={18}/>{game.connecting?'Conectando…':game.address?<span className="wallet-copy"><strong>Wallet conectada</strong><small>{shortAddress(game.address)}</small></span>:'Conectar wallet'}</button></div>
    </header>
    <div className="game-intro"><button className="rules-button" onClick={()=>help.current?.showModal()}>¿Cómo se juega? <Icon name="info" size={16}/></button></div>
    <div className="play-layout">
      <section className="play-area" aria-label="Juego">
        <div className="stage-wrap"><Scene level={level} pose={game.pose} pending={busy}/>
          <div className="wave-hud"><div><span>{game.wave?'EN ESTA OLA':'LISTO PARA REMAR'}</span><strong>{game.wave?.points.toLocaleString('es-CR') || '0'}<small>PTS</small></strong></div><div className="wave-level"><span>NIVEL DE LA OLA</span><div className="level-pips" aria-label={`Nivel ${level} de 5`}>{[1,2,3,4,5].map(n=><i key={n} className={game.wave && n<=level?'filled':''}>{n}</i>)}</div></div></div>
          <div className="ttl-chip" title="Duración lógica de la ola; el TTL físico de la red puede ser mayor"><span className={`live-dot ${game.wave?'connected':''}`}/>{game.wave?`${remaining} ledgers para que rompa`:'15 ledgers · cada ola cuenta'}<div><i style={{width:`${game.wave?Math.min(100,remaining/15*100):100}%`}}/></div></div>
        </div>
        <div className="controls">
          <div className="game-status" role="status" aria-live="polite"><span className={busy?'status-spinner':'status-wave'}>{busy?'':'≈'}</span><p>{game.error || game.message}</p>{game.hash && <div className={`tx-state ${game.txStatus}`}><div className="tx-state-copy">{game.wave && <strong>Run actual <span>Nivel {game.wave.level}/5 · {game.wave.points.toLocaleString('es-CR')} pts · racha {game.wave.streak}</span></strong>}<span>{game.txStatus==='confirmed'?'Transacción confirmada':game.txStatus==='failed'?'Transacción fallida':'Pendiente de confirmación'}</span></div><a href={`${EXPLORER}/tx/${game.hash}`} target="_blank" rel="noreferrer" title="Abrir esta jugada en el explorador de Stellar">Ver en Stellar <Icon name="external" size={13}/></a></div>}</div>
          <div className="action-grid">
            <button className="action paddle" disabled={!canPlay || !!game.wave} onClick={()=>play('paddle_in')}><Icon name="wave" size={24}/><span>Remar<small>Empezá una ola</small></span><kbd>01</kbd></button>
            <button className="action carving" disabled={!canPlay || !game.wave} onClick={()=>play('perform_trick',false)}><Icon name="wave" size={24}/><span>Carving Seguro<small>{chance(level,false)}% acierto · +{100*level} pts</small></span></button>
            <button className="action aerial" disabled={!canPlay || !game.wave} onClick={()=>play('perform_trick',true)}><Icon name="bolt" size={24}/><span>Tubo Aéreo<small>{chance(level,true)}% acierto · ×2 puntos</small></span></button>
            <button className="action exit" disabled={!canPlay || !game.wave?.points} onClick={()=>play('exit_wave')}><Icon name="exit" size={24}/><span>Salir de la Ola<small>Guardá tus puntos</small></span></button>
          </div>
          <div className="controls-foot"><span>{!game.address?'Conectá tu wallet para entrar al agua.':busy?'Tu jugada se resuelve al confirmar en Stellar.':'Cada maniobra requiere tu firma. Si caés, perdés los puntos de esta ola.'}</span>{game.address && <button onClick={game.fund} disabled={game.funding || busy}>{game.funding?'Fondeando…':'XLM de prueba · Friendbot'}</button>}</div>
        </div>
      </section>
      <Panels address={game.address} stats={game.snapshot.stats} board={game.snapshot.board} events={game.events} history={game.history} historyCursor={game.historyCursor} historyLoaded={game.historyLoaded} historyLoading={game.historyLoading} historyLimited={game.historyLimited} historyError={game.historyError} loadMoreHistory={game.loadMoreHistory} online={game.online}/>
    </div>
    <dialog ref={help} className="help-dialog"><button className="icon-button dialog-close" aria-label="Cerrar ayuda" onClick={()=>help.current?.close()}><Icon name="close"/></button><span className="session-label">ANTES DE REMAR</span><h2>Leé la ola. Elegí tu momento.</h2><ol><li><strong>Conectá tu wallet en Testnet.</strong> Freighter/Varial, xBull o Lobstr. Friendbot te da XLM de prueba para las comisiones.</li><li><strong>Remá y elegí una maniobra.</strong> Carving suma puntos; Tubo duplica tu puntaje, con un mínimo de 200.</li><li><strong>Decidí cuándo salir.</strong> Guardá tus puntos antes de caer. Superar los cinco niveles guarda una Ola Perfecta automáticamente.</li></ol><p>Cada acierto renueva los 15 ledgers de la ola (cerca de un minuto, según la red). El contador sigue a Stellar, no al reloj del navegador. El Top 5 premia tu mejor ola guardada.</p><p className="help-note">Una acción on-chain requiere tu firma; los resultados se muestran al confirmar la transacción. En celular, xBull puede abrir su PWA. Freighter/Varial y Lobstr dependen de una extensión compatible. Ninguna jugada usa dinero real.</p><a className="contract-link" href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer">Ver contrato en Stellar <Icon name="external" size={13}/></a><button className="wallet-button" onClick={()=>help.current?.close()}>Entendido, ¡pura vida!</button></dialog>
  </main>;
}
