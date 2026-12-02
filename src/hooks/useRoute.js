import { useEffect, useState } from 'react';

export const ROUTES = ['dividas', 'lancar', 'historico', 'admin', 'viagens', 'parcelas'];

/** Rotas do espaço PatoTrip (a Patota é o espaço padrão). */
export const TRIP_ROUTES = ['viagens', 'parcelas'];

// '#/viagens/<id>' → { route: 'viagens', param: '<id>' }
const read = () => {
  const [name, param = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { route: ROUTES.includes(name) ? name : 'dividas', param: decodeURIComponent(param) };
};

export const go = (route, param) => {
  window.location.hash = param ? `/${route}/${encodeURIComponent(param)}` : `/${route}`;
};

/** Rota baseada em hash (#/dividas, #/viagens/<id>, ...) — link direto e botão voltar funcionam. */
export function useRoute() {
  const [state, setState] = useState(read);
  useEffect(() => {
    const onChange = () => setState(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return state;
}
