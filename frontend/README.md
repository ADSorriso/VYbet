# VYBET — Cassino de demonstração
Frontend estático para testes. Não aceita, paga ou converte dinheiro. Os créditos locais não possuem valor monetário.

## Jogos originais
- Neon Reels: três rolos com símbolos.
- Roda Esmeralda: seleção de uma entre duas cores.
- Dados Turbo: escolha do intervalo da soma de dois dados.
- Black 21: cartas, comprar/parar, banca e empate.

Filtros, busca, favoritos, saldo fictício e últimas 100 rodadas são locais ao navegador e separados por usuário/visitante. Rodadas incompletas de Black 21 são canceladas ao fechar a janela. Nenhum jogo usa os endpoints esportivos ou o saldo atual do backend. Login, cadastro e perfil continuam usando a configuração já existente. Recuperação de senha ainda não foi implementada.

**Importante:** a simulação roda no cliente e não representa infraestrutura para jogos com dinheiro real. Não existe integração com provedores, cassino ao vivo, pagamento, saque, depósito ou liquidação no servidor.

## Testar
Na pasta frontend, execute `python -m http.server 8000` e abra `http://localhost:8000`.
