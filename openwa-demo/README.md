# openwa-demo

An open-wa Easy API project with the Neo dashboard.

## Start

Use Node.js 22.21.1 or newer. Dependencies are installed by the initializer.

Copy .env.example to .env and fill in the values for your selected integrations.

```bash
npm start
```

Link WhatsApp using the QR code. Stop with Ctrl+C.

Open http://127.0.0.1:8080/dashboard/ for Neo and http://127.0.0.1:8080/api-docs/ for the HTTP API.

## Configuration

Edit wa.config.js. Easy API discovers this file automatically.

## Chef Smart no WhatsApp

Configure a mesma chave aleatória longa em `CHEF_WHATSAPP_SECRET` no ambiente da loja e no `.env` desta pasta. Aplique as migrações da loja e reinicie o site para carregar a configuração. Defina `CHEF_SHOP_URL` neste serviço quando a loja estiver em outro endereço (o padrão é `http://127.0.0.1:3000`). Use `APP_PUBLIC_URL` no site para gerar links de revisão acessíveis ao cliente.

Mantenha o Easy API rodando com `npm start` e inicie o ouvinte em outro terminal com `npm run chef`. Use uma única instância do ouvinte. Em produção, mantenha ambos sob supervisão de processos. O cliente pode mandar **Chef** ou **Oi** no privado da loja. As mensagens em grupo são ignoradas. **PARAR** encerra a conversa, que também expira após 30 minutos de inatividade.

O ouvinte usa o fluxo de eventos do OpenWA, que não reproduz mensagens recebidas durante uma desconexão. O pedido continua sendo revisado e confirmado no site.

The browser choice is auto. Browser downloads and selected plugins are installed only when needed at startup and reused later.

Local .env files, dependency folders and session data are ignored by Git.

[Setup guide](https://openwa.dev/docs/getting-started/initializer) · [Configure a project](https://openwa.dev/new)
