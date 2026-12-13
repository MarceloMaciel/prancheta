# design

Artefatos de design da Prancheta exportados do Penpot (ver `docs/arquitetura.md` §12).

- `tokens/`: design tokens em JSON no formato de design tokens: `base` (comum) e um conjunto por tema e modo (Papel e caneta, Maré, Elétrico × claro, escuro; ver `docs/arquitetura.md` §12.1). É a fonte única: o frontend consome esses arquivos como variáveis CSS. Não edite à mão; mude no Penpot e exporte de novo.

O arquivo de origem fica no Penpot. As telas não são versionadas aqui.
