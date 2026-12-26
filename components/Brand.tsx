import { useId } from 'react';
export function BrandMark({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="10" y1="12" x2="53" y2="53" gradientUnits="userSpaceOnUse">
      <stop stopColor="#d1b6ff"/><stop offset=".48" stopColor="#a078ff"/><stop offset="1" stopColor="#6555ec"/>
    </linearGradient></defs>
    <path d="M11 47l4 4 11-6V31l17 20 10-6 4 4-10 6-21-24v15l-11 6z" fill="#5941a1"/>
    <path d="M11 47V19l11-6 21 25V19l10-6v32l-10 6-21-25v15z" fill={`url(#${id})`}/>
    <path d="M43 19l10-6 4 4-10 6z" fill="#d2b8ff" fillOpacity=".8"/>
    <path d="M22 13v13l21 25V38z" fill="#b592ff" fillOpacity=".7"/>
    <path d="M11 19l11-6v13l-11 6z" fill="#d2b9ff" fillOpacity=".55"/>
  </svg>;
}
export function HeroMark() {
  return <div className="hero-art" aria-hidden="true">
    <svg className="orbit" viewBox="0 0 240 140" fill="none">
      <ellipse cx="120" cy="70" rx="91" ry="42" transform="rotate(-20 120 70)" stroke="#8d70d7" strokeOpacity=".34"/>
      <ellipse cx="120" cy="70" rx="70" ry="51" transform="rotate(30 120 70)" stroke="#8d70d7" strokeOpacity=".19"/>
      <path d="M22 72h9m-4-4v8M207 38h8m-4-4v8" stroke="#ad92ef" strokeOpacity=".65" strokeLinecap="round"/>
      <circle cx="45" cy="91" r="2.5" fill="#ad8cff"/><circle cx="190" cy="43" r="2" fill="#c8b1ff"/>
      <circle cx="163" cy="115" r="1.5" fill="#8b6ee0"/><circle cx="63" cy="34" r="1.5" fill="#8b6ee0"/>
    </svg>
    <div className="hero-mark"><BrandMark /></div>
  </div>;
}
