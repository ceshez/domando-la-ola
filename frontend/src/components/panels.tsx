'use client';
import { useRef, useState } from 'react';
import type { LeaderboardEntry, PlayerStats } from '@/bindings/src';
import { reconstructRuns, type ChainEvent, type WaveRun } from '@/lib/chain';
import { EXPLORER, shortAddress } from '@/lib/config';
import { Icon } from './icon';

const eventNames: Record<string,string> = {wave_started:'Entró al agua',trick_landed:'Maniobra lograda',wipeout:'¡Al agua!',wave_exited:'Puntos guardados'};
const runNames: Record<WaveRun['status'],string> = {active:'En curso',saved:'Guardada',perfect:'Ola perfecta',wipeout:'Caída',interrupted:'Sin cierre registrado'};

function HistoryContents({address,runs,historyCursor,historyLoaded,historyLoading,historyLimited,historyError,loadMoreHistory}: {address?:string;runs:WaveRun[];historyCursor?:string;historyLoaded:boolean;historyLoading:boolean;historyLimited:boolean;historyError:string;loadMoreHistory:()=>void}) {
  return <>
    {!address ? <div className="events-empty"><p>Conectá tu wallet para ver tus olas.</p></div> : <>
      <p className="history-note">Eventos de Stellar guardados también en este navegador.</p>
      {historyLimited && <p className="history-warning">El RPC limitó la consulta al historial reciente.</p>}
      {historyError && <p className="history-warning" role="status">{historyError}</p>}
      {runs.length ? <ol className="run-list">{runs.map(run=><li key={run.id}>
        <div className="run-heading"><strong>{runNames[run.status]}</strong><span>{run.points.toLocaleString('es-CR')} pts</span></div>
        <small>Ledger {run.startedLedger.toLocaleString('es-CR')}{run.endedLedger ? ` · ${run.tricks} maniobra${run.tricks===1?'':'s'}` : ` · nivel ${Math.min(5,run.tricks+1)}`}</small>
        {run.hash && <a href={`${EXPLORER}/tx/${run.hash}`} target="_blank" rel="noreferrer">Ver TX <span>{run.hash.slice(0,8)}…</span></a>}
      </li>)}</ol> : <div className="events-empty"><p>{historyLoaded?'Todavía no hay corridas registradas.':'Cargá el historial de tu wallet.'}<span>Las olas aparecen al remar y terminar.</span></p></div>}
      <button className="history-load" onClick={loadMoreHistory} disabled={historyLoading || (historyLoaded && !historyCursor)}>{historyLoading?'Consultando Stellar…':!historyLoaded?'Cargar historial':historyCursor?'Cargar más olas':'Historial consultado'}</button>
      <small className="history-footnote">El RPC puede conservar solo una parte de eventos antiguos. La caché local guarda las corridas que ya consultaste.</small>
    </>}
  </>;
}

export function Panels({address,stats,board,events,history,historyCursor,historyLoaded,historyLoading,historyLimited,historyError,loadMoreHistory,online}: {address?:string;stats?:PlayerStats;board:LeaderboardEntry[];events:ChainEvent[];history:ChainEvent[];historyCursor?:string;historyLoaded:boolean;historyLoading:boolean;historyLimited:boolean;historyError:string;loadMoreHistory:()=>void;online:boolean}) {
  const [tab,setTab] = useState('record');
  const historyDialog=useRef<HTMLDialogElement>(null);
  const runs=reconstructRuns(history);
  const historyProps={address,runs,historyCursor,historyLoaded,historyLoading,historyLimited,historyError,loadMoreHistory};
  return <aside className="sidebar" aria-label="Resultados on-chain">
    <div className="mobile-tabs" role="tablist" aria-label="Resultados">
      {[['record','Récord'],['ranking','Top 5'],['events','En vivo'],['history','Mis olas']].map(([id,label]) => <button role="tab" id={`tab-${id}`} aria-controls={`panel-${id}`} aria-selected={tab===id} key={id} onClick={()=>setTab(id)}>{label}</button>)}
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
        return <li key={i} className={address && entry?.player===address?'own-score':''}><span className={`rank rank-${i}`}>{String(i+1).padStart(2,'0')}</span><span className="rank-player">{entry ? shortAddress(entry.player) : 'Tu lugar te espera'}{address && entry?.player===address && <small> VOS</small>}</span><strong>{entry ? entry.score.toLocaleString('es-CR') : '—'}<small>{entry ? ' pts' : ''}</small></strong></li>;
      })}</ol>
      <p className="ranking-note">Una gran ola puede cambiarlo todo.</p>
    </section>
    <section id="panel-events" className={`side-section live-events ${tab==='events'?'selected':''}`}>
      <div className="section-heading"><h2><span className={`live-dot ${online?'connected':''}`}/> Desde el agua</h2><button className="history-open" onClick={()=>historyDialog.current?.showModal()}>Ver todos</button></div>
      {events.length ? <ul>{events.map(event=><li key={event.id}><span className={`event-mark ${event.name==='wipeout'?'fall':''}`}>{event.name==='wipeout'?'×':'≈'}</span><div><strong>{event.perfect?'¡Ola perfecta!':eventNames[event.name] || event.name}</strong><a href={`${EXPLORER}/tx/${event.hash}`} target="_blank" rel="noreferrer">{shortAddress(event.player)} · ledger {event.ledger.toLocaleString('es-CR')}</a></div>{event.points>0 && <span className="event-points">{event.name==='wipeout'?'−':'+'}{event.points}</span>}</li>)}</ul> : <div className="events-empty"><Icon name="wave" size={28}/><p>{online?'El mar está tranquilo.':'Conectando con Stellar…'}<span>Las próximas jugadas aparecerán acá.</span></p></div>}
    </section>
    <section id="panel-history" className={`side-section history-panel ${tab==='history'?'selected':''}`} aria-labelledby="tab-history">
      <div className="section-heading"><h2>Mis olas</h2><span className="live-label">TU WALLET</span></div>
      <HistoryContents {...historyProps}/>
    </section>
    <div className="sidebar-foot"><span>Hecho para jugar. Pura vida.</span><span className="costa-rica" aria-label="Costa Rica"/></div>
    <dialog ref={historyDialog} className="history-dialog">
      <button className="icon-button dialog-close" aria-label="Cerrar historial" onClick={()=>historyDialog.current?.close()}><Icon name="close"/></button>
      <div className="section-heading"><h2>Mis olas</h2><span className="live-label">TU HISTORIAL ON-CHAIN</span></div>
      <HistoryContents {...historyProps}/>
    </dialog>
  </aside>;
}
