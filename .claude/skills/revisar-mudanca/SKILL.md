---
name: revisar-mudanca
description: Revisar uma mudança da Prancheta (diff local, branch ou PR) contra as invariantes do projeto (sync, segurança, privacidade, lembretes, anti-culpa) e corrigir o que for encontrado. Use antes de commitar ou abrir PR, ou quando o usuário pedir revisão, análise ou correção de um PR.
---

# Revisar mudança — Prancheta

Esta skill **complementa** as revisões nativas do Claude Code, sem substituí-las:
- `/code-review` encontra bugs de correção em geral (`/code-review --fix` aplica as correções).
- `/simplify` cuida de qualidade e simplificação.

Aqui o foco é **o que só quem conhece a Prancheta pegaria**.

## 1. Escopo

Determine o que revisar: o argumento (PR, branch ou caminho) ou, por padrão, o diff local (`git diff` + arquivos novos). Leia `docs/arquitetura.md` e o item do backlog relacionado.

## 2. Checklist da Prancheta

Para cada item, procure evidência concreta no diff:

**Sync e dados**
- [ ] Toda escrita de dados passa pela camada de operações com HLC (nenhum SQL de escrita fora dela)
- [ ] Apagamento lógico; nenhum `DELETE` de entidade
- [ ] IDs UUIDv7; nenhum ID sequencial ou gerado fora do aparelho
- [ ] Nenhuma escrita ou remoção em arquivos de outro aparelho no destino de sync
- [ ] Merge determinístico (mesma entrada, mesmo resultado, em qualquer ordem de aplicação), com teste cobrindo
- [ ] Migração SQLite nova é versionada e não destrói dados existentes

**Segurança e privacidade**
- [ ] Nenhum segredo em código, SQLite, arquivo, log ou mensagem de erro
- [ ] Conteúdo do usuário não aparece em logs
- [ ] Nenhuma chamada de rede nova fora dos destinos permitidos; nenhuma telemetria ou dependência que "ligue para casa"
- [ ] Dados que saem do aparelho (nuvem ou LAN) estão criptografados
- [ ] Dependência nova: necessária? mantida? licença compatível? Questione cada uma (projeto de uma pessoa só)

**Lembretes e Android**
- [ ] Alteração que afeta horários reagenda os alarmes de forma idempotente
- [ ] Permissões novas são explicadas ao usuário e aparecem no Diagnóstico de lembretes
- [ ] Nada que só funcione com o app em primeiro plano quando o critério exige o contrário

**Produto**
- [ ] Recorrências perdidas não acumulam
- [ ] Nenhum vermelho ou mensagem culpabilizante para atraso
- [ ] A captura nunca perde texto (falha do parser cai na Caixa de entrada)
- [ ] Textos da interface em pt-BR, acolhedores e curtos

**Escopo**
- [ ] A mudança cumpre os critérios de aceite da história, e nada além disso sem justificativa

## 3. Relatar

Liste os achados do mais grave ao menos grave, cada um com `arquivo:linha`, o problema e um cenário concreto de falha. Separe:
- **Bloqueante:** viola uma invariante ou um critério de aceite
- **Importante:** bug provável ou risco real
- **Detalhe:** melhoria opcional

Se não houver achados, diga isso claramente. Não invente problemas.

## 4. Corrigir (se o usuário pedir, ou se o argumento incluir `--corrigir`)

- Corrija os bloqueantes e importantes, rode os testes e mostre o resultado.
- Não corrija os detalhes sem perguntar.
- Para PRs no GitHub, responda aos comentários de revisão somente se o usuário pedir.

Ao final, sugira `/code-review` se a mudança for grande ou mexer em sync ou criptografia.
