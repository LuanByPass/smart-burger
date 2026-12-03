# Testes — todos pendentes de execução real
| Cenário | Resultado esperado |
|---|---|
| Cardápio | Produtos do banco, filtro funciona |
| Carrinho vazio / nome vazio | Não cria pedido |
| Pedido válido | HTTP 201 e itens persistidos |
| F5 e reabertura com código | Mesmo pedido e valores |
| Cancelamento | Status cancelado persistido |
| Código inexistente | 404 e mensagem |
| Quantidade inválida via API | 400 |
| IA: combo até R$45 | Resposta real contextual, conferir soma |
| IA sem chave ou limite | Mensagem amigável, cardápio continua |
| Mobile e teclado | Navegação, foco, labels e contraste |
| Build e produção | npm run build e fluxo completo no Vercel |

Checklist: validar todos os 46 itens do edital original; preencher trio, registrar wireframe/diagrama, commits reais, links, prints E1–E6, EXPLAIN e defesa. Extras: filtro, identidade, cronograma, contexto IA e issues/preview (criar no GitHub/Vercel). Não marcar itens não testados.
