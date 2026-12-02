# Melhorias visuais e de uso — dezembro de 2026

Na primeira etapa (seções 1 a 7) só o `frontend/` mudou. Na segunda (seção 9) o backend ganhou três melhorias aprovadas. Banco, gerador Python, `.env` e formato do `.apkg` continuam iguais, sem migração e sem dependência nova.

## 1. Identidade

| Decisão | Por quê |
| --- | --- |
| Verde-petróleo `#2b6f5d` / `#275847` sobre neutros frios e claros | São as cores que já identificavam o projeto. |
| Tema claro por padrão e tema escuro com botão | O claro combina com a ideia de mesa; a escolha fica lembrada no navegador. |
| Da Fabiola: Inter e JetBrains Mono, base de 15px, controles de 38px, raios de 8 e 12px, sombra discreta, selos em pílula e filtros compactos | Mesma família visual. |
| Diferente da Fabiola: barra no topo, trilha de 4 etapas e bancada em duas partes, sem menu lateral nem dourado | Cada projeto com a sua identidade. |
| Cores de mana só em filtros, custo e resumo, com letra ou nome junto | Servem de informação, não de enfeite, e não dependem só da cor. |
| Bolinhas próprias com letra ou número e ícones de traço | Não copia símbolos nem marcas oficiais. As imagens das cartas seguem vindo do Scryfall. |

## 2. Fluxo

| Decisão | Por quê |
| --- | --- |
| Etapas Lista → Conferência → Salvar → Gerar .apkg sempre visíveis | Mostra onde a pessoa está e o que falta. A ordem obrigatória não mudou. |
| Só o botão do próximo passo fica verde, com uma frase explicando | Antes havia até quatro botões de mesmo peso. |
| “Buscar cartas” aceita o clique e mostra o campo que falta | Antes ficava apagado e a mensagem de nome obrigatório (regra 4.1) nunca aparecia. |
| Escolha de deck em janela com busca, data e final do ID | Há decks com o mesmo nome e a lista antiga não permitia distingui-los. |
| Confirmação própria para excluir, com nome e data (agora vai para a lixeira) | Diminui o risco de apagar o deck repetido errado. |
| Pergunta antes de descartar uma lista alterada | Trocar de deck ou de fluxo apagava o trabalho em silêncio. |
| Rascunho do deck novo guardado no navegador até a criação | Recarregar a página não perde a lista. |
| Quadro “cartas saem do deck” antes de salvar e selo “Entra” | A lista nova é a fonte da verdade (regra 5.2): a remoção precisa ser vista antes. |
| Aviso de que a exclusão dentro do Anki é manual | Explica o limite da regra 7.3 na hora certa. |

## 3. Lista de cartas

- Linhas numeradas, contador e marca por situação: banco, Scryfall, nome diferente, erro e repetida.
- Erros por linha com “Ir à linha”, “Procurar” (abre o Scryfall só quando clicado) e “Remover”. O que foi corrigido some na hora.
- “Organizar lista” soma repetidas e tira “x”, códigos de edição e títulos de seção. Cartas de reserva entram na mesma lista, porque o sistema tem uma seção só. Há “Desfazer”.
- “Abrir .txt” ou soltar o arquivo sobre a lista.

## 4. Prévia

- Cartas como destaque, em três tamanhos ou em lista, com quantidade e origem.
- Busca, filtros por cor, tipo e origem, e cinco ordenações.
- Ampliar com texto, custo e edição; setas trocam de carta; cartas dupla-face viram.
- Aviso “Conferir” quando o nome encontrado difere do digitado: a busca do Scryfall é aproximada e pode trazer a carta errada sem dar erro.
- Resumo com total, terrenos, custo médio, curva e cores, usando dados que a API já enviava. No celular começa fechado.
- Espaços de carregamento, tempo decorrido, aviso de prévia desatualizada, imagem com falha e estados vazios.

## 5. Travas corrigidas na tela

1. Buscar de novo um deck salvo sem mudanças bloqueava salvar **e** gerar. Agora a geração segue liberada.
2. Voltar à lista salva depois de uma busca com erro mantinha a geração bloqueada pelos erros antigos.
3. Voltar ao texto de uma busca com erro mostrava “Validado”.
4. O aviso “Deck criado” era trocado na mesma hora por “Deck carregado”.

## 6. Código, celular e acesso

- `App.tsx` guarda o fluxo; a lógica foi para `src/lib/` e as partes da tela para `src/components/`.
- Até 900px, abas Lista e Cartas, com ações fixas embaixo.
- Foco visível, janelas nativas que fecham com Esc, textos para leitor de tela e respeito a “reduzir movimento”.
- Atalhos: Ctrl/⌘+Enter busca, Ctrl/⌘+S cria ou salva, `/` procura, `?` mostra a ajuda.
- Acentos corrigidos; as mensagens do servidor ganham acento só na apresentação.

## 7. Verificação

- **Com o backend real:** lista dos 15 decks, abertura de decks e prévia de um deck existente. A lista de decks ficou igual antes e depois.
- **Com resposta simulada no navegador:** criar, salvar, excluir, gerar, link de download, erro do servidor, backend desligado, nenhum deck e cartas com erro ou vindas do Scryfall.
- Larguras de 320 a 1920px sem rolagem horizontal, console sem erros, contraste de texto de pelo menos 4,5:1 nos dois temas (medido nas telas principais e janelas; botões desativados ficam fora do critério) e build passando.
- **Não conferido:** gravação e geração reais, carta nova real no Scryfall, arquivo arrastado, celular físico e leitor de tela.

## 8. Recomendações futuras, por prioridade

| # | Recomendação | Benefício | Esforço |
| --- | --- | --- | --- |
| 1 | **Feita** — nome exato antes do aproximado | Ver seção 9 | — |
| 2 | Mandar o progresso carta a carta na busca e na geração (backend) | Listas novas grandes deixam de parecer travadas | Médio |
| 3 | Integrar com AnkiConnect | Apaga no Anki as cartas que saíram e dispensa importar à mão | Alto |
| 4 | **Feita** — editar nome e descrição | Ver seção 9 | — |
| 5 | **Feita** — lixeira, sem prazo | Ver seção 9 | — |
| 6 | Tirar `rawScryfallJson` da resposta da API | Telas mais rápidas | Baixo |
| 7 | Contagem de cartas e capa na lista de decks (API) | Acha o deck pela imagem | Baixo |
| 8 | Histórico: baixar `.apkg` anteriores (as tabelas já existem) | Não precisa gerar de novo | Médio |
| 9 | Escolher a edição/arte da carta | Estudo com a arte preferida | Médio |
| 10 | Importar por link (Moxfield, Archidekt) | Menos copiar e colar | Médio |
| 11 | Seções comandante, principal e reserva | Organiza melhor o estudo | Alto |
| 12 | Testes automáticos do fluxo | Protege as regras em mudanças futuras | Médio |
| 13 | **Feita** — identificação ao baixar as imagens | Ver seção 10 | — |

## 9. Segunda etapa: melhorias no servidor

| Melhoria | Como ficou | Decisão e porquê |
| --- | --- | --- |
| Nome exato | Banco primeiro, depois Scryfall, sempre pelo nome exato (completo ou de uma face). Sem exato, aparecem até 5 sugestões com “Usar” | Maiúsculas, acentos e pontuação não contam como erro de nome. A pessoa escolhe, a quantidade da linha é mantida e a lista precisa ser buscada de novo, para não pular a conferência |
| Editar deck | Lápis ao lado do deck | Muda só nome e descrição; o aviso sobre o Anki aparece ao trocar o nome |
| Lixeira | “Decks salvos” → “Lixeira”, e “Desfazer” logo após excluir | Usa o campo `is_active` que já existia. Antes, excluir apagava em cascata vínculos, notas, versões e exportações; mídias e arquivos `.apkg` ficavam |

**Efeito de mudar o nome no Anki.** O gerador põe o nome novo dentro do arquivo e no nome do arquivo, com os mesmos identificadores e GUIDs. Testado com a biblioteca do Anki 25.09.4 em coleção temporária: o progresso não se perde, mas o Anki junta decks pelo nome. Sem renomear também no Anki, as cartas antigas ficam no deck antigo e as novas vão para outro. Renomeando antes nos dois, tudo fica junto. Pelo mesmo motivo, decks diferentes com o mesmo nome caem no mesmo deck do Anki.

**Verificação da segunda etapa**

- *De verdade, em banco descartável já apagado:* 20 testes da API (Scryfall e imagens simulados; banco e gerador Python reais). Pela tela, com Scryfall e imagens reais: sugestão, criação, geração, download, edição, atualização, exclusão e restauração. Na geração pela tela, o servidor de teste recebeu de fora a identificação da recomendação 13, sem mudar o código.
- *No banco real, só leitura e prévia:* os 15 decks conferem com a busca exata, sem carta inválida e sem chamada ao Scryfall. As nove tabelas ficaram idênticas antes e depois (comparadas por resumo criptográfico).
- *Simulado:* o fluxo antigo completo da tela foi repetido com gravações simuladas.
- *Interface:* dois temas, 390 e 320px, contraste e console sem erros nas telas novas.
- *Não conferido:* importação clicando no aplicativo Anki, celular físico e leitor de tela.

## 10. Correção do download das imagens

O Scryfall passou a recusar (erro 400) quem baixa imagens sem se identificar, e a geração falhava para cartas com imagem ainda não baixada.

- O download envia a mesma identificação da busca, `magic-anki-deck-generator/0.1`, em uma constante única (`scryfallClient.ts`). Ela já era genérica, sem dados pessoais.
- Se o download falhar, a mensagem diz qual carta e por quê: imagem inexistente, limite de downloads, recusa com o motivo, falha do Scryfall ou falta de conexão.
- Verificação: 22 testes da API passando, incluindo o cabeçalho e três falhas; geração real pelo código compilado, em banco descartável, baixando imagens novas do Scryfall sem ajuste por fora. Banco real, imagens e `.apkg` existentes idênticos antes e depois.

## 11. Ajustes visuais pedidos (dezembro de 2026)

| Pedido | Como ficou |
| --- | --- |
| Azul e cinza calmos no lugar do verde | Azul-acinzentado `#3e5f83` sobre cinzas frios; no escuro, `#8eadd2`. As cores de mana continuam só como informação. |
| Prévia menor sem cartas | Sem cartas, o painel do deck fica com cerca de 60% da largura. O painel também ficou mais largo nas duas telas. |
| Descrição abaixo do nome | Os dois campos ficam um sobre o outro; a descrição continua opcional. Em “Atualizar”, a descrição aparece abaixo do deck e abre a edição. |
| Títulos | “Criar deck para o Anki” e “Atualizar deck para o Anki”. |
| Dicas sob os títulos | A dica da etapa fica sob o título do painel e “Uma carta por linha…” sob “Lista de cartas”. Não há mais texto abaixo do nome do deck nem perto dos botões. |
| Organizar lista | Removido. “Desfazer” continua após usar uma sugestão ou remover uma linha. |
| Busca | Faixa “Buscando cartas…” com quatro cartas se embaralhando (parada para quem pede menos movimento). |
| Resumo | Ficam Cartas, Terrenos, curva de mana e cores. Saíram “Diferentes”, “Custo médio” e a fileira de selos (Total, Banco, Scryfall etc.). |
| Filtro de origem | Removido; o ícone de origem continua em cada carta. |
| Etapas | Blocos com fundo azul-claro quando concluídos e borda azul na etapa atual, ligados por traços. |
| Geração do .apkg | Abre um pop-up com cartas caindo em uma caixa; no fim, a caixa recebe um selo e aparece “Baixar arquivo .apkg”. Se der erro, mostra o motivo e “Tentar de novo”. O pop-up pode ser fechado durante a geração; depois, “Baixar .apkg” o reabre. |

Conferido com gravações simuladas: telas vazia, buscando, com erro, atualizar e pop-up (gerando, pronto, erro), nos dois temas, com contraste AA, a 390px sem rolagem lateral e sem erros no console.
