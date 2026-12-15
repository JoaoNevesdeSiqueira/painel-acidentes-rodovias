# ![Acidentes nas rodovias federais](docs/img/cover.svg)

[![Testes e publicação](https://github.com/JoaoNevesdeSiqueira/painel-acidentes-rodovias/actions/workflows/ci.yml/badge.svg)](https://github.com/JoaoNevesdeSiqueira/painel-acidentes-rodovias/actions/workflows/ci.yml) · [Abrir painel](https://joaonevesdesiqueira.github.io/painel-acidentes-rodovias/) · [Explorar as consultas](notebooks/parana.ipynb)

Em quais horários a PRF registrou mais acidentes no Paraná? Em 2025, a maior concentração ocorreu **das 7h às 7h59**, com 556 registros. Às 18h foram 545. Para comparar os horários com maior número de mortes, selecione **Mortos** no painel.

O painel reúne **213.497 ocorrências** das 27 UFs entre 2023 e 2025. Selecione uma UF no mapa do Brasil ou use os filtros de ano, estado, rodovia e causa. O CSV traz os totais por município para o recorte selecionado.

## Paraná em 2025

A PRF registrou 7.630 ocorrências, 593 mortes e 8.537 feridos no estado. Os 1.893 feridos graves fazem parte do total de feridos.

| Pergunta | Resultado | Onde conferir |
| --- | --- | --- |
| Qual rodovia concentrou mais registros? | BR-277, com 2.157, seguida pela BR-376, com 1.700. | Ocorrências por rodovia |
| Qual município liderou? | Curitiba, com 702. São José dos Pinhais teve 464. | Mapa e tabela |
| Qual foi o horário de pico? | Das 7h às 7h59, com 556. | Histograma por hora |
| Qual causa apareceu mais vezes? | A PRF registrou reação tardia ou ineficiente do condutor em 1.329 ocorrências. | Ocorrências por causa |
| Qual mês teve mais registros? | Dezembro, com 690. | Evolução mensal |

[![Mapa, série mensal, horários e distribuição por rodovia e causa no Paraná em 2025](docs/img/painel.png)](https://joaonevesdesiqueira.github.io/painel-acidentes-rodovias/)

Cada linha da tabela responde a uma pergunta independente sobre o mesmo conjunto de 7.630 ocorrências. Sem dados de tráfego ou distância percorrida, os volumes não permitem comparar o risco por viagem. A causa informada segue a classificação da PRF.

## Executar

Com [uv](https://docs.astral.sh/uv/) e Python 3.13, abra o painel usando o agregado incluído no repositório.

```sh
uv sync --locked
uv run streamlit run app.py
```

Outra opção é executar `docker compose up --build` e abrir [localhost na porta 8501](http://localhost:8501). Encerre com `docker compose down`.

Para reconstruir os dados a partir dos arquivos da PRF, rode **`uv run python -m src.pipeline`** na raiz. A primeira execução requer internet. Os ZIPs ficam em `data/raw`. Se um arquivo mudar, confira a revisão na fonte antes de atualizar o SHA-256 do [manifesto](data/sources.json). Reinicie o Streamlit após trocar a base.

```mermaid
flowchart LR
    A[PRF por ocorrência] --> B[ZIP verificado]
    B --> C[Pandas e Pandera]
    C --> D[Parquet anual]
    D --> E[DuckDB e SQL]
    E --> F[Parquet agregado]
    F --> G[HTML com dados compactados]
    H[IBGE] --> G
    G --> I[Streamlit]
    G --> J[GitHub Pages]
```

- [Pipeline](src/pipeline.py) padroniza datas, textos e tipos. Elimina linhas idênticas, rejeita IDs conflitantes e confere a presença de todos os dias do ano e das 27 UFs.
- [SQL](sql/aggregate.sql) agrupa por ano, mês, hora, UF, município, rodovia e causa. Para recuperar o volume, use `sum(crashes)`. Contar as linhas do agregado subestima o total.
- [Aplicação](src/site.py) empacota os dados no HTML. Os filtros funcionam localmente em navegadores recentes com suporte a DecompressionStream. Isso evita manter um servidor na demonstração pública. O custo é baixar o conjunto agregado ao abrir o painel e gerar outra versão quando a base muda.
- O ponto de cada município usa as medianas das coordenadas válidas dos três anos. Serve como referência visual aproximada. Registros sem coordenadas continuam nos totais. A categoria “Sem número” reúne as rodovias codificadas como zero.

## Verificação e publicação

```sh
uv run ruff check .
uv run ruff format --check .
uv run pytest -q --cov=src --cov-fail-under=70
uv run python -m src.site
```

Os testes usam arquivos locais, exercitam um ano bissexto, executam o notebook e conferem os totais e cinco destaques no HTML. Abra `dist/index.html` para conferir a versão portátil. O [fluxo do GitHub Actions](.github/workflows/ci.yml) testa o contêiner e publica o HTML no GitHub Pages após aprovação das verificações na main.

## Fontes e licença

- [PRF, dados abertos por ocorrência](https://www.gov.br/prf/pt-br/acesso-a-informacao/dados-abertos/dados-abertos-da-prf) de 2023 a 2025, consultados em 14/12/2026. Os arquivos originais podem receber revisões posteriores.
- IBGE, [malhas estaduais](https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=UF) e [nomes de municípios](https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado). A grafia é ajustada apenas quando UF e nome coincidem após remover acentos e uniformizar maiúsculas. Os arquivos de referência estão em [data/report](data/report).
- [Licença MIT](LICENSE) para o código. Os dados mantêm as condições de uso das respectivas fontes.

## Próximas melhorias

1. Comparar o mesmo mês em anos diferentes e exibir as variações absoluta e percentual.
2. Incluir volumes de tráfego por segmento, com indicação explícita dos trechos sem cobertura.

## English

[Explore the dashboard](https://joaonevesdesiqueira.github.io/painel-acidentes-rodovias/) for 213,497 crashes recorded by Brazil’s Federal Highway Police in 2023–2025. Filter by state, year, road and reported cause, then export municipal totals. Counts describe reported events. Estimating risk per trip would require traffic exposure data.

[João Pedro Neves de Siqueira](https://github.com/JoaoNevesdeSiqueira)
