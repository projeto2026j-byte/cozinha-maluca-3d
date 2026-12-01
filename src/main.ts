import './styles/game.css';
import { Game } from './game/Game';
const root=document.querySelector<HTMLElement>('#app');
if(!root)throw new Error('Elemento principal #app não encontrado.');
const game=new Game(root);
game.init().catch(error=>{console.error(error);const screen=document.querySelector<HTMLDivElement>('#startScreen');if(screen){screen.classList.remove('hidden');screen.innerHTML='<div class="panel"><h2>Não foi possível iniciar o jogo</h2><p>Atualize o navegador e tente novamente. Verifique o console do navegador para detalhes.</p></div>';}});
