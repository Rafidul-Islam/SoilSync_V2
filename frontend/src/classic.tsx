// The previous SoilSync interface, kept at /?classic=1 until every page is rebuilt.
import './index.css';
export { default } from './App';

const FONTS = [
  'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Orbitron:wght@500;600;700&family=Share+Tech+Mono&family=JetBrains+Mono:wght@400;500;600&display=swap',
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200',
];
for (const href of FONTS) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  // Reveal icons only once the icon font is ready (see index.css).
  link.onload = () => {
    document.fonts
      ?.load('24px "Material Symbols Outlined"', 'home')
      .then((faces) => { if (faces.length > 0) document.documentElement.classList.add('icons-ready'); })
      .catch(() => undefined);
  };
  document.head.append(link);
}
