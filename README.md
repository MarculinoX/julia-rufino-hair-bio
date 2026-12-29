# Júlia Rufino Hair

Site de apresentação e pedido de agendamento pelo WhatsApp, com painel para a própria profissional atualizar o conteúdo.

**No ar:** https://juliarufinohair.pages.dev

## Como funciona

- **Site e painel:** HTML, CSS e JavaScript puros.
- **Servidor:** Cloudflare Pages Functions, em `functions/` e `server/`.
- **Textos, login e sessões:** Cloudflare D1.
- **Fotos enviadas pelo painel:** Cloudflare KV.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as ferramentas |
| `npm run banco:local` | Cria o banco de teste neste computador |
| `npm run senha:local` | Gera uma senha para o painel de teste |
| `npm run testar` | Abre o site em http://localhost:8788 |
| `npm run publicar` | Publica no Cloudflare |
| `npm run senha` | Gera uma senha nova para o painel publicado e desconecta todos os aparelhos |

`publicar` e `senha` exigem login na conta do Cloudflare onde o site está (`npx wrangler login`).

## Direitos

Código, marca, textos e fotos: todos os direitos reservados. O repositório é público para consulta, sem licença de uso.
