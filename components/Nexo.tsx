import { useId } from 'react';

/** NEXO, o robô da Nexora. */
export function Nexo() {
  const id = useId().replace(/:/g, '');
  const fill = (name: string) => `url(#${id}${name})`;
  return <svg className="nexo" viewBox="0 0 200 224" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'shell'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".6" stopColor="#dcdcf2"/><stop offset="1" stopColor="#a7a5cf"/></linearGradient>
      <linearGradient id={id + 'violet'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c3a8ff"/><stop offset="1" stopColor="#6547d9"/></linearGradient>
      <linearGradient id={id + 'visor'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2b2450"/><stop offset="1" stopColor="#100e22"/></linearGradient>
      <radialGradient id={id + 'glow'}><stop stopColor="#8b5cf6" stopOpacity=".75"/><stop offset="1" stopColor="#8b5cf6" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse className="nexo-shadow" cx="100" cy="212" rx="46" ry="8" fill={fill('glow')}/>
    <g className="nexo-float">
      {/* antena */}
      <path d="M100 34V18" stroke="#b6a3ee" strokeWidth="5" strokeLinecap="round"/>
      <circle className="nexo-beacon" cx="100" cy="14" r="17" fill={fill('glow')}/>
      <circle cx="100" cy="14" r="7" fill={fill('violet')}/>
      {/* braços: o direito acena */}
      <rect x="35" y="140" width="20" height="40" rx="10" transform="rotate(20 45 150)" fill={fill('shell')}/>
      <g className="nexo-wave"><rect x="149" y="108" width="20" height="42" rx="10" transform="rotate(36 159 129)" fill={fill('shell')}/></g>
      {/* corpo */}
      <path d="M57 138c0-8 7-13 15-13h56c8 0 15 5 15 13l-3 27c-3 20-20 32-40 32s-37-12-40-32z" fill={fill('shell')}/>
      <circle cx="100" cy="160" r="21" fill={fill('visor')}/>
      <path d="M91 170v-20l5-2 9 12v-10l5-2v20l-5 2-9-12v10z" fill={fill('violet')}/>
      {/* cabeça */}
      <rect x="26" y="66" width="18" height="34" rx="9" fill={fill('violet')}/>
      <rect x="156" y="66" width="18" height="34" rx="9" fill={fill('violet')}/>
      <rect x="37" y="33" width="126" height="98" rx="44" fill={fill('shell')}/>
      <rect x="50" y="49" width="100" height="66" rx="30" fill={fill('visor')}/>
      <g className="nexo-eyes" fill="#8ff0ff"><rect x="70" y="67" width="15" height="22" rx="7.5"/><rect x="115" y="67" width="15" height="22" rx="7.5"/></g>
      <path d="M90 99q10 8 20 0" stroke="#8ff0ff" strokeWidth="4" strokeLinecap="round"/>
      <path d="M64 61q10-7 26-7" stroke="#fff" strokeOpacity=".22" strokeWidth="5" strokeLinecap="round"/>
    </g>
  </svg>;
}
