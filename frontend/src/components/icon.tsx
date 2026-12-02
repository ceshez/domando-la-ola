export function Icon({name, size=20}: {name:string;size?:number}) {
  const paths: Record<string, React.ReactNode> = {
    wave:<><path d="M2 16c3-9 9-11 12-5-5-1-6 5-2 6 4 1 6-3 10-2M2 20c4-3 7 2 11 0s6-1 9-1"/></>,
    wallet:<><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V6l14-3v2m4 6h-6v5h6m-3-2.5h.1"/></>,
    trophy:<><path d="M7 3h10v5c0 8-10 8-10 0V3Zm0 2H3v3q0 4 5 4m9-7h4v3q0 4-5 4M12 14v6m-5 1h10"/></>,
    bolt:<path d="m13 2-9 12h7l-1 8 10-13h-8l1-7Z"/>,
    exit:<><path d="M10 3H4v18h6m4-14 5 5-5 5m-6-5h11"/></>,
    sound:<><path d="M3 9h4l5-5v16l-5-5H3V9Zm13-2q5 5 0 10m3-13q8 8 0 16"/></>,
    mute:<><path d="M3 9h4l5-5v16l-5-5H3V9Zm13 0 6 6m0-6-6 6"/></>,
    info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></>,
    close:<path d="m6 6 12 12M6 18 18 6"/>,
    flag:<><path d="M5 22V3q4-3 8 0t7 0v11q-4 3-8 0t-7 0"/></>,
    external:<><path d="M14 3h7v7m0-7-9 9"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.wave}</svg>;
}
