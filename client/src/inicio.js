import './inicio.css';
import layout from './inicio.html?raw';
if (location.pathname === '/') {
  document.getElementById('root').innerHTML=layout;
  import('./catalogo.js');
} else {
  import('./categorias.js');
}
