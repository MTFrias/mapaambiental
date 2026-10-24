# Verificação de Penedo e Boavista — 25/10/2026

Base: MTFrias/mapaambiental, commit aa25722. Alterações preparadas na branch `fix/penedo-boavista-fontes`. Publicação autorizada pelo utilizador em 25/10/2026.

## Penedo

- [Consulta oficial](https://participa.pt/pt/consulta/central-solar-fotovoltaica-de-penedo-hibridizacao-da-central-hidroeletrica-de-foz-tua): PDA, consulta de 24/07/2026 a 13/08/2026; estado observado «Em análise». A aprovação da PDA não aprova o projeto.
- [Relatório PDA, julho de 2026, T08825_01_v3](https://siaia.apambiente.pt/AIADOC/DA277/t08825_01_v3-low2026720111834.pdf): secções 1.1–1.4, 2.2, 3.1 e Quadro 2.1. Conferidos 142 MWp, 279 GWh/ano, 234 711 módulos, 429 inversores, 24 postos de transformação e ligação nova de 400 kV a Armamar, partilhando o ponto de injeção da central hídrica. Acrescentado Tabuaço aos municípios da ligação.
- Discrepância preservada: relatório refere aproximadamente 723 ha; polígono SIG mede 632,205921756 ha em EPSG:3763. O atributo antigo `Ha` do shapefile indica 632,144 ha, também ligeiramente diferente da área calculada. Não foi assumida uma explicação ou corrigido artificialmente o contorno. Os 64 ha são previsão de painéis/inversores, não área total da central nem layout disponível.
- [ZIP oficial](https://participa.pt/contents/consultationdocument/csf_penedo_informacao_sig2026720125241.zip): conversão EPSG:3763 → EPSG:4326, eixos longitude/latitude, sem simplificação. Ficheiro de proveniência inclui URL e SHA-256. Todos os 1 889 vértices preservados: área 756; corredor A 448; B 506; área alargada EGCA 179. A e B são alternativas; EGCA é enquadramento preliminar, não terceira alternativa.
- Nomenclatura do promotor: o relatório usa «Solar de Antas»; Participa usa «Solar das Antas». A página documenta a diferença.

## Boavista

- [Memória municipal e anexos PNRegadios](https://www.cm-moimenta.pt/cmmoimentadabeira/uploads/document/file/5168/pnregadios___aproveitamento_hidroagricola_da_boavista.pdf), memória pp. 1–4, dados técnicos pp. 1–2: Corgo de S. Paio, Caria; 182 ha efetivamente regados, 191 ha equipados, 211 ha dominados; albufeira de 9,43 ha ao NPA, 635 028 m³, NPA 725,50 m; barragem com 23 m de altura desde a fundação. Quatro blocos: Prados 30 ha, Rua 52 ha, Arcozelo 31 ha, Granja dos Oleiros 69 ha. São previsões do estudo prévio.
- [Anúncio 515/2026, 12/01/2026](https://files.diariodarepublica.pt/cp_hora/2026/01/007/419947546.pdf): alteração do concurso para projeto de execução e EIA; preço base dos serviços 650 000 €, distinto do custo de construção.
- Pesquisas por designação exata, Boavista/Moimenta/Caria, em Participa, APA e município não localizaram consulta específica nem geometria verificável. Não se conclui que nenhum procedimento posterior exista. A ficha não afirma aprovação ambiental ou construção.
- Página documental integrada no catálogo e sitemap. Sem coordenadas, marcador, polígono, círculo aproximado ou rede inventada.

## Validação

- Três testes automatizados aprovados: validade e projeção inversa da geometria, número de vértices e equivalência dos dados JS/GeoJSON; ligações locais, IDs únicos, contagem de 13 projetos/2 hídricos e sitemap; ausência de geometria inventada em Boavista.
- `node --check` aprovado nos dois ficheiros JavaScript de Penedo; `git diff --check` sem erros.
- Navegador local: quatro camadas carregadas; desativar três deixou uma geometria, reativar repôs quatro. Sem erros JavaScript observados. Filtro de recursos hídricos mostra Boavista e Foupana; ligação abre a ficha correta. Inspeção visual numa janela estreita, incluindo mapa e nova página. Não foi feita uma matriz completa de dispositivos/navegadores.
- Reprodução: instalar `scripts/requirements-geo.txt`; executar `python scripts/convert-penedo.py caminho/penedo.zip` e `python -m unittest discover -s tests -v`.

## Publicação

Confirmado pela API do GitHub Pages em 25/10/2026: publicação da branch `main`, diretório `/`, build legacy, domínio mapaambiental.com. Site estático sem build aplicacional. Publicação autorizada pelo utilizador após revisão visual. Verificação pública a efetuar após o build do Pages; esta nota não constitui confirmação de deploy concluído. Para reverter, aplicar um commit que reverta estas alterações e aguardar nova publicação do Pages.

## Verificação adicional dos painéis de Penedo

Consultados os quatro desenhos disponibilizados na consulta: enquadramento administrativo (Desenho 1, 3 folhas), áreas sensíveis (Desenho 2, 1 folha), condicionamentos da central (Desenho 3, 2 folhas) e condicionamentos da ligação elétrica (Desenho 4, 6 folhas disponibilizadas). Não foi localizada uma camada de implantação dos módulos. O mapa abre centrado na geometria oficial da área de estudo e oferece enquadramento da central ou de todo o conjunto. O aviso distingue os 64 ha previstos de painéis/inversores do polígono de estudo, e os corredores em Moimenta da Beira da central solar. Não foram desenhados painéis fictícios.

## Exemplo visual solicitado pelo utilizador

Camada opcional, desligada inicialmente, com 12 símbolos SVG de conjuntos solares. Posições arbitrárias geradas no interior do polígono de estudo, com espaçamento ilustrativo de 65 m; não representam projeto, escala, número de módulos ou aptidão territorial. Dados separados em penedo-example.js, nunca incorporados no GeoJSON oficial. Aviso permanente enquanto a camada está ativa, identificação em cada símbolo/popup e controlo para ativar, ampliar e ocultar. Testado no navegador: 12 símbolos ativos, zero após ocultar, seleção abre explicação; sem erros JavaScript observados.
