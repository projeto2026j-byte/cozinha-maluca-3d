# Cozinha Maluca 3D

Jogo 3D para navegador em que você cuida do salão e da cozinha de um restaurante: anote os pedidos
dos clientes, prepare e monte hambúrgueres na ordem certa e sirva a mesa correta antes que a
paciência deles acabe.

Feito com TypeScript, Three.js (WebGPU com fallback para WebGL2) e Vite.

## Como jogar

1. Um cliente senta e mostra um balão **❗**. Vá até a mesa e pressione **E** para anotar o pedido.
2. Pegue os ingredientes nas caixas da bancada dos fundos.
3. A **carne** vai na chapa; o **queijo** e a **alface** vão na tábua de corte. Não deixe a carne queimar!
4. Empilhe os ingredientes prontos no prato, no balcão de entrega. **A ordem da pilha importa.**
5. Pegue o prato e entregue na mesa certa.

Entregas rápidas rendem gorjeta, pedidos corretos seguidos aumentam o multiplicador de combo e, a cada
3 entregas, o restaurante muda de fase (mais clientes, receitas novas e menos paciência). O turno
termina se você perder as 3 vidas (clientes irritados) ou se o tempo acabar. Alcance 500 / 900 / 1400
pontos para ganhar de 1 a 3 estrelas.

## Controles

| Entrada         | Ação                                                    |
| --------------- | ------------------------------------------------------- |
| W A S D / Setas | Mover                                                   |
| Mouse           | Girar e **mirar**: o alvo destacado é o que o `E` usa   |
| Shift           | Correr (fôlego limitado)                                |
| E               | Interagir com a caixa, estação, prato ou cliente mirado |
| Q               | Largar o que estiver carregando                         |
| M               | Ligar / desligar o som                                  |
| Esc             | Pausar                                                  |

Somente para computador (teclado e mouse com captura do ponteiro).

## Como executar

Requer Node.js 22 ou superior.

```bash
npm install
npm run dev        # http://localhost:5173
npm run dev:host   # igual, mas acessível na rede local
```

Adicione `?debug` ao endereço para mostrar o contador de FPS.

## Scripts

| Script                            | Função                                  |
| --------------------------------- | --------------------------------------- |
| `npm run build`                   | Verifica os tipos e gera a pasta `dist` |
| `npm test`                        | Testes unitários (Vitest)               |
| `npm run lint`                    | ESLint                                  |
| `npm run format` / `format:check` | Prettier                                |

O CI executa lint, verificação de formatação, testes e build a cada push e pull request. A branch
`main` é publicada no GitHub Pages pelo workflow `.github/workflows/pages.yml` (ative o Pages com a
fonte "GitHub Actions").

## Estrutura do projeto

```
src/
  logic/       Regras puras do jogo, sem Three.js: receitas, cozinha, restaurante, interações (testadas)
  game/        Loop do jogo, jogador, entrada
  view/        Cena Three.js: layout do mundo, malhas, câmera, partículas, renderizador
  characters/  Visual e movimento dos clientes
  audio/       Efeitos e música procedurais com Web Audio (sem arquivos de som)
  ui/          HUD (todo o acesso ao DOM)
```

## Próximos passos

- Suporte a controle (gamepad) e remapeamento de teclas
- Capturas de tela / GIF e demo publicada
- Mais receitas, estações (fritadeira, bebidas) e mudanças de layout por fase
