'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Columns2, Download, Eye, History, Pencil, Save, Send, X } from 'lucide-react';
import { Markdown } from './Markdown';

type Kind = 'document' | 'code' | 'table' | 'diagram';
type Version = { at: number; content: string };
type Doc = { title: string; kind: Kind; content: string; versions: Version[] };
export type CanvasSeed = { content: string; title?: string };
function infer(seed?: CanvasSeed): Doc {
  const content = seed?.content || '';
  const code = /^\s*```([\w-]*)\n([\s\S]*?)\n```\s*$/.exec(content);
  const kind: Kind = code ? (code[1] === 'mermaid' ? 'diagram' : 'code') : /^\s*\|.+\n\s*\|?\s*:?-{3}/.test(content) ? 'table' : 'document';
  const text = code ? code[2] : content;
  return { title: seed?.title || 'Documento Canvas', kind, content: text, versions: [{ at: Date.now(), content: text }] };
}
export function Canvas({ scope, seed, ephemeral = false, onClose, onSend, onWidth }: {
  scope: string; seed?: CanvasSeed; ephemeral?: boolean; onClose: () => void; onSend: (text: string) => void; onWidth: (width: number) => void;
}) {
  const key = 'nexora.canvas.v1.' + scope;
  const [doc, setDoc] = useState<Doc>(() => {
    try { const saved = ephemeral ? null : localStorage.getItem(key); if (saved) return JSON.parse(saved); } catch {}
    return infer(seed);
  });
  const [view, setView] = useState<'edit' | 'preview' | 'history'>('edit');
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState('');
  const [saved, setSaved] = useState(false);
  const [width, setWidth] = useState(46);
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { try { if (!ephemeral) localStorage.setItem(key, JSON.stringify(doc)); } catch {} }, [doc, key, ephemeral]);
  const change = (patch: Partial<Doc>) => { setDoc(d => ({ ...d, ...patch })); setSaved(false); };
  function save() {
    setDoc(d => ({ ...d, versions: d.versions.at(-1)?.content === d.content ? d.versions : [...d.versions, { at: Date.now(), content: d.content }] }));
    setSaved(true);
  }
  function resize(e: React.PointerEvent<HTMLDivElement>) {
    const parent = e.currentTarget.parentElement;
    if (!parent) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      const next = Math.max(30, Math.min(65, (rect.right - ev.clientX) / rect.width * 100));
      setWidth(next); onWidth(next);
    };
    const target = e.currentTarget;
    const end = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', end); };
    target.addEventListener('pointermove', move); target.addEventListener('pointerup', end);
  }
  function exportDoc() {
    const ext = doc.kind === 'table' ? 'csv' : doc.kind === 'diagram' ? 'mmd' : doc.kind === 'code' ? 'txt' : 'md';
    const content = doc.kind === 'table' ? tableRows(doc.content).map(r => r.map(c => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\n') : doc.content;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = (doc.title.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'canvas') + '.' + ext; a.click(); URL.revokeObjectURL(url);
  }
  return <>
    <div className="canvas-divider" role="separator" aria-label="Redimensionar Canvas" aria-orientation="vertical" tabIndex={0} onPointerDown={resize}
      onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const n = Math.max(30, Math.min(65, width + (e.key === 'ArrowLeft' ? 2 : -2))); setWidth(n); onWidth(n); } }}/>
    <aside className="canvas-panel" style={{ '--canvas-width': width + '%' } as React.CSSProperties}>
      <div className="canvas-head"><button className="icon-button canvas-back" title="Voltar ao chat" onClick={onClose}><ArrowLeft size={18}/></button>
        <div><small>NEXORA</small><strong>Canvas</strong></div><button className="icon-button" title="Exportar" aria-label="Exportar Canvas" onClick={exportDoc}><Download size={18}/></button>
        <button className="icon-button" title="Fechar Canvas" aria-label="Fechar Canvas" onClick={onClose}><X size={18}/></button></div>
      <div className="canvas-content">
        <input className="canvas-title" aria-label="Título do documento" value={doc.title} onChange={e => change({ title: e.target.value })}/>
        <div className="canvas-meta"><select value={doc.kind} aria-label="Tipo de conteúdo" onChange={e => change({ kind: e.target.value as Kind })}>
          <option value="document">Documento</option><option value="code">Código</option><option value="table">Tabela</option><option value="diagram">Diagrama</option>
        </select><span>Salvo neste navegador</span></div>
        <div className="canvas-tabs">{([['edit','Editar',Pencil],['preview','Prévia',Eye],['history','Versões',History]] as const).map(([v,label,Icon]) =>
          <button key={v} className={view === v ? 'selected' : ''} onClick={() => setView(v)}><Icon size={15}/>{label}</button>)}</div>
        {view === 'edit' && (doc.kind === 'table' ? <TableEditor content={doc.content} onChange={content => change({ content })}/> :
          <textarea ref={editor} className="canvas-editor" aria-label="Editar conteúdo" value={doc.content} onSelect={e => {
            const el = e.currentTarget; setSelected(el.value.slice(el.selectionStart, el.selectionEnd));
          }} onChange={e => change({ content: e.target.value })} spellCheck={doc.kind === 'document'}/>)}
        {view === 'preview' && <div className="canvas-preview" onMouseUp={() => setSelected(window.getSelection()?.toString() || '')}>
          {doc.kind === 'document' ? <Markdown content={doc.content}/> : doc.kind === 'table' ? <TablePreview content={doc.content}/> : doc.kind === 'diagram' ? <Diagram content={doc.content}/> : <pre>{doc.content}</pre>}
        </div>}
        {view === 'history' && <div className="version-list">
          <label>Comparar com versão<select value={version} onChange={e => setVersion(Number(e.target.value))}>{doc.versions.map((v,i) => <option key={i} value={i}>{i + 1} · {new Date(v.at).toLocaleString()}</option>)}</select></label>
          <div className="version-compare"><div><small>Versão</small><pre>{doc.versions[version]?.content}</pre></div><div><small>Atual</small><pre>{doc.content}</pre></div></div>
          <button className="secondary-button" onClick={() => { if (doc.versions[version]) change({ content: doc.versions[version].content }); }}>Restaurar versão</button>
        </div>}
        <div className="canvas-footer"><button className="secondary-button" onClick={save}><Save size={15}/>{saved ? 'Versão salva' : 'Salvar versão'}</button>
          <button className="secondary-button" disabled={!selected.trim()} onClick={() => { onSend(selected); setSelected(''); }}><Send size={15}/>Enviar trecho</button></div>
      </div>
    </aside>
  </>;
}
function tableRows(content: string): string[][] {
  const lines = content.split('\n').filter(l => l.trim() && !/^[\s|:-]+$/.test(l));
  return lines.length ? lines.map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())) : [['Coluna 1','Coluna 2'],['','']];
}
function TableEditor({ content, onChange }: { content: string; onChange: (s: string) => void }) {
  const rows = tableRows(content); const count = Math.max(...rows.map(r => r.length));
  const write = (next: string[][]) => onChange(next.map((r,i) => '| ' + r.join(' | ') + ' |' + (i === 0 ? '\n| ' + r.map(() => '---').join(' | ') + ' |' : '')).join('\n'));
  return <div className="table-editor"><table><tbody>{rows.map((r,i) => <tr key={i}>{Array.from({length:count},(_,j) => <td key={j}><input aria-label={'Linha ' + (i+1) + ', coluna ' + (j+1)} value={r[j] || ''} onChange={e => {
    const next = rows.map(row => Array.from({length:count},(_,k) => row[k] || '')); next[i][j] = e.target.value.replace(/\|/g, '/'); write(next);
  }}/></td>)}</tr>)}</tbody></table>
    <button className="secondary-button" onClick={() => write([...rows, Array(count).fill('')])}>Adicionar linha</button>
    <button className="secondary-button" onClick={() => write(rows.map(r => [...r,'']))}>Adicionar coluna</button></div>;
}
function TablePreview({ content }: { content: string }) {
  return <div className="table-scroll"><table><tbody>{tableRows(content).map((r,i) => <tr key={i}>{r.map((c,j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
}
function Diagram({ content }: { content: string }) {
  const edges = content.split('\n').filter(l => l.includes('-->')).map(l => l.split('-->').map(s => s.trim().replace(/;$/, '')));
  const label = (s: string) => /\[([^\]]+)\]/.exec(s)?.[1] || s;
  const nodes = [...new Set(edges.flat().map(label))];
  if (!nodes.length) return <p>Use linhas como A[Início] --&gt; B[Final] para visualizar o diagrama.</p>;
  return <svg viewBox={'0 0 300 ' + (nodes.length * 66 + 12)} className="diagram-preview" role="img" aria-label="Diagrama">
    <defs><marker id="diagram-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6z" fill="#a47bff"/></marker></defs>
    {edges.map(([a,b],i) => { const y1 = nodes.indexOf(label(a))*66+42, y2 = nodes.indexOf(label(b))*66+10; return <path key={i} d={'M150 '+y1+' L150 '+y2} stroke="#a47bff" markerEnd="url(#diagram-arrow)"/>; })}
    {nodes.map((n,i) => <g key={n}><rect x="50" y={i*66+10} width="200" height="32" rx="8" fill="#30234c" stroke="#9c76ef"/><text x="150" y={i*66+31} textAnchor="middle" fill="#f5f5fa" fontSize="12">{n.slice(0,30)}</text></g>)}
  </svg>;
}
