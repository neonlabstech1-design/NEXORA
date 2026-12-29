'use client';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { nexoraAuth, nexoraFirestore } from '../lib/firestore-client';
import { cloudData, localData, wipeCloud, wipeLocal } from '../lib/account-data';
import { authFetch } from '../lib/api';
import { defaults, type Preferences } from '../lib/types';
import { Card } from './LegalPage';

const key = 'nexora.preferences.v1';
export function PrivacyCenter() {
  const [user, setUser] = useState<User | null>(null);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [memory, setMemory] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try { setPrefs({ ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') }); } catch { setPrefs(defaults); }
    return nexoraAuth()?.onAuthStateChanged(setUser);
  }, []);
  function update(change: Partial<Preferences>) {
    const next = { ...prefs!, ...change };
    try { localStorage.setItem(key, JSON.stringify(next)); setPrefs(next); } catch { setNotice('Não foi possível salvar neste navegador.'); }
  }
  async function run(task: () => Promise<string>) {
    setBusy(true); setNotice('Processando…');
    try { setNotice(await task()); }
    catch (e) { setNotice('Não foi possível concluir: ' + (e instanceof Error ? e.message : 'erro desconhecido') + ' Se era uma exclusão, tente de novo para terminar.'); }
    finally { setBusy(false); }
  }
  const exportData = () => run(async () => {
    const db = nexoraFirestore();
    const data = {
      exportedAt: new Date().toISOString(),
      account: user && { uid: user.uid, name: user.displayName, email: user.email, createdAt: user.metadata.creationTime, lastSignIn: user.metadata.lastSignInTime },
      cloud: user && db ? await cloudData(db, user.uid) : null,
      thisBrowser: localData(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'nexora-meus-dados.json'; a.click(); URL.revokeObjectURL(url);
    return 'Arquivo gerado. Ele contém suas conversas: guarde com cuidado.';
  });
  const deleteAccount = () => run(async () => {
    const auth = nexoraAuth(), db = nexoraFirestore();
    if (!auth?.currentUser || !db) throw new Error('Entre na conta primeiro.');
    const { GoogleAuthProvider, reauthenticateWithPopup, deleteUser } = await import('firebase/auth');
    const current = auth.currentUser;
    await reauthenticateWithPopup(current, new GoogleAuthProvider());
    await current.getIdToken(true);
    // O servidor vem primeiro: se falhar, nada foi apagado.
    const r = await authFetch('/api/account', { method: 'DELETE' });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Servidor indisponível.');
    await wipeCloud(db, current.uid);
    await deleteUser(current);
    wipeLocal(); setConfirm(''); setPrefs(defaults);
    return 'Conta e dados da nuvem excluídos, e este navegador foi limpo. Apague também os dados do site em outros aparelhos.';
  });
  async function signIn() {
    const auth = nexoraAuth();
    if (!auth) { setNotice('O login ainda não foi configurado neste site.'); return; }
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    await signInWithPopup(auth, new GoogleAuthProvider()).catch(() => setNotice('Não foi possível entrar.'));
  }
  if (!prefs) return <p>Carregando…</p>;
  const memories = prefs.memories || [];
  return <>
    <p role="status">{notice}</p>
    <Card title="Sua conta">
      {user ? <p>{user.displayName}<br/>{user.email}<br/><small>ID: {user.uid}</small></p> : <><p>Você não está conectado.</p><button onClick={signIn}>Entrar com Google</button></>}
    </Card>
    <Card title="Preferências de privacidade">
      <p>Memória: {prefs.memoryEnabled ? 'ativada' : 'desativada'}<br/>Leitura automática (ElevenLabs): {prefs.autoSpeak ? 'ativada' : 'desativada'}<br/>Voz no modo Jarvis: {prefs.jarvisVoice === 'browser' ? 'navegador' : 'ElevenLabs'}</p>
      <div className="legal-row">
        <button onClick={() => update({ memoryEnabled: !prefs.memoryEnabled })}>{prefs.memoryEnabled ? 'Desativar memória' : 'Ativar memória'}</button>
        <button onClick={() => update({ autoSpeak: false, jarvisVoice: 'browser' })}>Usar só a voz do navegador</button>
      </div>
    </Card>
    <Card title="Memórias da IA">
      <p><small>Ficam neste navegador. Quando ativadas, são enviadas ao provedor de IA junto das mensagens.</small></p>
      {!memories.length && <p>Nenhuma memória salva.</p>}
      {memories.map((m, i) => <div className="legal-row" key={i}>
        <input type="text" aria-label={'Memória ' + (i + 1)} value={m} onChange={e => update({ memories: memories.map((x, j) => j === i ? e.target.value : x) })}/>
        <button onClick={() => update({ memories: memories.filter((_, j) => j !== i) })}>Excluir</button></div>)}
      <div className="legal-row"><input type="text" placeholder="Nova memória" value={memory} onChange={e => setMemory(e.target.value)}/>
        <button disabled={!memory.trim()} onClick={() => { update({ memories: [...memories, memory.trim()] }); setMemory(''); }}>Adicionar</button></div>
    </Card>
    <Card title="Exportar meus dados">
      <p>Baixa em JSON os dados da conta na nuvem e os salvos neste navegador.</p><button disabled={busy} onClick={exportData}>Exportar</button>
    </Card>
    <Card title="Excluir conta e dados">
      <p>Ação permanente. Feche a Nexora em outras abas e aparelhos antes. Cópias nos fornecedores e registros técnicos seguem os prazos deles.</p>
      {user ? <div className="legal-row"><input type="text" placeholder="Digite EXCLUIR" aria-label="Digite EXCLUIR para confirmar" value={confirm} onChange={e => setConfirm(e.target.value)}/>
        <button className="danger" disabled={busy || confirm !== 'EXCLUIR'} onClick={deleteAccount}>Excluir conta</button></div> : <p><small>Entre na conta para excluí-la.</small></p>}
      <div className="legal-row"><button className="danger" disabled={busy} onClick={() => { if (confirm !== 'LIMPAR') { setConfirm('LIMPAR'); setNotice('Toque de novo para apagar os dados deste navegador, inclusive conversas ainda não sincronizadas.'); return; } wipeLocal(); setPrefs(defaults); setConfirm(''); setNotice('Dados deste navegador apagados.'); }}>Limpar este navegador</button></div>
    </Card>
    <Card title="Como os dados são tratados"><p>Leia a <a href="/privacy">Política de Privacidade</a> e os <a href="/data-rights">seus direitos</a>.</p></Card>
  </>;
}
