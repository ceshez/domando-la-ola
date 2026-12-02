'use client';
import { useState } from 'react';
import type { LeaderboardEntry, PlayerStats } from '@/bindings/src';
import type { ChainEvent } from '@/lib/chain';
import { EXPLORER, shortAddress } from '@/lib/config';
import { Icon } from './icon';
const eventNames: Record<string,string> = {wave_started:'Entró al agua',trick_landed:'Maniobra lograda',wipeout:'¡Al agua!',wave_exited:'Puntos guardados'};
export function Panels({address,stats,board,events,online}: {address?:string;stats?:PlayerStats;board:LeaderboardEntry[];events:ChainEvent[];online:boolean}) {
  const [tab,setTab] = useState('record');
  return <aside className="sidebar" aria-label="Resultados on-chain">
    <div className="mobile-tabs" role="tablist" aria-label="Resultados">
      {[['record','Tu récord'],['ranking','Top 5'],['events','En vivo']].map(([id,label]) => <button role="tab" id={`tab-${id}`} aria-controls={`panel-${id}`} aria-selected={tab===id} key={id} onClick={()=>setTab(id)}>{label}</button>)}
    </div>
    <section id="panel-record" className={`side-section personal ${tab==='record'?'selected':''}`}>
      <div className="section-heading"><h2><Icon name="flag" size={17}/> Tu récord</h2><span className="storage-tag" title="Perfil guardado en almacenamiento Persistent">PERSISTENT</span></div>
      <div className="personal-score"><strong>{stats?.best_wave.toLocaleString('es-CR') || '0'}</strong><span>PTS<small>Mejor ola guardada</small></span><div className="record-mark"><Icon name="trophy" size={30}/></div></div>
      <div className="personal-stats"><div><strong>{stats?.total_points.toLocaleString('es-CR') || '0'}</strong><span>Acumulados</span></div><div><strong>{stats?.saved_waves.toString() || '0'}</strong><span>Olas guardadas</span></div><div><strong>{stats?.perfect_waves.toString() || '0'}</strong><span>Perfectas</span></div></div>
      <p className="record-note">{address ? `Tu tabla: ${shortAddress(address)}` : 'Conectá tu wallet y dejá tu marca.'}</p>
    </section>
    <section id="panel-ranking" className={`side-section ranking ${tab==='ranking'?'selected':''}`}>
      <div className="section-heading"><h2><Icon name="trophy" size={17}/> Top 5 global</h2><span className="storage-tag" title="Ranking guardado en almacenamiento Instance">INSTANCE</span></div>
      <div className="ranking-label"><span>SURFISTA</span><span>MEJOR OLA</span></div>
      <ol className="leaderboard">{Array.from({length:5},(_,i) => {
        const entry=board[i];
        return <li key={i} className={entry?.player===address?'own-score':''}><span className={`rank rank-${i}`}>{String(i+1).padStart(2,'0')}</span><span className="rank-player">{entry ? shortAddress(entry.player) : 'Tu lugar te espera'}{entry?.player===address && <small> VOS</small>}</span><strong>{entry ? entry.score.toLocaleString('es-CR') : '—'}<small>{entry ? ' pts' : ''}</small></strong></li>;
      })}</ol>
      <p className="ranking-note">Una gran ola puede cambiarlo todo.</p>
    </section>
    <section id="panel-events" className={`side-section live-events ${tab==='events'?'selected':''}`}>
      <div className="section-heading"><h2><span className={`live-dot ${online?'connected':''}`}/> Desde el agua</h2><span className="live-label">ON-CHAIN</span></div>
      {events.length ? <ul>{events.map(event=><li key={event.id}><span className={`event-mark ${event.name==='wipeout'?'fall':''}`}>{event.name==='wipeout'?'×':'≈'}</span><div><strong>{event.perfect?'¡Ola perfecta!':eventNames[event.name] || event.name}</strong><a href={`${EXPLORER}/tx/${event.hash}`} target="_blank" rel="noreferrer">{shortAddress(event.player)} · ledger {event.ledger.toLocaleString('es-CR')}</a></div>{event.points>0 && <span className="event-points">{event.name==='wipeout'?'−':'+'}{event.points}</span>}</li>)}</ul> : <div className="events-empty"><Icon name="wave" size={28}/><p>{online?'El mar está tranquilo.':'Conectando con Stellar…'}<span>Las próximas jugadas aparecerán acá.</span></p></div>}
    </section>
    <div className="sidebar-foot"><span>Hecho para jugar. Pura vida.</span><span className="costa-rica" aria-label="Costa Rica"/></div>
  </aside>;
}
