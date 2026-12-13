# Colorful

Jogo multiplayer de adivinhação de cores feito com Vue, Vite e WebSockets. O mesmo servidor Node entrega a interface compilada e atende o WebSocket em `/ws`. Salas e pontuações ficam apenas na memória do processo: reinícios e novos deploys encerram partidas abertas.

## Rodar localmente

Requer Node.js 24 ou mais recente e npm.

1. `npm ci`
2. Em um terminal: `npm run server`
3. Em outro terminal: `npm run dev`
4. Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

Para executar a versão compilada localmente: `npm run build` e depois `npm start`. Ela fica disponível em `http://localhost:3000`.

Opcionalmente, copie `.env.example` para `.env` para ajustar os limites locais. O arquivo `.env` é carregado pelos scripts `npm run server` e `npm start`, mas não deve ser enviado ao GitHub.

## Publicar no Render

Há um `render.yaml` na raiz. Ele configura um único Web Service Node, compila o Vue, serve os arquivos estáticos e abre o WebSocket no mesmo domínio.

1. Envie este projeto para um repositório GitHub.
2. No Render, crie um **Blueprint** e conecte esse repositório.
3. Revise a configuração identificada pelo `render.yaml` e aplique o deploy.
4. O Render exibirá um endereço `*.onrender.com`. Acesse-o e confira `/healthz`, que deve responder `{"status":"ok"}`.
5. Teste criar uma sala em uma janela e entrar nela por outro navegador ou dispositivo.

## Publicar na Hostinger

Para Hostinger, use VPS e siga o guia em [docs/hostinger-vps.md](docs/hostinger-vps.md). A hospedagem gerenciada de Node.js da Hostinger atualmente não aceita WebSockets de entrada; VPS oferece o controle necessário para o Node, o processo contínuo e o proxy reverso.

## Publicar na DigitalOcean

Para DigitalOcean, crie um Droplet e siga [docs/digitalocean-droplet.md](docs/digitalocean-droplet.md). Nginx deve encaminhar HTTP e o upgrade de `/ws` para o mesmo processo Node.

O deploy gratuito pode dormir após 15 minutos sem tráfego e acorda quando recebe uma nova requisição ou conexão WebSocket. O navegador envia uma mensagem de presença a cada 25 segundos enquanto a página está aberta. O plano gratuito também pode reiniciar o processo e tem uma cota mensal de horas; nesses casos, partidas que estavam na memória são encerradas.

### Usar domínio próprio

O domínio é opcional. O endereço `onrender.com` funciona sem compra. Para um domínio brasileiro, consulte a disponibilidade e registre, por exemplo, `colorful.com.br` diretamente no [Registro.br](https://registro.br/), que informa o custo de R$ 40 por ano para domínios .br.

Depois de registrar:

1. No serviço do Render, abra **Settings → Custom Domains** e adicione o domínio.
2. Copie os registros DNS que o Render mostrar para o domínio.
3. No painel do Registro.br, configure os servidores DNS ou os registros indicados pelo Render.
4. Espere a validação e a emissão do certificado TLS. O endereço seguro ativa `wss://` automaticamente no navegador.

## Limites e segurança

- Até 6 jogadores por sala; código de convite aleatório com 8 caracteres.
- Limite inicial de 200 conexões simultâneas e 500 salas por processo. Podem ser ajustados pelas variáveis `MAX_CONNECTIONS` e `MAX_ROOMS`.
- Mensagens WebSocket limitadas a 4 KB e 40 por conexão a cada 10 segundos.
- O servidor verifica a origem do WebSocket, valida ações de organizador no servidor e define cabeçalhos de segurança para a página.
- Apelidos são texto simples, limitados a 18 caracteres. Não armazenamos senha, e-mail ou outros dados de conta.
- Quem tiver o código pode entrar na sala enquanto ela estiver no lobby; compartilhe-o só com as pessoas convidadas.
- O Render está configurado para uma instância porque o estado das salas não é compartilhado entre processos. Não aumente `numInstances` nem habilite autoscaling sem migrar o estado e a comunicação das salas para armazenamento/pub-sub compartilhado (por exemplo Redis) e testar carga.

## Regras

- O organizador configura de 1 a 3 rodadas; cada jogador escolhe uma cor uma vez por rodada.
- A partida começa com pelo menos 2 pessoas e todos prontos.
- Quem escolhe tem 30 segundos; os demais têm 45 segundos para enviar ou ajustar palpites.
- A cor escolhida aparece por 4 segundos; depois os palpites são feitos de memória. Cada palpite recebe de 0 a 100 pontos conforme a distância perceptual no espaço OKLab.
- Quem escolheu a cor recebe até 6 pontos extras por etapa se os palpites ficarem abaixo de 40 pontos.
- Ao fim, o organizador pode devolver todos ao mesmo lobby para outra partida.
