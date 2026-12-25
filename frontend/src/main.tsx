import { createRoot } from 'react-dom/client';

const classic = new URLSearchParams(window.location.search).has('classic');
const load = classic ? import('./classic') : import('./smartfarm');

load.then(({ default: Root }) => createRoot(document.getElementById('root')!).render(<Root />));
