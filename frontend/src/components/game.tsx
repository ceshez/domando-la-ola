'use client';
import { useRef } from 'react';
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
  return <main className="game-shell h-screen overflow-hidden">
    <header className="header">
      <div className="brand"><span className="brand-icon"><Icon name="wave" size={35}/></span><div><h1>DOMANDO <em>LA OLA</em></h1><span>UN ARCADE CON SABOR A PURA VIDA</span></div></div>
      <div className="header-right"><span className="network"><i className={game.online?'connected':''}/><span>Stellar <b>Testnet</b></span></span><button className="icon-button help-button" aria-label="Cómo jugar" onClick={()=>help.current?.showModal()}><Icon name="info"/></button><button className="wallet-button" disabled={game.connecting || busy} onClick={game.address?game.disconnect:game.connect}><Icon name="wallet" size={18}/>{game.connecting?'Conectando…':game.address?shortAddress(game.address):'Conectar wallet'}</button></div>
    </header>
    <div className="game-intro"><div><span className="session-label">SURF SESSION</span><h2>Una ola. Cinco niveles. <em>Tu decisión.</em></h2></div><button className="rules-button" onClick={()=>help.current?.showModal()}>¿Primera vez en el agua? <Icon name="info" size={16}/></button></div>
    <div className="play-layout">
      <section className="play-area" aria-label="Juego">
        <div className="stage-wrap"><Scene level={level} pose={game.pose} pending={busy}/>
          <div className="wave-hud"><div><span>{game.wave?'EN ESTA OLA':'LISTO PARA REMAR'}</span><strong>{game.wave?.points.toLocaleString('es-CR') || '0'}<small>PTS</small></strong></div><div className="wave-level"><span>NIVEL DE LA OLA</span><div className="level-pips" aria-label={`Nivel ${level} de 5`}>{[1,2,3,4,5].map(n=><i key={n} className={game.wave && n<=level?'filled':''}>{n}</i>)}</div></div></div>
          <div className="ttl-chip" title="Duración lógica de la ola; el TTL físico de la red puede ser mayor"><span className={`live-dot ${game.wave?'connected':''}`}/>{game.wave?`${remaining} ledgers para que rompa`:'50 ledgers · cada ola cuenta'}<div><i style={{width:`${game.wave?remaining*2:100}%`}}/></div></div>
        </div>
        <div className="controls">
          <div className="game-status" role="status" aria-live="polite"><span className={busy?'status-spinner':'status-wave'}>{busy?'':'≈'}</span><p>{game.error || game.message}</p>{game.hash && <a href={`${EXPLORER}/tx/${game.hash}`} target="_blank" rel="noreferrer" title="Ver última transacción">Ver tx</a>}</div>
          <div className="action-grid">
            <button className="action paddle" disabled={!canPlay || !!game.wave} onClick={()=>game.act('paddle_in')}><Icon name="wave" size={24}/><span>Remar<small>Empezá una ola</small></span><kbd>01</kbd></button>
            <button className="action carving" disabled={!canPlay || !game.wave} onClick={()=>game.act('perform_trick',false)}><Icon name="wave" size={24}/><span>Carving Seguro<small>{chance(level,false)}% acierto · +{100*level} pts</small></span></button>
            <button className="action aerial" disabled={!canPlay || !game.wave} onClick={()=>game.act('perform_trick',true)}><Icon name="bolt" size={24}/><span>Tubo Aéreo<small>{chance(level,true)}% acierto · ×2 puntos</small></span></button>
            <button className="action exit" disabled={!canPlay || !game.wave?.points} onClick={()=>game.act('exit_wave')}><Icon name="exit" size={24}/><span>Salir de la Ola<small>Guardá tus puntos</small></span></button>
          </div>
          <div className="controls-foot"><span>{!game.address?'Conectá tu wallet para entrar al agua.':busy?'Tu jugada se resuelve al confirmar en Stellar.':'Cada maniobra requiere tu firma. Si caés, perdés los puntos de esta ola.'}</span>{game.address && <button onClick={game.fund} disabled={game.funding || busy}>{game.funding?'Fondeando…':'XLM de prueba · Friendbot'}</button>}</div>
        </div>
      </section>
      <Panels address={game.address} stats={game.snapshot.stats} board={game.snapshot.board} events={game.events} online={game.online}/>
    </div>
    <footer className="footer"><span><Icon name="wave" size={14}/> PLAYA HERMOSA, COSTA RICA</span><span>Sin apuestas. Solo olas y puntos.</span><button className="sound-toggle" aria-label={audio.enabled?'Silenciar sonido':'Activar sonido'} aria-pressed={audio.enabled} onClick={audio.toggle}><Icon name={audio.enabled?'sound':'mute'} size={15}/><span>{audio.enabled?'Sonido activo':'Sonido apagado'}</span></button><a href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer">Contrato en Testnet</a></footer>
    <dialog ref={help} className="help-dialog"><button className="icon-button dialog-close" aria-label="Cerrar ayuda" onClick={()=>help.current?.close()}><Icon name="close"/></button><span className="session-label">ANTES DE REMAR</span><h2>Leé la ola. Elegí tu momento.</h2><ol><li><strong>Conectá tu wallet en Testnet.</strong> Freighter/Varial, xBull o Lobstr. Friendbot te da XLM de prueba para las comisiones.</li><li><strong>Remá y elegí una maniobra.</strong> Carving suma puntos; Tubo duplica tu puntaje, con un mínimo de 200.</li><li><strong>Decidí cuándo salir.</strong> Guardá tus puntos antes de caer. Superar los cinco niveles guarda una Ola Perfecta automáticamente.</li></ol><p>Cada acierto renueva los 50 ledgers de la ola, unos cuatro minutos. El contador sigue a la red, no al reloj del navegador. El Top 5 premia tu mejor ola guardada.</p><p className="help-note">En celular, xBull puede abrir su PWA. Freighter/Varial y Lobstr dependen de una extensión compatible. Ninguna jugada usa dinero real.</p><button className="wallet-button" onClick={()=>help.current?.close()}>Entendido, ¡pura vida!</button></dialog>
  </main>;
}
