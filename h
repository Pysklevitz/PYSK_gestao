[33mcommit aa6f6606e3188b5bdd4a6dff6d2208a7cdbc19e3[m[33m ([m[1;36mHEAD[m[33m -> [m[1;32mmain[m[33m)[m
Author: Guilherme Pysklevitz Silva <gpsilva@ducoco.com.br>
Date:   Sat Dec 26 15:46:47 2026 -0300

    P1: confirmações no app e transições

 .gitignore                     | 13 [32m++++++++[m
 docs/dicionario_dados.md       | 25 [32m+++++++++++++++[m
 docs/manual_aplicativo.md      | 18 [32m+++++++++++[m
 docs/manual_excel.md           | 51 [32m+++++++++++++++++++++++++++++++[m
 docs/memoria_calculo.md        | 46 [32m++++++++++++++++++++++++++++[m
 docs/pendencias.md             | 26 [32m++++++++++++++++[m
 docs/regras_negocio.md         | 17 [32m+++++++++++[m
 src/components/ui.jsx          | 69 [32m+++++++++++++++++++++++++++++++++++++++++[m[31m-[m
 src/main.jsx                   |  8 [32m++++[m[31m-[m
 src/pages/Caixa.jsx            |  4 [32m+[m[31m--[m
 src/pages/Clientes.jsx         |  4 [32m+[m[31m--[m
 src/pages/Producao.jsx         |  6 [32m++[m[31m--[m
 src/pages/Relatorios.jsx       |  4 [32m+[m[31m--[m
 src/pages/Usuarios.jsx         |  4 [32m+[m[31m--[m
 src/pages/fin/Cartoes.jsx      |  4 [32m+[m[31m--[m
 src/pages/fin/Lancamentos.jsx  | 10 [32m+++[m[31m---[m
 src/pages/fin/Planejamento.jsx |  6 [32m++[m[31m--[m
 src/pages/fin/Terceiros.jsx    |  6 [32m++[m[31m--[m
 src/styles.css                 | 49 [32m++++++++++++++++++++++++++++[m[31m--[m
 19 files changed, 342 insertions(+), 28 deletions(-)
