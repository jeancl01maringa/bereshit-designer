import './inicio.css';
import { mountAccount } from './conta.js';
import layout from './inicio.html?raw';
if (location.pathname === '/') {
  document.getElementById('root').innerHTML=layout;
  mountAccount();
  import('./catalogo.js');
} else {
  import('./categorias.js');
}
