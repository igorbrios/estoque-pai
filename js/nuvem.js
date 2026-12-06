// NUVEM (Firebase): guarda uma cópia de tudo na conta do Igor e traz de volta.
// O app continua funcionando sem internet: as mudanças ficam na fila do Firebase e sobem quando a rede voltar.
//
// Na nuvem:  lotes/{codigo} = { dados (o lote em texto), mod, apagado, especie, qtd, situacao }
//            chao/atual     = { dados, mod }
//            config/precos  = { dados, mod }   (ajustes da vitrine: mínimo do atacado)
//            vitrine/catalogo = { dados, atualizado }  (cópia LIMPA pro site do cliente: a única coisa que o público lê)
// Quem pode ler e gravar é decidido pelas REGRAS no console do Firebase (só a conta do Igor).
//
// Como junta os dados (sem perder nada): para cada lote, compara com o que foi enviado da última vez.
// Mudou só aqui -> sobe. Mudou só lá -> desce. Mudou nos dois -> fica o mais recente.
import * as armazem from './armazem.js';

// Isto NÃO é senha: é o endereço do projeto. O Google foi feito pra isso ficar à mostra no app.
const CONFIG = {
  apiKey: 'AIzaSyAkmGw2FIldYv3tV7h4L9CwF_f7XUfMC-w',
  authDomain: 'viveiro-arvores-e-rios.firebaseapp.com',
  projectId: 'viveiro-arvores-e-rios',
  storageBucket: 'viveiro-arvores-e-rios.firebasestorage.app',
  messagingSenderId: '51806426469',
  appId: '1:51806426469:web:1ddec2fb7a279aff8a3d8c',
};
export const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';

// texto estável de um objeto (mesma ordem de chaves sempre), sem id e mod
function texto(o) {
  const limpo = {};
  for (const k of Object.keys(o).sort()) if (k !== 'id' && k !== 'mod') limpo[k] = o[k];
  return JSON.stringify(limpo);
}
const APAGADO = '<apagado>';

// ctx = { lotes() (lista viva), chao (lista viva), precos (objeto vivo), vitrine() (itens públicos), proximoId(), aoMudar(), aoEstado(estado) }
export async function criarNuvem(ctx) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(CONFIG);
  const auth = A.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });

  // o que já foi pra nuvem (texto de cada lote), e os lotes apagados aqui que ainda não subiram
  let enviados = (await armazem.ler('nuvemEnviados')) || {};
  let apagadosAqui = (await armazem.ler('nuvemApagados')) || {};
  let chaoEnviado = (await armazem.ler('nuvemChao')) || null;
  let chaoMod = (await armazem.ler('chaoMod')) || 0;
  let precosEnviado = (await armazem.ler('nuvemPrecos')) || null;
  let precosMod = (await armazem.ler('precosMod')) || 0;
  const guardarMarcas = () => Promise.all([
    armazem.gravar('nuvemEnviados', enviados), armazem.gravar('nuvemApagados', apagadosAqui),
    armazem.gravar('nuvemChao', chaoEnviado), armazem.gravar('chaoMod', chaoMod),
    armazem.gravar('nuvemPrecos', precosEnviado), armazem.gravar('precosMod', precosMod),
  ]).catch(() => {});

  // ---- marca a hora de cada mudança (roda a cada "salvar", com ou sem internet) ----
  let vistos = new Map(ctx.lotes().map((l) => [l.codigo, texto(l)]));
  let chaoVisto = JSON.stringify(ctx.chao);
  const tPrecos = () => texto(ctx.precos); // chaves em ordem
  let precosVisto = tPrecos();
  function marcarLotes() {
    const agora = Date.now();
    const atuais = new Set();
    for (const l of ctx.lotes()) {
      atuais.add(l.codigo);
      const t = texto(l);
      if (vistos.get(l.codigo) !== t) { l.mod = agora; vistos.set(l.codigo, t); delete apagadosAqui[l.codigo]; }
    }
    for (const c of [...vistos.keys()]) if (!atuais.has(c)) { vistos.delete(c); if (enviados[c] && enviados[c] !== APAGADO) apagadosAqui[c] = agora; }
  }
  function marcarChao() {
    const t = JSON.stringify(ctx.chao);
    if (t !== chaoVisto) { chaoVisto = t; chaoMod = Date.now(); }
  }
  function marcarPrecos() {
    const t = tPrecos();
    if (t !== precosVisto) { precosVisto = t; precosMod = Date.now(); }
  }

  // ---- estado pra mostrar na tela ----
  const estado = { usuario: null, pronto: false, pendentes: 0, erro: '' };
  const avisa = () => ctx.aoEstado({ ...estado });

  // ---- sobe o que mudou aqui ----
  let enviando = Promise.resolve();
  function subir() {
    if (!estado.usuario || !estado.pronto) return;
    enviando = enviando.then(async () => {
      const lote = F.writeBatch(db);
      let n = 0;
      const novosEnviados = {};
      for (const l of ctx.lotes()) {
        const t = texto(l);
        if (enviados[l.codigo] === t) continue;
        if (!l.mod) l.mod = Date.now(); // lote antigo, sem hora: vale a de agora
        lote.set(F.doc(db, 'lotes', l.codigo), { dados: t, mod: l.mod, apagado: false, especie: l.especie || '', qtd: l.qtd ?? null, situacao: l.situacao || '' });
        novosEnviados[l.codigo] = t; n++;
      }
      for (const [c, mod] of Object.entries(apagadosAqui)) {
        lote.set(F.doc(db, 'lotes', c), { dados: '', mod, apagado: true });
        novosEnviados[c] = APAGADO; n++;
      }
      const tChao = JSON.stringify(ctx.chao);
      if (chaoEnviado !== tChao) { if (!chaoMod) chaoMod = Date.now(); lote.set(F.doc(db, 'chao', 'atual'), { dados: tChao, mod: chaoMod }); n++; }
      const tP = tPrecos();
      if (precosEnviado !== tP) { if (!precosMod) precosMod = Date.now(); lote.set(F.doc(db, 'config', 'precos'), { dados: tP, mod: precosMod }); n++; }
      if (!n) return;
      const porCima = Object.keys(novosEnviados).filter((c) => enviados[c] !== undefined).length + (chaoEnviado !== null && chaoEnviado !== tChao ? 1 : 0)
        + (precosEnviado !== null && precosEnviado !== tP ? 1 : 0);
      if (porCima > 10 && !confirm(`☁️ Este celular vai SUBSTITUIR ${porCima} coisas que já estão na nuvem.

Se você não acabou de restaurar um backup, toque em CANCELAR.`)) {
        estado.erro = 'Envio cancelado. Nada foi mudado na nuvem.'; avisa();
        return;
      }
      Object.assign(enviados, novosEnviados);
      apagadosAqui = {};
      chaoEnviado = tChao;
      precosEnviado = tP;
      guardarMarcas();
      estado.pendentes++; avisa();
      // sem internet, isto só termina quando a rede voltar (o Firebase guarda a fila)
      lote.commit().then(() => { estado.erro = ''; }, (e) => { estado.erro = traduz(e); })
        .finally(() => { estado.pendentes--; avisa(); });
    });
  }

  // ---- desce o que mudou lá ----
  function receberLotes(docs) {
    let mudou = false;
    const lista = ctx.lotes();
    for (const d of docs) {
      const c = d.id, r = d.data();
      const tRemoto = r.apagado ? APAGADO : r.dados;
      const local = lista.find((l) => l.codigo === c);
      const tLocal = local ? texto(local) : apagadosAqui[c] ? APAGADO : undefined;
      const base = enviados[c];
      if (tRemoto === tLocal) { enviados[c] = tRemoto; delete apagadosAqui[c]; continue; }
      const mudouAqui = tLocal !== base && tLocal !== undefined;
      const mudouLa = tRemoto !== base;
      const modLocal = local ? local.mod || 0 : apagadosAqui[c] || 0;
      // Fica o daqui só se este aparelho já tinha sincronizado esse lote E mexeu nele depois (hora mais nova).
      // Aparelho novo/limpo (base vazia) ou empate: a nuvem SEMPRE ganha.
      if (base !== undefined && (!mudouLa || (mudouAqui && modLocal > (r.mod || 0)))) continue;
      // fica o de lá
      if (r.apagado) {
        if (local) lista.splice(lista.indexOf(local), 1);
      } else {
        const novo = JSON.parse(r.dados);
        if (local) { for (const k of Object.keys(local)) if (k !== 'id') delete local[k]; Object.assign(local, novo, { mod: r.mod }); }
        else lista.push({ ...novo, id: ctx.proximoId(), mod: r.mod });
      }
      enviados[c] = tRemoto; delete apagadosAqui[c];
      vistos = new Map(lista.map((l) => [l.codigo, texto(l)]));
      mudou = true;
    }
    return mudou;
  }
  function receberChao(r) {
    if (!r) return false;
    const tLocal = JSON.stringify(ctx.chao);
    if (r.dados === tLocal) { chaoEnviado = r.dados; return false; }
    const mudouAqui = tLocal !== chaoEnviado, mudouLa = r.dados !== chaoEnviado;
    if (chaoEnviado !== null && (!mudouLa || (mudouAqui && chaoMod > (r.mod || 0)))) return false;
    ctx.chao.splice(0, ctx.chao.length, ...JSON.parse(r.dados));
    chaoEnviado = chaoVisto = r.dados; chaoMod = r.mod || 0;
    return true;
  }

  // preços: mesma regra do chão (aparelho que nunca sincronizou recebe; empate = nuvem)
  function receberPrecos(r) {
    if (!r) return false;
    const tLocal = tPrecos();
    if (r.dados === tLocal) { precosEnviado = r.dados; return false; }
    const mudouAqui = tLocal !== precosEnviado, mudouLa = r.dados !== precosEnviado;
    if (precosEnviado !== null && (!mudouLa || (mudouAqui && precosMod > (r.mod || 0)))) return false;
    for (const k of Object.keys(ctx.precos)) delete ctx.precos[k];
    Object.assign(ctx.precos, JSON.parse(r.dados));
    precosEnviado = precosVisto = r.dados; precosMod = r.mod || 0;
    return true;
  }

  // ---- vitrine: refeita a partir dos lotes, só depois de juntar com a nuvem ----
  // Compara com o que ESTÁ na nuvem: se alguém apagar ou mexer, o app grava de novo.
  let vitrineLa = undefined, tVitrine = 0;
  const vitrine = { quando: 0, itens: 0 };
  function publicarVitrine() {
    clearTimeout(tVitrine);
    tVitrine = setTimeout(() => {
      if (!estado.usuario || !estado.pronto || vitrineLa === undefined) return;
      const v = ctx.vitrine();
      const t = JSON.stringify({ versao: 2, ...v });
      vitrine.itens = v.itens.length;
      if (t === vitrineLa) return;
      vitrineLa = t;
      const b = F.writeBatch(db);
      b.set(F.doc(db, 'vitrine', 'catalogo'), { dados: t, atualizado: Date.now() });
      b.commit().then(() => { vitrine.quando = Date.now(); avisa(); }, (e) => { estado.erro = traduz(e); avisa(); });
    }, 1500);
  }

  // ---- escuta a nuvem enquanto estiver logado ----
  let pararLotes = null, pararChao = null, pararPrecos = null, pararVitrine = null;
  let chegouLotes = false, chegouChao = false, chegouPrecos = false;
  let nuvemNoInicio = null, chaoNoInicio = null;
  async function copiaDoDia() {
    const hoje = new Date().toISOString().slice(0, 10);
    if (!nuvemNoInicio || !Object.keys(nuvemNoInicio).length || (await armazem.ler('ultimaCopia')) === hoje) return;
    try {
      const b = F.writeBatch(db);
      b.set(F.doc(db, 'copias', hoje), { criado: Date.now(), lotes: JSON.stringify(nuvemNoInicio), chao: chaoNoInicio || '' });
      b.commit().catch(() => {});
      await armazem.gravar('ultimaCopia', hoje);
    } catch {}
  }
  async function ficarPronto() {
    if (estado.pronto || !chegouLotes || !chegouChao || !chegouPrecos) return;
    estado.pronto = true; avisa();
    await copiaDoDia();
    subir();
    publicarVitrine();
  }
  function escutar() {
    chegouLotes = chegouChao = chegouPrecos = false; vitrineLa = undefined;
    pararLotes = F.onSnapshot(F.collection(db, 'lotes'), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache && !estado.pronto) return; // espera a primeira resposta de verdade do servidor
      // na primeira resposta do servidor olha TODOS os lotes; depois, só os que mudaram
      const docs = (chegouLotes ? snap.docChanges().filter((ch) => ch.type !== 'removed').map((ch) => ch.doc) : snap.docs)
        .filter((d) => !d.metadata.hasPendingWrites);
      if (!chegouLotes) nuvemNoInicio = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
      if (receberLotes(docs)) ctx.aoMudar();
      guardarMarcas();
      publicarVitrine();
      chegouLotes = true; ficarPronto();
    }, (e) => { estado.erro = traduz(e); avisa(); });
    pararChao = F.onSnapshot(F.doc(db, 'chao', 'atual'), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache && !estado.pronto) return;
      if (!chegouChao) chaoNoInicio = snap.data()?.dados || '';
      if (!snap.metadata.hasPendingWrites && receberChao(snap.data())) ctx.aoMudar();
      chegouChao = true; ficarPronto();
    }, (e) => { estado.erro = traduz(e); avisa(); });
    pararPrecos = F.onSnapshot(F.doc(db, 'config', 'precos'), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache && !estado.pronto) return;
      if (!snap.metadata.hasPendingWrites && receberPrecos(snap.data())) { ctx.aoMudar(); guardarMarcas(); }
      chegouPrecos = true; ficarPronto(); publicarVitrine();
    }, (e) => { estado.erro = traduz(e); avisa(); });
    pararVitrine = F.onSnapshot(F.doc(db, 'vitrine', 'catalogo'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const r = snap.data();
      vitrineLa = r ? r.dados : '';
      if (r && r.atualizado) vitrine.quando = r.atualizado;
      publicarVitrine();
    }, (e) => { estado.erro = traduz(e); avisa(); });
  }
  A.getRedirectResult(auth).catch((e) => { estado.erro = traduz(e); avisa(); });
  A.onAuthStateChanged(auth, (u) => {
    if (pararLotes) { pararLotes(); pararChao(); pararPrecos(); pararVitrine(); pararLotes = pararChao = pararPrecos = pararVitrine = null; }
    estado.usuario = u ? (u.email || 'conectado') : null;
    estado.pronto = false; estado.erro = '';
    avisa();
    if (u) escutar();
  });

  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function traduz(e) {
    const c = (e && e.code) || '';
    if (c.includes('permission-denied')) return 'Essa conta não tem permissão de gravar.';
    if (c.includes('popup-blocked')) return 'O celular bloqueou a janela do Google. Tente de novo.';
    if (c.includes('popup-closed') || c.includes('cancelled-popup')) return instalado()
      ? 'A janela do Google fechou. No app instalado isso acontece: abra igorbrios.github.io/estoque-pai no Chrome e entre por lá uma vez.'
      : 'A janela do Google fechou antes de terminar. Tente de novo.';
    if (c.includes('network')) return 'Sem internet agora.';
    return 'Erro na nuvem: ' + (c || 'desconhecido') + (e && e.message && !String(e.message).includes(c) ? ' · ' + String(e.message).slice(0, 120) : '');
  }

  return {
    // chamado pelo app toda vez que salva
    salvouLotes() { marcarLotes(); guardarMarcas(); subir(); publicarVitrine(); },
    salvouChao() { marcarChao(); guardarMarcas(); subir(); },
    salvouPrecos() { marcarPrecos(); guardarMarcas(); subir(); publicarVitrine(); },
    vitrine: () => ({ ...vitrine }),
    // FOTOS: vitrine/foto-{id} = { grande, mini, criado }. Público só lê (é a foto que vai pro site).
    podeFoto: () => !!estado.usuario,
    salvarFoto(id, f) {
      if (!estado.usuario) return Promise.reject(new Error('ligue a nuvem'));
      const b = F.writeBatch(db);
      b.set(F.doc(db, 'vitrine', 'foto-' + id), { grande: f.grande, mini: f.mini, w: f.w, h: f.h, criado: Date.now() });
      return b.commit().catch((e) => { throw new Error(traduz(e)); });
    },
    apagarFoto(id) {
      if (!estado.usuario || !id) return;
      const b = F.writeBatch(db);
      b.delete(F.doc(db, 'vitrine', 'foto-' + id));
      b.commit().catch(() => {});
    },
    async lerFoto(id) {
      const s = await F.getDoc(F.doc(db, 'vitrine', 'foto-' + id));
      return s.exists() ? s.data().grande : null;
    },
    async entrar() {
      estado.erro = ''; avisa();
      try {
        await A.signInWithPopup(auth, new A.GoogleAuthProvider());
      } catch (e) {
        const c = (e && e.code) || '';
        // a janelinha não funcionou neste navegador: entra indo para a página do Google e voltando
        if (c.includes('internal-error') || c.includes('popup-blocked') || c.includes('operation-not-supported')) {
          try { await A.signInWithRedirect(auth, new A.GoogleAuthProvider()); return; } catch (e2) { e = e2; }
        }
        estado.erro = traduz(e); avisa();
      }
    },
    async sair() { await A.signOut(auth); },
    estado: () => ({ ...estado }),
  };
}
