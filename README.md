# Cozinha Maluca 3D

Projeto de jogo 3D para navegador, feito com TypeScript, Three.js, Rapier (Rust/WebAssembly), tentativa de WebGPU e fallback para WebGL2.

## Requisitos
- Windows 10/11
- Node.js 20.18+ (recomendado Node 22 LTS)
- VS Code
- Chrome ou Edge atualizado

## Instalação
Abra a pasta no VS Code. No terminal PowerShell, execute:

```powershell
npm install
npm run dev
```

Abra o endereço local exibido pelo Vite (normalmente `http://localhost:5173`).

## Compilar para publicar
```powershell
npm run build
```
Os arquivos prontos para hospedagem ficam em `dist/`. No GitHub, envie o projeto completo. Para publicar, configure GitHub Pages com uma ação de build usando `npm ci` e `npm run build`, publicando a pasta `dist`.

## Controles
- W A S D: andar
- Mouse: olhar ao redor (clique na tela para capturar o mouse)
- Shift: correr
- E: pegar ingrediente ou entregar pedido
- Esc: pausar/liberar mouse

## Tecnologias
- HTML5/CSS3: interface
- TypeScript: lógica e sistemas do jogo
- Three.js: cena e renderização 3D
- WebGPU: tentativa de inicialização quando disponível; fallback WebGL2
- Rapier 3D: motor de física Rust compilado para WebAssembly (inicializado nesta versão)

## Observações
Esta é a primeira reconstrução jogável e modular. O movimento do chef usa colisões simples determinísticas para manter controle responsivo; Rapier já está integrado como motor físico para evoluir objetos dinâmicos em etapas seguintes. Os personagens e objetos são gerados proceduralmente, sem modelos 3D externos. A primeira versão prioriza estabilidade e jogabilidade; ainda não possui animações esqueléticas, áudio ou modelos artísticos detalhados.
