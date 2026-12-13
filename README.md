# Colorful

Jogo multiplayer de adivinhação de cores feito com Vue, Vite e WebSockets. As salas e pontuações ficam somente na memória do servidor; reiniciar o processo encerra todas as salas.

## Rodar localmente

Requer Node.js e npm instalados.

1. `npm install`
2. Em um terminal: `npm run server`
3. Em outro terminal: `npm run dev`
4. Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

O servidor WebSocket roda na porta `3000`. O Vite encaminha `/ws` para ele durante o desenvolvimento.

## Regras implementadas

- Salas com até 6 jogadores, código aleatório e sem cadastro.
- O organizador configura de 1 a 3 rodadas; cada jogador escolhe uma cor uma vez por rodada.
- O organizador pode iniciar com pelo menos 2 pessoas quando todos estiverem prontos.
- Quem escolhe tem 30 segundos; os demais têm 45 segundos para enviar ou ajustar seus palpites.
- A pontuação vai de 0 a 100 conforme a distância perceptual entre as cores no espaço OKLab.
- Ao fim, o placar final aparece na sala; o organizador pode devolver todos ao mesmo lobby para outra partida. Não há persistência em banco de dados.
