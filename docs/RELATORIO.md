# Relatório técnico — Smart Burger AI
Integrantes: [preencher]. Entrega: 04/12/2026.

## Proposta e arquitetura
A aplicação auxilia clientes a escolher refeições por gosto e orçamento. React/Next.js envia fetch a Route Handlers; o servidor valida dados, usa Neon/PostgreSQL e consulta a API OpenAI. Segredos permanecem no servidor. O fluxo principal é criar, consultar e cancelar pedido simulado. A IA não executa pedidos e pode errar; usuário confere recomendações. Não há pagamentos nem dados reais.

## Wireframe de referência (elaborado junto à implementação)
```
[Marca] [Cardápio] [Carrinho] [Pedidos] [Assistente]
[Banner e chamada para IA]
Cardápio: [Filtro] [Produto + preço + adicionar] ...
Carrinho: [Itens +/-] [Total] [Nome fictício] [Confirmar]
Pedidos: [Código privado] [Consultar] [Itens] [Cancelar]
IA: [Pergunta] [Enviar] [Resposta + aviso]
```
## Modelo relacional
```mermaid
erDiagram
 PEDIDOS ||--|{ ITENS_PEDIDO : contem
 PRODUTOS ||--o{ ITENS_PEDIDO : compoe
 PEDIDOS { uuid id PK
 varchar cliente
 varchar status
 timestamptz criado_em }
 PRODUTOS { int id PK
 varchar nome UK
 text descricao
 varchar categoria
 int preco_centavos
 boolean ativo }
 ITENS_PEDIDO { int id PK
 uuid pedido_id FK
 int produto_id FK
 int quantidade
 int preco_centavos }
```
Três entidades, duas FKs. A tabela intermediária resolve N:N e guarda preço histórico. Valores em centavos evitam arredondamento. Restrições impedem quantidades inválidas e itens repetidos. Inserções de pedido e itens são transacionais. UUID aleatório limita consulta/cancelamento por posse do código.

## SQL e índice
Execute sql/02-consultas-indice.sql separadamente após criar pedidos. JOIN retorna produtos e subtotais; agregação contabiliza pedidos por status. Índice composto status/data atende filtro e ordenação. Capture EXPLAIN antes e depois e descreva o plano real (Seq Scan pode continuar em tabela pequena). Não foi medido ganho. Inserir resultados e capturas aqui.

## IA
POST /api/ia consulta produtos ativos e envia apenas nomes, descrições, categorias e preços, além da pergunta. Modelo configurável, resposta textual, limite de 500 caracteres e 350 tokens de saída, timeout de 20 segundos. Sem garantia de exatidão, alergênicos ou disponibilidade. Comparação: sem IA, cliente soma itens manualmente; com IA, recebe sugestão contextual para revisar. Registrar entrada e saída reais.

## Evidências pendentes
E1 GitHub: pastas, README e commits de três autores; explicar divisão.
E2 Persistência: captura do pedido após F5 e consulta SQL correspondente; explicar POST e tabelas.
E3 Integridade: diagrama e resultado JOIN; explicar FKs.
E4 Índice: capturas EXPLAIN antes/depois e interpretação real.
E5 IA: pergunta e resposta real, sem tokens; explicar contexto e limites.
E6 Produção: URL Vercel, mobile, loading/erro; explicar testes.

## Defesa (8–10 min)
0–1 min: problema e objetivo (integrante 1). 1–3:30: fluxo e F5 (1 e 2). 3:30–5: IA real (3). 5–6:30: banco, JOIN, índice (2). 6:30–8: GitHub, Vercel, segurança (3). 8–10: perguntas, todos.
