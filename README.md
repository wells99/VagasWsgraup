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

O arquivo de trabalho local foi posteriormente atualizado pela imagem `analise/01-12.jpeg`: o profissionalizante possui **26 horários ativos, capacidade 292, 235 alunos e 57 vagas livres**. Conforme a escolha do usuário, os três casos de 11 matrículas para capacidade 10 foram registrados com 10 alunos. Os horários de terça 08h–10h e 10h–12h e sexta 13h–15h, ausentes da imagem, foram desativados e continuam cadastrados. A atualização preservou o Presencial e as observações e criou uma cópia de segurança em `data/schedules.json.before-professional-01-12.*.json`. A futura importação `db:import -- --apply` usa esse arquivo de trabalho atualizado, incluindo os horários inativos; a configuração inicial acima só se aplica quando não existe arquivo salvo.

## Grades e observações

Os atalhos **Grade semanal** e **Grade Presencial** alternam o quadro, seus totais, filtros por dia e observações. As oito turmas presenciais usam a imagem mais recente `analise/01-12.jpeg`, em `src/lib/presencial-seed.ts`: capacidade total 323, 91 matrículas e saldo de 232 vagas livres. A carga presencial mantém os números da imagem, enquanto a grade interativa mantém os números já salvos. O arquivo antigo é lido em formato atualizado sem apagar contagens nem restaurar horários excluídos; o novo formato é persistido na próxima gravação normal.

As turmas presenciais incluem código, turno, dia, horário, aula inaugural e data de abertura quando informada. A imagem traz duas datas para a aula inaugural de CEC04-T: 06/02/2027 na tabela e 13/02/2027 na observação. Ambas foram preservadas e sinalizadas nas observações para conferência pelo Adm.

A categoria usa `presencial` no código, nas APIs e nas novas gravações. O formato atual dos dados é a versão 3. A leitura converte automaticamente o nome anterior para `presencial`, inclusive a chave das observações, preservando IDs, matrículas, datas, revisão e turmas desativadas ou excluídas. Os registros existentes não precisam ser recadastrados e o nome anterior permanece apenas na compatibilidade e nos testes de migração.

Para bancos que já receberam a carga anterior, a migração adicional `prisma/migrations/20261201010000_presencial/migration.sql` padroniza a categoria, a chave de unicidade e a chave das observações. Ela usa a mesma trava das gravações do painel e não altera IDs, capacidades ou matrículas. A aplicação também lê e edita os registros antigos antes dessa migração. **A migração remota não foi executada nesta alteração.** Quando for aplicá-la, pare as instâncias do painel, execute `npm run db:deploy`, compile e reinicie. Não repita `db:import -- --apply` em um banco já preenchido.

**Adm e Grade** podem editar as observações de cada categoria na área acima dos cartões. Visitantes e vendedores as veem automaticamente. Observações, matrículas e alterações estruturais usam a mesma fila e a mesma revisão da grade.

Avisos longos começam recolhidos, com aproximadamente 30% da altura original (respeitando um mínimo para leitura), e o botão destacado **Ver mais** abre o conteúdo completo. **Ver menos** recolhe novamente; avisos curtos aparecem inteiros. A medida acompanha a largura da tela e alterações no texto.

## Atalhos no celular

Até 620px, a tabela mostra apenas os dados. Os controles por linha continuam disponíveis no computador. No celular, os atalhos circulares ficam fixos à direita, 104px acima da borda inferior, além da área segura do dispositivo:

- Vendedor: botão verde com pessoa e sinal de adição, para adicionar um aluno.
- Adm: botão verde para adicionar um aluno, vermelho suave para remover um aluno e azul claro de anotações para editar observações.
- Grade: atalhos para observações e para editar uma grade/horário ou abrir o cadastro de um novo registro.

O modal permite escolher grade, dia e turma/horário somente por cliques. A alteração de alunos exige a seleção explícita e uma confirmação; não há horário pré-selecionado. A lista acompanha as atualizações ao vivo e uma revisão alterada exige selecionar novamente antes de confirmar. Turmas lotadas não permitem adicionar alunos; horários sem alunos não permitem remover. O Adm também consegue preencher contagens pendentes (`--`) com um seletor de quantidade.

O Adm pode alterar várias matrículas de uma vez. No computador, edite diretamente o campo **Alunos** e clique em **Salvar**. No celular, abra o atalho verde ou vermelho, escolha **Quantidade total**, selecione a grade/turma e edite **Quantidade de alunos**, que começa com o valor atual. Informe o total final (por exemplo, de 10 para 7 se três alunos saíram) e confirme em **Salvar quantidade**. Esse modo também permite selecionar turmas cheias, vazias ou com contagem pendente. Aceita somente números inteiros entre zero e a capacidade; a atualização usa a mesma transação e proteção de revisão das alterações individuais. Os atalhos de um aluno continuam disponíveis.

O atalho de observações inicia com **Presencial** selecionado. Depois de confirmar a categoria, abre o editor existente com o texto atual. O atalho do Grade abre o formulário existente com os dados atuais do horário selecionado. A marca da aba do navegador é um SVG em `src/app/icon.svg`, reproduzindo a imagem fornecida.

## Atualização automática e cache

Não há botão Atualizar nem consultas periódicas completas da grade. Uma conexão **Server-Sent Events (SSE)** entrega a fotografia pública inicial e o quadro atualizado após cada gravação. Visitantes, Adm e Vendedor aplicam os dados recebidos diretamente, sem um GET adicional por atualização. Somente o Grade consulta sua visão completa para incluir horários inativos, que não são enviados no canal público.

O servidor mantém os dados lidos em cache na memória; consultas repetidas reutilizam a leitura enquanto o carimbo do arquivo não muda. Gravações invalidam esse cache. Dentro da fila de escrita, a validação sempre lê o arquivo atual, sem confiar no cache. Um observador por processo detecta gravações de outro processo compartilhando o disco em aproximadamente 500 ms; eventos com a mesma revisão/data são deduplicados.

Nas consultas de recuperação e da visão do Grade, a API fornece **ETag**. O cliente pode enviar `If-None-Match`; quando nada mudou, a resposta é **304 sem corpo**. O cabeçalho `Cache-Control: private, no-cache` exige validação e impede o compartilhamento da visão autenticada. Nenhum cache é considerado autorização para vender: a última vaga continua protegida na fila pelo estado atual e pela revisão esperada.

O heartbeat, a cada 5 segundos, é uma mensagem pequena na conexão já aberta. Não consulta a API de login nem lê toda a grade. O cliente reconecta automaticamente e pausa edições se perder a conexão. A sessão é conferida na abertura, ao entrar e ao voltar à aba; sua expiração também é aplicada por um temporizador local. Em proxy reverso, habilite conexões SSE sem buffering, timeout maior que o heartbeat e, de preferência, HTTP/2 para atender muitas abas. O modo JSON exige disco compartilhado entre os processos. O modo Prisma compartilha os dados de negócio pelo banco e acompanha alterações entre processos conforme descrito a seguir; a reserva de login Grade continua exigindo disco compartilhado.

Com `DATA_STORE=prisma`, cada processo com visitantes conectados consulta somente a revisão do quadro uma vez por segundo, compartilhando essa consulta entre todos os navegadores. As turmas e observações são relidas somente quando a revisão muda. Uma gravação feita no mesmo processo é enviada imediatamente por SSE após o commit; gravações de outros processos são percebidas na próxima conferência da revisão (normalmente em 1–2 segundos). Não exige Redis nem uma conexão ao banco por visitante. O pool usa até três conexões por processo, adequado para começar com o banco compartilhado. Sem visitantes, o observador é encerrado. O heartbeat continua sem consultar o banco.

## Perfis e regras

Na abertura, a página confere a sessão e mostra automaticamente o modal de login quando o visitante está deslogado. Fechar o modal libera a consulta pública normalmente, e o botão Login do topo continua disponível. Enquanto permanecer sem login, a página recarrega a cada **cinco minutos** e volta a apresentar o modal; fechar ou abrir o modal manualmente não reinicia esse prazo. Antes dessa recarga, a sessão é conferida novamente para reconhecer um login feito em outra aba. Fazer login cancela a recarga de visitante.

Ao vencer a sessão (10 horas para Adm/Vendedor, 1 hora para Grade), a página recarrega e volta a pedir login. Se a aba tiver sido suspensa, o vencimento é conferido ao retornar. A identificação do perfil permanece no topo durante a sessão válida. Esses prazos não alteram a atualização ao vivo da grade.

| Perfil | Permissão |
| --- | --- |
| Visitante | Consultar grade, totais e filtros sem login. |
| Vendedor | Adicionar alunos, um por vez com **+1** ou digitando uma quantidade maior. Cada aluno consome uma vaga livre; não ultrapassa a capacidade nem remove alunos. |
| Adm | Adicionar e remover alunos dentro da capacidade; preencher turma sem dados e editar observações de ambas as grades. |
| Grade | Criar, editar, desativar e excluir horários de ambas as grades; definir turma, turno, datas, capacidade, vagas e observações. Também ajusta alunos nos dois sentidos. |

Exemplo: capacidade 10, alunos 0, vagas livres 10. Vendedor clica **+1**: alunos 1, vagas livres 9. Adm clica **−1**: alunos 0, vagas livres 10.

Para um horário novo sem contagem confirmada, Grade deixa **Vagas livres** em branco ao cadastrar. A tabela exibe `--` com destaque amarelo e um aviso de preenchimento. O Adm preenche o número atual de alunos e pode aumentá-lo ou diminuí-lo, respeitando a capacidade. No celular, o preenchimento inicial continua disponível pelo atalho de remoção. Vendedor aguarda o preenchimento inicial. `0` é uma contagem confirmada, diferente de ausência de dados. Totais de alunos/vagas ficam `--` enquanto houver turma ativa pendente.

As regras também são verificadas pela API. A sessão usa cookie HttpOnly, SameSite=Strict e assinatura HMAC. **Adm e Vendedor permanecem conectados por 10 horas**, com múltiplas sessões independentes usando o mesmo login. **Grade permanece conectado por 1 hora e admite somente uma sessão ativa**: outro login é recusado até sair ou expirar. O prazo é fixo a partir do login e não reinicia ao recarregar. A reserva de Grade é persistida no disco, permanece após reiniciar o servidor e é liberada ao sair. Alterar uma senha ou o segredo invalida as sessões correspondentes. Escritas verificam a origem; o login limita tentativas por perfil. Para HTTPS atrás de proxy, configure também `APP_ORIGIN` com a origem pública exata.

Todas as alterações de Adm, Vendedor e Grade passam pela **mesma fila FIFO no servidor**, com trava em disco para processos que compartilham o arquivo. A validação e a gravação acontecem dentro da trava. Alterações simultâneas exigem a revisão atual da grade: uma gravação vencida é rejeitada, sem reenvio automático. Se dois vendedores disputarem a última vaga, somente um salva; o outro recebe um conflito e a tela carrega os valores atuais para conferência.

## Dados e Prisma — MySQL/MariaDB Hostinger

As senhas ficam em variáveis de ambiente. A grade é salva no servidor em `data/schedules.json` após a primeira edição, compartilhada por todos os visitantes e preservada após reiniciar. `SCHEDULES_FILE` permite mudar o destino. A gravação usa trava em disco e substituição atômica, sem dados em `localStorage`. Preserve a pasta `data` ao atualizar a aplicação.

Este armazenamento local exige um processo Node com disco persistente. Se um encerramento forçado deixar `data/schedules.json.lock`, pare as instâncias deste projeto antes de remover somente essa pasta de trava e reiniciar. Erros de leitura não zeram nem sobrescrevem os dados existentes.

O repositório Prisma está implementado para **MySQL/MariaDB**, inclusive o banco da hospedagem compartilhada da Hostinger. O modo atual permanece `DATA_STORE=json`. **Nenhuma conexão à Hostinger, criação de tabela ou envio de dados remotos foi executado nesta preparação.** O cliente é criado somente quando uma operação precisa do banco; instalar dependências, gerar o cliente, validar o schema e compilar não abrem conexões.

O banco guarda todos os dados de negócio: ambas as grades, códigos e turnos das turmas, dias/horários, capacidade, vagas livres (inclusive `null` para dados pendentes), matrículas calculadas pela capacidade menos vagas, datas, status ativo/inativo, observações, revisão e data da última alteração. Os modelos são `Schedule`, `BoardNotes` e `BoardVersion`. Senhas e segredo de login continuam no `.env`; sessões não são importadas. A reserva exclusiva do Grade continua no disco via `SCHEDULES_FILE`, exigindo disco persistente compartilhado entre processos que atendam esse login. Filtros e modais são estado temporário de navegação.

Todas as gravações no banco obtêm a mesma trava de linha `BoardVersion` dentro de uma transação InnoDB, antes de ler e validar a alteração. Isso serializa as alterações das duas grades entre conexões/processos. A revisão também é conferida: dois vendedores disputando a mesma última vaga não conseguem gravar ambos. Conflitos não são reenviados automaticamente. Falhas fazem rollback; não há retorno silencioso ao JSON se o banco falhar.

O `.env` local e o `.env.example` contêm este exemplo para substituir pelos dados do hPanel:

```dotenv
DATA_STORE=json
DATABASE_URL="mysql://u123456789_usuario:SENHA_CODIFICADA@mysql.exemplo.invalid:3306/u123456789_banco"
DATABASE_SSL=false
```

Use o usuário e o nome completo do banco, incluindo o prefixo da hospedagem. Codifique caracteres especiais do usuário/senha na URL (`@` → `%40`, `#` → `%23`, `%` → `%25`). Para conectar de fora da Hostinger, use o host indicado no **MySQL remoto** do hPanel e autorize o IP de saída do servidor que executará o Next.js. A porta usual é 3306. Instruções oficiais: [MySQL remoto na Hostinger](https://www.hostinger.com/support/1583546-how-to-set-up-remote-mysql-access-in-hostinger/). `DATABASE_SSL=true` habilita TLS com validação de certificado no driver, quando oferecido pelo servidor; não acrescente parâmetros à URL do exemplo.

O schema fica em `prisma/schema.prisma`, a configuração em `prisma.config.ts`, e o SQL inicial pronto para revisão em `prisma/migrations/20261201000000_initial/migration.sql`. A migração cria somente tabelas; a importação separada preserva os números e avisos atuais do JSON, sem voltar aos dados iniciais.

Comandos locais seguros, **sem conexão ao banco**:

```powershell
npm run prisma:validate
npm run prisma:generate
npm run db:import -- --dry-run
```

### Sequência de ativação do banco remoto

Execute esta sequência somente quando decidir ativar o banco. **Só avance para o próximo comando se o anterior terminar sem erro.** A preparação do projeto não executou a migração nem a importação na Hostinger.

1. Pare todas as instâncias do painel (`Ctrl+C` nos terminais que executam `npm run dev` ou `npm start`), para não haver novas alterações durante a transferência. No `.env`, preencha `DATABASE_URL` com os dados reais e mantenha `DATA_STORE=json` durante a migração. Libere no hPanel o IP de saída da máquina que fará a conexão ao MySQL remoto.

2. Abra o PowerShell na pasta do projeto e faça uma cópia dos dados atuais. Se alterou `SCHEDULES_FILE`, use esse caminho no comando de cópia.

   ```powershell
   cd C:\Users\Windows\Downloads\VagasWsgraup\vagas-next
   Copy-Item -LiteralPath ./data/schedules.json -Destination ("./data/schedules.antes-do-banco-{0}.json" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
   ```

3. Valide o schema, gere o cliente e confira o resumo da carga local. Estes comandos não conectam ao banco:

   ```powershell
   npm run prisma:validate
   npm run prisma:generate
   npm run db:import -- --dry-run
   ```

4. Crie as tabelas no banco remoto já existente:

   ```powershell
   npm run db:deploy
   ```

5. **Envie os dados atuais do painel local para popular o banco remoto**, incluindo as duas grades, contagens, datas e observações:

   ```powershell
   npm run db:import -- --apply
   ```

6. Somente após a mensagem de importação concluída, altere no `.env`:

   ```dotenv
   DATA_STORE=prisma
   ```

7. Compile e inicie a aplicação. A leitura e todas as novas alterações passam a usar o banco remoto:

   ```powershell
   npm run build
   npm start
   ```

   Para continuar desenvolvendo localmente, use `npm run dev` em vez dos dois comandos acima. Não execute os dois servidores na mesma porta.

`db:deploy` aplica a migração no banco já existente, sem precisar criar outro banco temporário. `db:import` valida e importa horários e observações em uma única transação; recusa a importação se qualquer tabela do painel já tiver dados, sem sobrescrevê-los. Sem `--apply`, o comando apenas confere e resume o JSON. O arquivo original é preservado. Depois de ambos concluírem, mude `DATA_STORE=prisma` e reinicie a aplicação. Banco sem importação retorna erro e não inventa uma grade nova. Após ativar, o JSON passa a ser apenas a cópia anterior: não volte a `json` para operar sem antes exportar as alterações feitas no banco.

## Verificações e produção

```powershell
npm test
npm run typecheck
npm run build
npm run test:api
npm start
```

Os testes unitários verificam permissões, ausência de dados, validação, assinatura e duração de sessão, exclusividade de Grade, fila FIFO, persistência e concorrência. O teste HTTP inicia o build de produção em uma porta temporária, usa arquivo temporário e credenciais exclusivas; verifica SSE, duas sessões disputando a última vaga, cookies de 10h/1h, login simultâneo por perfil e persistência após reiniciar. Ele não altera o quadro de trabalho.

`npm run test:db` usa os binários locais de MariaDB para criar um servidor e banco temporários, restritos a `127.0.0.1`, sem carregar `.env`. Testa o SQL inicial, importação, preservação dos campos, contagem pendente, observações longas, rollback, alterações estruturais, reconexão e dois processos disputando a última vaga, incluindo propagação da revisão pelo observador. Encerra o servidor e remove somente seu diretório temporário. Requer MariaDB instalado; `MARIADB_TEST_BIN` permite indicar a pasta dos binários (padrão Windows: `C:/Program Files/MariaDB 12.3/bin`). Não usa o serviço MariaDB existente nem a Hostinger.

Documentação das tecnologias: [Next.js Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route), [Tailwind com Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Prisma Config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), [Requisições condicionais HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests).
