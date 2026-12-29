import './scrollbar.css';

// Inicia o catálogo durante o carregamento dos módulos da página.
if (/^\/(?:categorias(?:\/[^/]+)?\/?|todas-artes\/?)?$/.test(location.pathname)) {
  const preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'fetch';
  preload.crossOrigin = 'anonymous';
  preload.href = '/api/catalog';
  document.head.append(preload);
  const storageUrl = import.meta.env.VITE_SUPABASE_URL;
  if (storageUrl) {
    const connection = document.createElement('link');
    connection.rel = 'preconnect';
    connection.href = storageUrl;
    document.head.append(connection);
  }
}

if (/^\/(perfil|assinatura|curtidas|salvos|seguindo|edicoes-recentes|senha)\/?$/.test(location.pathname)) import('./minha-conta.js');
else if (/^\/todas-artes\/?$/.test(location.pathname)) import('./todas.js');
else if (/^\/(ferramentas|aplicativos)\/?$/.test(location.pathname)) import('./ferramentas.js');
else if (/^\/planos\/?$/.test(location.pathname)) import('./planos.js');
else if (/^\/cursos(?:\/\d+(?:\/aula\/\d+|\/primeira-aula)?)?\/?$/.test(location.pathname)) import('./cursos.js');
else if (/^\/(artes?|preview)\/[^/]+\/?$/.test(location.pathname)) import('./arte.js');
else if (location.pathname === '/' || /^\/categorias(?:\/[^/]+)?\/?$/.test(location.pathname)) import('./inicio.js');
else import('./main');
