# Smart Burger · Como o sistema funciona

A Smart Burger é uma hamburgueria didática com cardápio público, carrinho, assistente de recomendações e painel do dono. O cliente precisa entrar para finalizar a compra. O pedido usa pagamento simulado quando o Mercado Pago não está configurado. Com a integração ativa, o cliente abre o checkout em Meus pedidos e o servidor consulta o provedor antes de registrar a quitação. O cadastro, os pedidos e as alterações de status são gravados no banco.

## Tecnologias e responsabilidades

| Tecnologia | Uso no projeto |
| --- | --- |
| React 19 e TypeScript | Exibem o cardápio, controlam os formulários, atualizam o carrinho e mostram a conversa com o Chef Smart. |
| Next.js 15 e Node.js | Executam as rotas da API que autenticam usuários, verificam permissões, validam pedidos e chamam os serviços externos. |
| PostgreSQL no Neon | Armazena clientes, sessões, produtos, pedidos e conversas vinculadas às sessões. |
| ViaCEP | Ao informar o CEP, o cliente recebe uma sugestão de rua e bairro em Teresina. Pode corrigir os campos e completar número e complemento. |
| OpenWA | Usa a sessão do WhatsApp da loja para enviar códigos de confirmação e, quando habilitadas no pedido, mensagens com os itens, o total e a etapa atual. |
| Sharp | Valida e converte as fotos enviadas pelo dono para WebP. A foto fica no Neon e é exibida no cardápio e no carrinho. |

## Onde ficam as informações do cliente?

Ao editar o perfil, por exemplo, o cliente digita o nome em um formulário React. Quando clica em **Salvar dados**, o navegador envia uma requisição para `/api/conta`. O servidor identifica o usuário pelo cookie de sessão, valida os campos e atualiza a linha correspondente no Neon. É essa gravação que permite recuperar o perfil em outro aparelho.

| Local | O que fica ali | Por quanto tempo ou para quê |
| --- | --- | --- |
| Memória da tela | Campos em edição, filtros e mensagens exibidas | Enquanto o componente está aberto. |
| `localStorage` | IDs dos produtos e quantidades do carrinho | O rascunho sobrevive ao recarregamento e é separado por visitante ou conta. |
| `sessionStorage` | ID do último pedido consultado | Facilita reabrir o pedido naquela aba. |
| Cookie `smart_session` | Token aleatório de sessão com a proteção `HttpOnly` | O navegador o envia à API. A sessão expira em sete dias ou é encerrada no logout. |
| Neon | Nome, celular, e-mail quando informado, perfil de acesso e hash da senha em `usuarios`. Endereço de entrega e WhatsApp de aviso ficam associados ao pedido. | Permite autenticar a conta, acompanhar pedidos e consultar o histórico. |

A senha é protegida com **scrypt** e um valor aleatório por senha (*salt*). No cadastro por celular, o código enviado pelo WhatsApp vale cinco minutos e permite até cinco tentativas. O servidor guarda o hash do código e, na tabela `sessoes`, o hash do token de sessão. As rotas administrativas conferem no servidor se a conta tem o papel de dono.

## Como o Chef Smart usa o cardápio e lembra da conversa?

1. A cada pergunta, a rota `/api/ia` consulta os **produtos ativos** no Neon. Busca nome, descrição, categoria e preço em centavos.
2. O servidor envia ao modelo esse cardápio e instruções para responder em português, respeitar o orçamento e recomendar apenas itens disponíveis. A integração usa uma API compatível com Chat Completions. Os padrões do código são o provedor Groq e o modelo `openai/gpt-oss-120b`, configuráveis por ambiente.
3. Para um cliente autenticado, o servidor acrescenta os **cinco pares mais recentes de pergunta e resposta daquela sessão** e a pergunta atual. Assim, depois de perguntar por um combo, o cliente pode dizer “e com uma bebida?” e o assistente recebe a referência anterior.
4. A conversa autenticada fica em `conversas_chef`. Ao reabrir o chat, a tela recupera o histórico da sessão. O logout exclui a sessão e suas mensagens por exclusão em cascata. Para visitantes, a conversa aparece na tela, mas cada chamada ao modelo leva apenas o cardápio e a pergunta atual.

O limite ao cardápio é dado pelas instruções e pelos dados enviados a cada chamada. O modelo pode errar: a resposta gerada não passa por uma checagem automática item por item. O Chef sugere combinações e oferece um atendimento guiado na própria conversa. O cliente escolhe os itens, informa entrega ou retirada e confirma no formulário. A API calcula o pedido com os preços do banco. A rota de IA envia o texto da conversa ao provedor, sem acrescentar os campos de perfil ou endereço.

## Do carrinho ao pedido

Ao confirmar, a API confere a disponibilidade e grava o pedido e seus itens em uma única operação. Cada item preserva a **quantidade e o preço unitário no momento da compra**. O dono acompanha os pedidos no painel e altera a etapa para preparo, saída para entrega ou retirada, e conclusão. O cliente acompanha em **Meus pedidos** e pode cancelar antes do preparo. Quando o aviso por WhatsApp está habilitado, o sistema solicita o envio da confirmação e das mudanças de etapa pelo OpenWA.

**Referências no código:** [loja e carrinho](../app/Shop.tsx), [contas](../app/api/conta/route.ts), [sessões](../lib/session.ts), [Chef Smart](../app/api/ia/route.ts), [pedidos](../app/api/pedidos/route.ts) e [estrutura do banco](../sql/).
