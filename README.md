# Smart Burger

Loja Next.js com cardápio e contas no Neon, painel do dono, Chef Smart e Pix pelo Mercado Pago. O OpenWA roda como serviço separado para cadastro, avisos e atendimento pelo WhatsApp.

## Rodar localmente

1. Instale Node.js 22 LTS, versão 22.21.1 ou superior dentro da linha 22.
2. Execute `npm ci` na raiz deste projeto.
3. Se o banco estiver vazio, execute `sql/01-schema.sql` uma vez no SQL Editor do Neon. Se já usa o banco da loja, comece pelo próximo passo.
4. Crie `.env.local` a partir de `.env.example` e configure a conexão e as integrações que vai usar.
5. Execute `npm run db:migrate` e depois `npm run dev`. A loja fica em http://localhost:3000.
6. Execute `npm run build` para validar a compilação de produção.

O cardápio público fica em `/cardapio`. Os produtos e as fotos cadastrados ficam no Neon. Se conectar um banco novo, ele começará com o cardápio de exemplo do SQL inicial.

## Publicar

1. Use esta pasta (`smart-burger`) como raiz do repositório GitHub. O Git ignora arquivos locais de ambiente, dependências, builds e dados de sessão do WhatsApp.
2. Importe o repositório na Vercel com o preset **Next.js**, raiz **./** e Node.js **22.x**. Use os comandos padrão de instalação e compilação.
3. Cadastre as variáveis na Vercel em **Settings → Environment Variables**, ambiente **Production**. Consulte `.env.example` para os nomes. Use valores de teste e banco separado se habilitar um ambiente de Preview para testes.
4. Defina `APP_PUBLIC_URL` como o endereço HTTPS publicado da loja, sem caminho. Cadastre o webhook do Mercado Pago em `/api/pagamento/confirmar` nesse mesmo domínio. No painel do Mercado Pago, selecione **Pagamentos (legacy)** para a API Payments e use a assinatura da integração em `MP_WEBHOOK_SECRET`.
5. Após alterar variáveis, faça um novo deploy. Teste cardápio, login, registro de pedido e pagamento.

| Variáveis da loja | Uso |
| --- | --- |
| `DATABASE_URL` | Conexão do Neon. |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | Chef Smart. |
| `APP_PUBLIC_URL` | Endereço público dos links e retornos. |
| `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` | Mercado Pago. Use credenciais de produção para receber pagamentos reais. |
| `OPENWA_URL`, `OPENWA_API_KEY` | Endereço HTTPS protegido do OpenWA e a chave correspondente a `WA_API_KEY`. |
| `CHEF_WHATSAPP_SECRET` | Chave compartilhada com o ouvinte do Chef na VPS. |
| `TEST_COUPONS_ENABLED` | Use `false` em produção. |

## WhatsApp em produção

Na VPS, use `openwa-demo` com armazenamento persistente para a sessão. Mantenha `npm start` e `npm run chef` sob um supervisor de processos. No ambiente do ouvinte, configure `CHEF_SHOP_URL` com o domínio publicado da loja e a mesma `CHEF_WHATSAPP_SECRET` cadastrada na Vercel. Consulte [a configuração do OpenWA](openwa-demo/README.md).

Os arquivos `.env.local`, `.env.dono.local` e `openwa-demo/.env` ficam na máquina atual. Cadastre os valores de servidor no ambiente correspondente e mantenha privados também os arquivos de pareamento do WhatsApp.
