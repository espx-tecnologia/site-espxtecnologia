# Aventurma v3: como ligar a governança das perguntas

Este guia leva o Aventurma da versão com perguntas fixas no app para o produto governado:
banco de perguntas com curadoria, console do administrador, IA só no console e área completa para os pais.

Tempo estimado: 30 a 40 minutos. Faça na ordem.

## O que muda para quem usa

- **Crianças:** só recebem perguntas aprovadas. O que acertaram de primeira não volta; o que erraram ou demoraram volta para revisão (caixas de repetição).
- **Pais:** em "Limites e progresso" de cada filho aparecem o **Relatório completo** (cada Temporada, rodada, pergunta, resposta, acerto ou erro, com opção de baixar em PDF) e as **Perguntas da Temporada**, com botão para pedir revisão ou cancelamento. As duas telas pedem o PIN do responsável.
- **Você (administrador):** o console fica em `https://espxtecnologia.com.br/aventurma/console/`.

> **Importante:** as 342 perguntas que existiam no app entram como "Em revisão". Depois do passo 6, as crianças só jogam o que você aprovar. Até lá, o app mostra "A Ventura está preparando novas missões". Os modelos de Matemática também precisam ser aprovados (são 25, um clique cada).

---

## 1. Banco de dados (SQL Editor do Supabase)

1. No Supabase, abra **SQL Editor → New query**.
2. Cole o conteúdo inteiro de `aventurma/supabase/schema.sql` e clique em **Run**. Pode colar de novo no futuro: ele não apaga nada.
3. Abra outra query, cole `aventurma/supabase/seed-conteudo.sql` e clique em **Run**. Ele carrega a BNCC, as competências gerais, os temas transversais, as perguntas (em revisão), os modelos de Matemática e a base de governança. Também pode ser colado de novo sem estragar o que você mudou no console.

O app que está no ar continua funcionando depois deste passo. A troca acontece só quando a pull request é mesclada (passo 5).

## 2. Segundo fator (2FA)

No Supabase, abra **Authentication → Sign In / Providers → Multi-Factor Authentication** e confira se **TOTP (App Authenticator)** está habilitado. O console exige o segundo fator; sem ele, nenhuma função de administrador responde.

## 3. Definir o administrador

O administrador é um só, definido aqui e em nenhum outro lugar.

1. Entre uma vez no app do Aventurma com o e-mail que será o administrador (se já tem conta, pule).
2. No SQL Editor, rode (troque o e-mail):

```sql
select public._definir_admin('seu-email@exemplo.com');
```

Para trocar de administrador no futuro, rode de novo com o outro e-mail.

## 4. Função do servidor da IA (`aventurma-ia`)

É o único lugar que fala com Anthropic e OpenAI. As chaves ficam no cofre do Supabase e nunca vão para o navegador.

1. No Supabase, abra **Edge Functions → Deploy a new function → Via Editor**.
2. Nome: `aventurma-ia`.
3. Cole o conteúdo de `aventurma/supabase/functions/aventurma-ia/index.ts` e clique em **Deploy**.
4. Nos detalhes da função, desligue **Enforce JWT verification** (Verify JWT). A própria função confere se quem chama é o administrador com segundo fator, ou a rotina agendada com o segredo.
5. Em **Edge Functions → Secrets**, crie o segredo `ROTINA_SEGREDO` com um texto longo e aleatório (por exemplo, gere 40 caracteres num gerenciador de senhas). Guarde esse texto para o passo 7.

## 5. Publicar o app

Mescle a pull request. Em alguns minutos o GitHub Pages publica o app novo e o console.

## 6. Primeiro acesso ao console

1. Abra `https://espxtecnologia.com.br/aventurma/console/` e entre com o e-mail do administrador.
2. Cadastre o autenticador lendo o QR code (Google Authenticator, Microsoft Authenticator, 1Password ou similar).
3. Em **IA e consumo**: cole a chave de API da Anthropic (e, se quiser, a da OpenAI), confira os modelos e preços e o teto mensal (começa em US$ 50). Clique em **Testar geração**.
4. Em **Modelos de Matemática**: veja os exemplos e aprove os modelos.
5. Em **Painel → Revisar as das Temporadas abertas**: peça o parecer da IA e aprove ou rejeite. Comece pelos assuntos que as crianças estão usando agora.

## 7. Rotinas agendadas (geração contínua e limpeza de dados)

No Supabase, abra **Database → Extensions** e habilite `pg_cron` e `pg_net`. Depois, no SQL Editor, rode (troque `COLE-O-SEGREDO` pelo texto do passo 4.5):

```sql
-- segredo da rotina guardado no cofre
select vault.create_secret('COLE-O-SEGREDO', 'aventurma_rotina', 'Segredo da rotina da IA do Aventurma');

-- de hora em hora: completa o estoque dos assuntos de Temporadas abertas e pede parecer do que está na fila.
-- Só faz algo se "Geração contínua" estiver ligada no console, e nunca passa do teto mensal.
select cron.schedule('aventurma-ia-rotina', '0 * * * *', $$
  select net.http_post(
    url := 'https://jtsaeullxuertlcsectb.supabase.co/functions/v1/aventurma-ia',
    headers := jsonb_build_object('content-type', 'application/json',
                                  'x-rotina', (select decrypted_secret from vault.decrypted_secrets where name = 'aventurma_rotina')),
    body := '{"acao": "rotina"}'::jsonb,
    timeout_milliseconds := 150000)
$$);

-- todo dia às 3h30: apaga o histórico detalhado de crianças sem uso há 12 meses (LGPD)
select cron.schedule('aventurma-retencao', '30 6 * * *', $$ select public._limpeza_retencao() $$);
```

(O horário do cron é UTC: `30 6` é 3h30 em Brasília.)

---

## Regras fixas (não aparecem como opção no console)

- Nenhuma pergunta chega à criança sem aprovação registrada; o servidor só entrega perguntas aprovadas, de assuntos e matérias ligados.
- Nenhum dado de criança vai para a IA. A IA nunca fala com a criança.
- Checagens fixas antes de qualquer IA: código oficial válido e ligado, tamanhos, 3 a 5 alternativas sem repetição, palavras proibidas, pergunta parecida demais com outra.
- Quem gera não aprova: geração e revisão são chamadas separadas.
- Aprovação automática só depois da calibragem (200 decisões suas, 95% de concordância, nenhuma discordância de segurança), com os cinco perfis aprovando, nunca em assunto ou tema sensível, com 10% de amostra para você conferir. Uma discordância sua por segurança pausa tudo. Trocar o modelo do revisor ou mudar um documento da base de governança recomeça a calibragem.
- Para as famílias, a aprovação automática aparece como "revisão automática supervisionada", nunca como revisão por um profissional (CDC, art. 37).
- A auditoria não aceita alteração nem exclusão.

## Se algo der errado

- **"exige_2fa" no console:** saia e entre de novo; o código do autenticador precisa ser confirmado a cada sessão.
- **"Cole a chave de API…":** a chave não foi guardada; cole de novo em IA e consumo.
- **"teto_atingido":** o gasto do mês chegou ao teto; aumente o teto em IA e consumo.
- **O app mostra "preparando novas missões":** os assuntos da Temporada ainda não têm perguntas aprovadas. Aprove no console.
- **Parar tudo:** botão **Parar a IA agora** no menu do console. Desliga a aprovação automática e a geração contínua; nada aprovado é apagado.
