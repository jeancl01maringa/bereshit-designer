import './scrollbar.css';

if (/^\/(perfil|assinatura|curtidas|salvos|seguindo|edicoes-recentes|senha)\/?$/.test(location.pathname)) import('./minha-conta.js');
else if (/^\/todas-artes\/?$/.test(location.pathname)) import('./todas.js');
else if (/^\/(ferramentas|aplicativos)\/?$/.test(location.pathname)) import('./ferramentas.js');
else if (/^\/planos\/?$/.test(location.pathname)) import('./planos.js');
else if (/^\/(artes?|preview)\/[^/]+\/?$/.test(location.pathname)) import('./arte.js');
else if (location.pathname === '/' || /^\/categorias(?:\/[^/]+)?\/?$/.test(location.pathname)) import('./inicio.js');
else import('./main');
