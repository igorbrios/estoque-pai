// Guarda os dados NO CELULAR (IndexedDB). Nada vai pra internet.
const BANCO = 'viveiro-do-pai';
const GAVETA = 'dados';

let abrindo = null;
function abrir() {
  if (!abrindo) {
    abrindo = new Promise((ok, erro) => {
      const req = indexedDB.open(BANCO, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(GAVETA);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => erro(req.error);
    });
    // pede pro navegador não apagar os dados quando faltar espaço
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  return abrindo;
}

export async function ler(chave) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const req = db.transaction(GAVETA).objectStore(GAVETA).get(chave);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export async function gravar(chave, valor) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction(GAVETA, 'readwrite');
    tx.objectStore(GAVETA).put(valor, chave);
    tx.oncomplete = () => ok();
    tx.onerror = () => erro(tx.error);
  });
}
