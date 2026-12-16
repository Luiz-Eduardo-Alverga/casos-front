# Reports — decisões travadas

Não reabrir sem o usuário decidir de novo.

1. **Marcar um report como Requisito Incompleto não limpa a data limite, em nenhum caminho.** Vale para a
   listagem de Reports, a edição e o conector do Claude. **Por quê:** decisão do usuário (2026-12-16),
   ao ver que a listagem limpava a data e a edição normalmente não. "Concluir requisito pendente"
   continua calculando um prazo novo. Implementada na listagem e na edição em 2026-12-16; o
   conector segue a mesma regra na Parte 4 da especificação em
   [`conector-claude/`](../conector-claude/README.md).
