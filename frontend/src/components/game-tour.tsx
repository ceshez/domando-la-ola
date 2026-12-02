'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { CONTRACT_ID, EXPLORER } from '@/lib/config';

const steps = [
  { targets: ['.header .wallet-button'], title: 'Conectá tu wallet', body: 'Este botón conecta tu wallet a Stellar Testnet. Si necesitás XLM de prueba, usá Friendbot después de conectar.', action: 'Ver cómo remar' },
  { targets: ['.action.paddle'], title: 'Empezá una corrida', body: 'Tocá Remar para entrar al agua. Empezás sin maniobras completadas. Probalo ahora con esta ola de demostración.', action: 'Probar Remar' },
  { targets: ['.action.carving', '.action.aerial'], title: 'Surfeá a tu manera', body: 'Elegí una de las dos: Carving tiene menor riesgo; Tubo da una recompensa mayor. En esta demo la maniobra siempre aterriza para mostrarte cómo seguir.', action: 'Probar Carving' },
  { targets: ['.action.exit'], title: 'Decidí cuándo volver a la orilla', body: 'Ya aterrizaste una maniobra. Tocá Salir de la Ola para guardar. En una partida real, caer pierde lo pendiente; completar las cinco maniobras guarda una Ola Perfecta.', action: 'Probar Salir de la Ola' },
  { targets: ['.header-contract-link'], title: 'Verificá el juego en Stellar', body: 'Ver contrato abre el contrato real y sus eventos. Después de cada jugada real, Ver en Stellar abre su transacción. La demo terminó: sus puntos no se guardan en tu perfil.', action: 'Terminar guía' },
];
type Box = { left: number; top: number; width: number; height: number };

export function GameTour({ step, onStep, onClose, onTrick }: { step: number; onStep: (step: number) => void; onClose: () => void; onTrick: (aggressive: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<{ boxes: Box[]; left: number; top: number; arrow: number; below: boolean } | null>(null);
  const current = steps[step];
  const advance = () => step === steps.length - 1 ? onClose() : step === 2 ? onTrick(false) : onStep(step + 1);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const modal = dialog.current;
    modal?.showModal();
    return () => { modal?.close(); previous?.focus({ preventScroll: true }); };
  }, []);

  useLayoutEffect(() => {
    const targets = current.targets.map(selector => document.querySelector<HTMLElement>(selector)).filter((target): target is HTMLElement => !!target);
    targets[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const measure = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const boxes = targets.map(target => {
        const rect = target.getBoundingClientRect();
        return { left: Math.max(4, rect.left - 4), top: Math.max(4, rect.top - 4), width: Math.min(rect.width + 8, width - 8), height: rect.height + 8 };
      });
      if (!boxes.length) return;
      const leftEdge = Math.min(...boxes.map(box => box.left));
      const rightEdge = Math.max(...boxes.map(box => box.left + box.width));
      const topEdge = Math.min(...boxes.map(box => box.top));
      const bottomEdge = Math.max(...boxes.map(box => box.top + box.height));
      const cardWidth = Math.min(350, width - 24);
      const cardHeight = card.current?.offsetHeight || 290;
      const below = height - bottomEdge >= cardHeight + 28;
      const center = (leftEdge + rightEdge) / 2;
      const left = Math.max(12, Math.min(width - cardWidth - 12, center - cardWidth / 2));
      const top = Math.max(12, Math.min(height - cardHeight - 12, below ? bottomEdge + 18 : topEdge - cardHeight - 18));
      setGeometry({ boxes, left, top, below, arrow: Math.max(20, Math.min(cardWidth - 20, center - left)) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    targets.forEach(target => observer.observe(target));
    if (card.current) observer.observe(card.current);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [current]);

  useEffect(() => { card.current?.focus({ preventScroll: true }); }, [step]);

  return <dialog ref={dialog} className="spotlight-tour" aria-labelledby="tour-title" aria-describedby="tour-body" onCancel={event => { event.preventDefault(); onClose(); }}>
    <svg className="tour-shade" aria-hidden="true" width="100%" height="100%">
      <defs><mask id="tour-cutouts"><rect width="100%" height="100%" fill="white"/>{geometry?.boxes.map((box, index) => <rect key={index} width={box.width} height={box.height} x={box.left} y={box.top} rx="10" fill="black"/>)}</mask></defs>
      <rect width="100%" height="100%" fill="oklch(.1 .02 200 / .84)" mask="url(#tour-cutouts)"/>
    </svg>
    {geometry?.boxes.map((box, index) => step === 4
      ? <a key={index} className="tour-target" style={box} href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer" aria-label="Ver contrato real en Stellar"/>
      : <button key={index} className="tour-target" style={box} aria-label={step === 0 ? 'Continuar a Remar sin conectar una wallet en la demo' : step === 1 ? 'Probar Remar en la demo' : step === 2 ? `Probar ${index === 0 ? 'Carving Seguro' : 'Tubo Aéreo'} en la demo` : 'Probar Salir de la Ola en la demo'} onClick={() => step === 2 ? onTrick(index === 1) : advance()}/>)}
    <div ref={card} tabIndex={-1} className={`spotlight-card ${geometry?.below ? 'below' : 'above'}`} style={{ left: geometry?.left ?? 12, top: geometry?.top ?? 100, visibility: geometry ? 'visible' : 'hidden', '--arrow-left': `${geometry?.arrow ?? 30}px` } as CSSProperties}>
      <div className="spotlight-top"><span>Guía · {step + 1} de {steps.length}</span><button onClick={onClose} aria-label="Saltar guía">Saltar ×</button></div>
      <span className="demo-label">Demostración · sin firmas</span>
      <h2 id="tour-title">{current.title}</h2><p id="tour-body">{current.body}</p>
      <div className="spotlight-nav">{step > 0 && <button className="tour-back" onClick={() => onStep(step - 1)}>Atrás</button>}<button className="wallet-button" onClick={advance}>{current.action}</button></div>
    </div>
  </dialog>;
}
