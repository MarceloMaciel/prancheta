# design

Artefatos de design da Prancheta exportados do Penpot (ver `docs/arquitetura.md` §12).

- `tokens/`: design tokens em JSON no formato de design tokens: `base` (comum) e um conjunto por tema e modo (hoje só o Elétrico, claro e escuro; ver `docs/arquitetura.md` §12.1). É a fonte única: o frontend consome esses arquivos como variáveis CSS. Não edite à mão; mude no Penpot e exporte de novo.

## Criar ou mudar um tema por código

Hoje um tema por código muda só cores. Temas que mudam a aparência inteira (relevo, textura, fonte, efeitos) são pós-MVP: ver `docs/arquitetura.md` §12.1.

1. Crie `tokens/tema/<nome>/claro.json` e `escuro.json` com **os mesmos nomes de token** do Elétrico.
2. Em `tokens/tokens.css`, acrescente um bloco `[data-tema="<nome>"][data-modo="claro"]` e outro `"escuro"`, com todas as variáveis `--cor-*` e o `color-scheme`.
3. Troque o `data-tema` em `apps/app/index.html`.

Regras: contraste AA nos dois modos, atraso nunca vermelho, foco visível. A conferência ainda é manual.

---

O arquivo de origem fica no Penpot. As telas não são versionadas aqui.
