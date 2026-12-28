import './scrollbar.css';

if (/^\/planos\/?$/.test(location.pathname)) import('./planos.js');
else if (/^\/(artes?|preview)\/[^/]+\/?$/.test(location.pathname)) import('./arte.js');
else if (location.pathname === '/' || /^\/categorias(?:\/[^/]+)?\/?$/.test(location.pathname)) import('./inicio.js');
else import('./main');
