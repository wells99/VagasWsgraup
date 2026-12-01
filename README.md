# Painel de vagas — Next.js

Projeto independente em Next.js (App Router), React, TypeScript e Tailwind CSS. Reproduz a interface de `vagas.html`: cores, fonte Geist, cartões semanais, filtros por dia e tabela. O botão **Login** fica no canto superior direito e abre um modal com perfil e senha.

## Executar

Requer Node.js 22.12+ (ou Node.js 24 LTS).

```powershell
cd C:\Users\Windows\Downloads\VagasWsgraup\vagas-next
npm install
# Se o .env ainda não existir:
Copy-Item .env.example .env
# Preencha as senhas e AUTH_SESSION_SECRET no .env.
npm run dev
```

Abra http://localhost:3000. Os endereços `/vagas` e `/vagas.html` redirecionam para a página principal. O projeto Python original continua independente na porta 3001.

O `.env` desta cópia já foi configurado localmente com as senhas solicitadas e uma senha aleatória de 12 caracteres para Grade. Senhas e segredo de sessão não são versionados nem enviados ao navegador. Em outra instalação, preencha `AUTH_ADM_PASSWORD`, `AUTH_VENDEDOR_PASSWORD`, `AUTH_GRADE_PASSWORD` e `AUTH_SESSION_SECRET` (mínimo de 32 caracteres). Ao servir em HTTPS, configure `AUTH_COOKIE_SECURE=true`.

## Grade inicial

A estrutura foi copiada do quadro sincronizado em `localhost:3001` em **01/12/2026**: **29 horários, de segunda a sábado, capacidade semanal de 322**. As duas turmas de sábado pela manhã têm capacidade 26; as demais, 10. A nova grade começa com **zero alunos e todas as 322 vagas livres**, conforme a orientação final. Os números de alunos da fonte foram descartados.

A cópia está em `src/lib/initial-slots.ts`. Não há integração em execução com o Python, scraping, login externo, Google Fonts remoto ou consulta à fonte original. A fonte Geist é servida pela própria aplicação. O navegador consulta somente as APIs deste projeto.

## Grades e observações

Os atalhos **Grade semanal** e **Grade Técnico** alternam o quadro, seus totais, filtros por dia e observações. As oito turmas técnicas usam a imagem mais recente `analise/01-12.jpeg`, em `src/lib/technical-seed.ts`: capacidade total 323, 91 matrículas e saldo de 232 vagas livres. A carga técnica mantém os números da imagem, enquanto a grade interativa mantém os números já salvos. O arquivo antigo é lido em formato atualizado sem apagar contagens nem restaurar horários excluídos; o novo formato é persistido na próxima gravação normal.

As turmas técnicas incluem código, turno, dia, horário, aula inaugural e data de abertura quando informada. A imagem traz duas datas para a aula inaugural de CEC04-T: 06/02/2027 na tabela e 13/02/2027 na observação. Ambas foram preservadas e sinalizadas nas observações para conferência pelo Adm.

**Adm e Grade** podem editar as observações de cada categoria na área acima dos cartões. Visitantes e vendedores as veem automaticamente. Observações, matrículas e alterações estruturais usam a mesma fila e a mesma revisão da grade.

Avisos longos começam recolhidos, com aproximadamente 30% da altura original (respeitando um mínimo para leitura), e o botão destacado **Ver mais** abre o conteúdo completo. **Ver menos** recolhe novamente; avisos curtos aparecem inteiros. A medida acompanha a largura da tela e alterações no texto.

## Atualização automática e cache

Não há botão Atualizar nem consultas periódicas completas da grade. Uma conexão **Server-Sent Events (SSE)** entrega a fotografia pública inicial e o quadro atualizado após cada gravação. Visitantes, Adm e Vendedor aplicam os dados recebidos diretamente, sem um GET adicional por atualização. Somente o Grade consulta sua visão completa para incluir horários inativos, que não são enviados no canal público.

O servidor mantém os dados lidos em cache na memória; consultas repetidas reutilizam a leitura enquanto o carimbo do arquivo não muda. Gravações invalidam esse cache. Dentro da fila de escrita, a validação sempre lê o arquivo atual, sem confiar no cache. Um observador por processo detecta gravações de outro processo compartilhando o disco em aproximadamente 500 ms; eventos com a mesma revisão/data são deduplicados.

Nas consultas de recuperação e da visão do Grade, a API fornece **ETag**. O cliente pode enviar `If-None-Match`; quando nada mudou, a resposta é **304 sem corpo**. O cabeçalho `Cache-Control: private, no-cache` exige validação e impede o compartilhamento da visão autenticada. Nenhum cache é considerado autorização para vender: a última vaga continua protegida na fila pelo estado atual e pela revisão esperada.

O heartbeat, a cada 5 segundos, é uma mensagem pequena na conexão já aberta. Não consulta a API de login nem lê toda a grade. O cliente reconecta automaticamente e pausa edições se perder a conexão. A sessão é conferida na abertura, ao entrar e ao voltar à aba; sua expiração também é aplicada por um temporizador local. Em proxy reverso, habilite conexões SSE sem buffering, timeout maior que o heartbeat e, de preferência, HTTP/2 para atender muitas abas. A infraestrutura continua sendo um servidor Node com disco persistente; múltiplos servidores com discos independentes exigirão banco e canal de eventos compartilhados na próxima etapa.

## Perfis e regras

| Perfil | Permissão |
| --- | --- |
| Visitante | Consultar grade, totais e filtros sem login. |
| Vendedor | Adicionar alunos, um por vez com **+1** ou digitando uma quantidade maior. Cada aluno consome uma vaga livre; não ultrapassa a capacidade nem remove alunos. |
| Adm | Remover alunos, liberando vagas; preencher turma sem dados e editar observações de ambas as grades. |
| Grade | Criar, editar, desativar e excluir horários de ambas as grades; definir turma, turno, datas, capacidade, vagas e observações. Também ajusta alunos nos dois sentidos. |

Exemplo: capacidade 10, alunos 0, vagas livres 10. Vendedor clica **+1**: alunos 1, vagas livres 9. Adm clica **−1**: alunos 0, vagas livres 10.

Para um horário novo sem contagem confirmada, Grade deixa **Vagas livres** em branco ao cadastrar. A tabela exibe `--` com destaque amarelo e um aviso de preenchimento. O Adm preenche o número atual de alunos; depois disso, passa a poder apenas removê-los. Vendedor aguarda o preenchimento inicial. `0` é uma contagem confirmada, diferente de ausência de dados. Totais de alunos/vagas ficam `--` enquanto houver turma ativa pendente.

As regras também são verificadas pela API. A sessão usa cookie HttpOnly, SameSite=Strict e assinatura HMAC. **Adm e Vendedor permanecem conectados por 10 horas**, com múltiplas sessões independentes usando o mesmo login. **Grade permanece conectado por 1 hora e admite somente uma sessão ativa**: outro login é recusado até sair ou expirar. O prazo é fixo a partir do login e não reinicia ao recarregar. A reserva de Grade é persistida no disco, permanece após reiniciar o servidor e é liberada ao sair. Alterar uma senha ou o segredo invalida as sessões correspondentes. Escritas verificam a origem; o login limita tentativas por perfil. Para HTTPS atrás de proxy, configure também `APP_ORIGIN` com a origem pública exata.

Todas as alterações de Adm, Vendedor e Grade passam pela **mesma fila FIFO no servidor**, com trava em disco para processos que compartilham o arquivo. A validação e a gravação acontecem dentro da trava. Alterações simultâneas exigem a revisão atual da grade: uma gravação vencida é rejeitada, sem reenvio automático. Se dois vendedores disputarem a última vaga, somente um salva; o outro recebe um conflito e a tela carrega os valores atuais para conferência.

## Dados nesta etapa e Prisma

As senhas ficam em variáveis de ambiente. A grade é salva no servidor em `data/schedules.json` após a primeira edição, compartilhada por todos os visitantes e preservada após reiniciar. `SCHEDULES_FILE` permite mudar o destino. A gravação usa trava em disco e substituição atômica, sem dados em `localStorage`. Preserve a pasta `data` ao atualizar a aplicação.

Este armazenamento exige um processo Node com disco persistente; a integração com banco fica para a próxima etapa. Se um encerramento forçado deixar `data/schedules.json.lock`, pare as instâncias deste projeto antes de remover somente essa pasta de trava e reiniciar. Erros de leitura não zeram nem sobrescrevem os dados existentes.

Prisma está instalado com os modelos `Schedule`, `BoardNotes` e `BoardVersion`, usando SQLite como preparação local. O schema fica em `prisma/schema.prisma`, a configuração em `prisma.config.ts`, e `DATABASE_URL` está reservada para a próxima etapa. **O banco não é usado e nenhuma migração é aplicada nesta entrega.** Para conferir ou gerar o cliente:

```powershell
npm run prisma:validate
npm run prisma:generate
```

## Verificações e produção

```powershell
npm test
npm run typecheck
npm run build
npm run test:api
npm start
```

Os testes unitários verificam permissões, ausência de dados, validação, assinatura e duração de sessão, exclusividade de Grade, fila FIFO, persistência e concorrência. O teste HTTP inicia o build de produção em uma porta temporária, usa arquivo temporário e credenciais exclusivas; verifica SSE, duas sessões disputando a última vaga, cookies de 10h/1h, login simultâneo por perfil e persistência após reiniciar. Ele não altera o quadro de trabalho.

Documentação das tecnologias: [Next.js Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route), [Tailwind com Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Prisma Config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), [Requisições condicionais HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests).
