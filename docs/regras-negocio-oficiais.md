# Magic Anki Deck Generator - Regras de Negocio Oficiais

## 1. Objetivo do sistema

O Magic Anki Deck Generator permite criar e atualizar decks de estudo do Anki a partir de listas de cartas de Magic: The Gathering.

O sistema deve manter uma base unica de cartas, evitar duplicidade no banco de dados e consultar a API do Scryfall somente quando uma carta ainda nao existir localmente.

## 2. Conceitos principais

### 2.1. Deck

Um deck representa uma colecao de cartas que sera exportada como arquivo `.apkg`.

Cada deck possui:

- Nome obrigatorio;
- Descricao opcional;
- Identificador estavel de deck no Anki;
- Identificador de modelo de nota no Anki;
- Lista de cartas vinculadas por meio da tabela `deck_cards`.

### 2.2. Carta

Uma carta representa o registro canonico salvo a partir dos dados do Scryfall.

Cada carta deve ser salva uma unica vez por `scryfall_id`. Quando uma lista importar uma carta que ja existe no banco, o sistema deve reutilizar o registro existente.

### 2.3. Vinculo entre deck e carta

O relacionamento entre decks e cartas e feito por `deck_cards`.

Esse vinculo guarda:

- Deck;
- Carta;
- Quantidade;
- Secao do deck;
- Ordem original de entrada;
- Nome digitado na lista importada.

Uma mesma carta pode estar em varios decks sem duplicar o registro da carta.

## 3. Fluxos principais

### 3.1. Escolha inicial

A interface deve permitir que o usuario escolha entre:

1. Criar novo deck;
2. Atualizar deck existente.

Essa escolha define quais validacoes e operacoes serao executadas.

## 4. Criacao de novo deck

### 4.1. Nome obrigatorio

Um novo deck nao pode ser salvo sem nome.

Se o campo de nome estiver vazio ou contiver apenas espacos, o sistema deve impedir a importacao e exibir:

```text
Informe um nome para o deck antes de continuar.
```

### 4.2. Lista de cartas obrigatoria

Para criar um deck, o usuario deve informar uma lista com pelo menos uma carta valida.

Se nenhuma carta valida for resolvida, o sistema deve impedir a criacao.

### 4.3. Resolucao de cartas

Para cada carta da lista:

1. O sistema normaliza o nome informado;
2. Procura a carta no banco local pelo nome exato, completo ou de uma das faces, sem diferenciar maiusculas, acentos e pontuacao;
3. Se a carta existir no banco, reutiliza esse registro;
4. Se a carta nao existir no banco, busca no Scryfall pelo nome exato;
5. Se o Scryfall retornar a carta com esse nome, salva ou atualiza o registro local;
6. Associa a carta ao novo deck;
7. Se nao houver nome exato, a linha fica invalida e o sistema oferece nomes parecidos. Uma sugestao nunca entra no deck sem escolha da pessoa;
8. Se o nome servir para mais de uma carta, a pessoa escolhe qual usar.

### 4.4. Duplicidade

O sistema nao deve duplicar cartas ja salvas.

Cartas repetidas dentro da mesma lista podem ser consolidadas pelo vinculo do deck, mantendo a quantidade final correta.

## 5. Atualizacao de deck existente

### 5.1. Listagem de decks

Ao escolher atualizar um deck existente, o sistema deve listar todos os decks ativos salvos no banco.

O usuario deve selecionar um deck antes de executar a atualizacao.

### 5.2. Lista nova como fonte da verdade

Na atualizacao, a nova lista importada passa a ser a composicao vigente do deck.

O sistema deve comparar:

- Cartas atualmente vinculadas ao deck;F
- Cartas resolvidas a partir da nova lista.

### 5.3. Classificacao das cartas

Durante a atualizacao, cada carta deve cair em uma das categorias:

- Ja estava no deck selecionado: manter no deck;
- Nao estava no deck, mas ja existia no banco: associar ao deck sem buscar no Scryfall;
- Nao existia no banco: buscar no Scryfall, salvar e associar ao deck;
- Estava no deck antigo, mas nao veio na nova lista: remover o vinculo do deck.

### 5.4. Regras de persistencia na atualizacao

Para atualizar um deck:

1. Resolver todas as cartas da nova lista;
2. Impedir a atualizacao se nenhuma carta valida for encontrada;
3. Consolidar quantidades por carta;
4. Remover de `deck_cards` as cartas que sairam da nova lista;
5. Remover do banco de notas Anki local (`anki_notes`) as notas das cartas removidas daquele deck;
6. Criar ou atualizar os vinculos em `deck_cards` para as cartas que ficaram ou entraram;
7. Manter o mesmo `anki_deck_id` do deck para preservar a identidade do deck no Anki.

### 5.5. Edicao de nome e descricao

O nome e a descricao de um deck ativo podem ser editados, com as mesmas validacoes da criacao (sem espacos nas pontas, nome obrigatorio e de ate 180 caracteres).

A edicao nao altera `anki_deck_id`, `anki_model_id`, cartas nem GUIDs das notas.

O aplicativo Anki reconhece o deck pelo nome ao importar. Se o deck ja foi importado, ele deve ser renomeado tambem no Anki antes da nova importacao; caso contrario, as cartas antigas (com o progresso) ficam no deck antigo e as novas entram em um deck com o nome novo.

### 5.6. Lixeira

Excluir um deck o move para a lixeira (`is_active = false`). Nada e apagado: cartas, notas, versoes, exportacoes e identificadores continuam guardados.

Um deck na lixeira nao aparece na lista de decks e nao pode ser consultado, editado, atualizado nem gerar `.apkg`. Ele pode ser restaurado. Nao ha prazo, limpeza automatica nem exclusao definitiva.

## 6. Consulta ao Scryfall

O Scryfall so deve ser chamado quando a carta nao existir no banco local.

O sistema deve evitar chamadas repetidas na mesma importacao quando o mesmo nome aparecer mais de uma vez.

Cartas encontradas no banco local nao devem sofrer atraso artificial de rate limit.

## 7. Geracao do arquivo Anki

### 7.1. Arquivo `.apkg`

O sistema gera um arquivo `.apkg` contendo:

- Deck com `anki_deck_id` estavel;
- Modelo com `anki_model_id` estavel;
- Notas com GUID estavel por par deck + carta Scryfall;
- Imagens de frente e verso;
- Midias baixadas e vinculadas ao pacote.

### 7.2. Preservacao de progresso

Para preservar progresso no Anki, o sistema deve manter GUIDs estaveis para cartas que continuam no mesmo deck.

Na pratica:

- Carta mantida no deck deve manter o mesmo GUID;
- Carta nova deve receber novo GUID;
- Carta removida deixa de ser enviada no novo pacote gerado.

### 7.3. Limite tecnico do APKG

O arquivo `.apkg` gerado representa a composicao atual do deck no sistema, mas o formato APKG, sozinho, nao garante exclusao automatica de notas antigas que ja estejam no cliente Anki do usuario.

O sistema ja remove o vinculo e a nota local das cartas que sairam. Para exclusao automatica dentro do aplicativo Anki sem acao manual, sera necessaria uma integracao complementar futura, como AnkiConnect ou um add-on do Anki, pois essa operacao depende do cliente Anki executar a remocao.

## 8. Regras obrigatorias consolidadas

1. O sistema deve criar novos decks.
2. O sistema deve atualizar decks existentes.
3. Novo deck deve ter nome obrigatorio.
4. A atualizacao deve listar decks ativos salvos.
5. A carta deve ser procurada no banco antes de consultar o Scryfall.
6. Cartas ja salvas nao devem ser duplicadas.
7. O Scryfall so deve ser chamado para cartas ausentes no banco.
8. Cartas ja existentes podem ser associadas a novos decks.
9. A atualizacao deve reconhecer cartas mantidas, adicionadas e removidas.
10. A nova lista importada em uma atualizacao e a fonte da verdade da composicao do deck.
11. Sem nome exato, o sistema sugere e a pessoa escolhe.
12. Excluir move o deck para a lixeira, de onde pode ser restaurado.
13. O `.apkg` deve usar identificadores estaveis para preservar progresso das cartas mantidas no Anki.
