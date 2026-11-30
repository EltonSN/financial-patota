import { useEffect, useState } from 'react';

export const ROUTES = ['dividas', 'lancar', 'historico', 'admin'];

const read = () => {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return ROUTES.includes(hash) ? hash : 'dividas';
};

export const go = (route) => {
  window.location.hash = `/${route}`;
};

/** Rota baseada em hash (#/dividas, #/lancar, ...) — link direto e botão voltar funcionam. */
export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
