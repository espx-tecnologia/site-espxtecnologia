// Questões próprias do Turma · Língua Portuguesa e Geometria do 4º ano.
// Formato: [enunciado, [CERTA, errada, errada, errada], explicação]. A ordem das alternativas é embaralhada na tela.
window.QUESTOES = window.QUESTOES || {};
Object.assign(window.QUESTOES, {
  'mat-4-geometria': [
    ['🎲 Enigma do dado: sou um cubo e cada lado meu mostra um número. Quantas faces eu tenho?', ['6', '4', '8', '12'], 'O cubo tem 6 faces quadradas, como um dado.'],
    ['🏜️ Você achou uma pirâmide de base quadrada no deserto. Quantas paredes em forma de triângulo ela tem?', ['4', '3', '5', '6'], 'Uma face triangular para cada lado do quadrado da base: 4.'],
    ['🕵️ Ache o prisma escondido! Qual destes objetos tem faces planas e duas bases iguais?', ['Uma caixa de sapato', 'Uma bola de futebol', 'Um chapéu de festa', 'Uma laranja'], 'A caixa tem faces planas e duas bases iguais: é um prisma.'],
    ['📒 Pegue seu caderno e olhe o canto da folha. Que ângulo ele forma?', ['Ângulo reto', 'Ângulo agudo', 'Ângulo obtuso', 'Não forma ângulo'], 'O canto da folha é um ângulo reto, como o canto de um quadrado.'],
    ['🖼️ Um quadro retangular tem quantos cantos com ângulo reto?', ['4', '2', '1', 'Nenhum'], 'Os 4 cantos do retângulo são ângulos retos.'],
    ['💌 Você desenhou um coração, dobrou ao meio e as duas metades se encaixaram certinho. Isso é:', ['Simetria', 'Perímetro', 'Volume', 'Área maior'], 'Quando as duas metades se encaixam na dobra, a figura tem eixo de simetria.'],
    ['🚂 Os trilhos do trem correm lado a lado e nunca se encontram. Eles são retas:', ['Paralelas', 'Perpendiculares', 'Que se cruzam', 'Curvas'], 'Retas paralelas seguem lado a lado sem nunca se cruzar.'],
    ['🚦 Duas ruas se cruzam formando 4 cantos retinhos, como um +. Elas são:', ['Perpendiculares', 'Paralelas', 'Curvas', 'Iguais'], 'Retas perpendiculares se cruzam formando ângulos retos.'],
    ['🪞 Letra no espelho! Qual letra fica igual dos dois lados se você dobrar ao meio de cima para baixo?', ['A', 'F', 'J', 'R'], 'Dobrando o A ao meio, as duas metades ficam iguais.'],
    ['🤖 O robô vira à direita 4 vezes seguidas, sem andar. Para onde ele fica virado?', ['A mesma direção do começo', 'O lado contrário', 'A esquerda', 'Para baixo'], 'Quatro quartos de volta formam uma volta inteira.']
  ],
  'por-4-ortografia': [
    ['🐶 O papagaio escreveu o nome do bicho de 4 jeitos. Só um está certo. Qual?', ['cachorro', 'caxorro', 'cachoro', 'caxoro'], 'Entre vogais, o som forte do R se escreve com RR: cachorro.'],
    ['🌊 Complete o cartão-postal: "Fui à praia e vi uma linda ___."', ['onda', 'honda', 'omda', 'hounda'], 'Antes de D se usa N: onda. E não tem H.'],
    ['📅 Detetive das letras: qual destas palavras está escrita do jeito certo?', ['hoje', 'oje', 'hoge', 'oge'], 'Hoje começa com H, que não tem som, e é escrita com J.'],
    ['🕵️ Pegadinha! Três palavras foram escritas com Ç de um jeito impossível. Qual é a única certa?', ['caçula', 'çapato', 'çinema', 'çebola'], 'O Ç nunca começa palavra e não vem antes de E ou I.'],
    ['🍦 Placa da sorveteria: "O ___ estava gelado." Qual palavra a placa deve ter?', ['sorvete', 'sorvette', 'çorvete', 'sorveti'], 'Sorvete: com S no começo e E no final.'],
    ['🐦 O passarinho deixou 4 bilhetes com o próprio nome. Qual foi escrito certo?', ['passarinho', 'pasarinho', 'paçarinho', 'passarinio'], 'Entre vogais, o som de S se escreve com SS: passarinho.'],
    ['🎋 Segredo das letras: antes de P e B, qual letra aparece?', ['M, como em campo e bambu', 'N, como em canpo e banbu', 'Tanto faz', 'Nenhuma das duas'], 'Antes de P e B, sempre M: campo, bambu, tempo.'],
    ['👥 Qual destas palavras está escrita certinho?', ['gente', 'jente', 'guente', 'gemte'], 'Gente é com G.'],
    ['🤫 A letra muda! Qual palavra começa com um H que não faz som nenhum?', ['homem', 'ovo', 'ontem', 'amigo'], 'Homem começa com H, que não tem som.']
  ],
  'por-4-acentuacao': [
    ['✏️ O estojo tem 4 etiquetas. Qual está com o acento no lugar certo?', ['lápis', 'lapís', 'lápís', 'lapis'], 'Paroxítona terminada em -is leva acento: lápis.'],
    ['🧩 Esse quebra-cabeça é ___! Qual palavra está escrita certo?', ['fácil', 'facil', 'facíl', 'fácíl'], 'Paroxítona terminada em -l leva acento: fácil.'],
    ['🍬 A receita de brigadeiro pede uma colher de... Qual está escrita certo?', ['açúcar', 'açucar', 'açucár', 'acúcar'], 'Paroxítona terminada em -r leva acento: açúcar.'],
    ['📚 No livro de histórias, qual palavra foi escrita do jeito certo?', ['órfão', 'orfão', 'orfãó', 'órfao'], 'Paroxítona terminada em -ão leva acento: órfão.'],
    ['🚕 Chame o carro amarelo! Qual palavra está escrita certo?', ['táxi', 'taxi', 'taxí', 'táxí'], 'Paroxítona terminada em -i leva acento: táxi.'],
    ['🔍 Detetive do acento: por que "útil" tem acento?', ['É paroxítona terminada em L', 'Toda palavra com U tem acento', 'É oxítona terminada em L', 'Porque é uma palavra curta'], 'Útil é paroxítona (Ú-til) e termina em L.'],
    ['😊 Bilhete para a vovó: "Você é muito ___!" Qual palavra está certa?', ['amável', 'amavel', 'amavél', 'ámavel'], 'Paroxítona terminada em -l leva acento: amável.'],
    ['🎹 Na igreja tem um instrumento enorme de tubos. Qual palavra está escrita certo?', ['órgão', 'orgão', 'orgao', 'órgao'], 'Paroxítona terminada em -ão leva acento: órgão.']
  ],
  'por-4-pontuacao': [
    ['❓ O robô só entende perguntas se elas terminam com o sinal certo. Qual é?', ['Ponto de interrogação (?)', 'Ponto final (.)', 'Vírgula (,)', 'Dois-pontos (:)'], 'Perguntas terminam com ponto de interrogação.'],
    ['🌈 "Que dia lindo!" O ponto de exclamação está mostrando:', ['Emoção, admiração', 'Uma pergunta', 'Uma lista', 'Que a frase continua'], 'A exclamação mostra emoção: alegria, susto, admiração.'],
    ['🛒 Lista do mercado: "Comprei pão, leite, ovos e frutas." As vírgulas estão aí para:', ['Separar itens de uma lista', 'Fazer uma pergunta', 'Mostrar a fala de alguém', 'Terminar a frase'], 'Vírgula separa os itens de uma enumeração.'],
    ['🎭 No gibi, que sinal avisa que um personagem vai falar?', ['Travessão (—)', 'Vírgula (,)', 'Ponto final (.)', 'Parênteses ( )'], 'O travessão marca a fala do personagem no discurso direto.'],
    ['🍝 A mãe grita da cozinha: "Lucas, venha almoçar!" A vírgula está separando:', ['O nome de quem é chamado (vocativo)', 'Uma lista de comidas', 'Uma pergunta', 'Duas frases iguais'], 'A vírgula separa o vocativo, o nome de quem é chamado.'],
    ['📣 "A mãe disse:" O que os dois-pontos estão anunciando?', ['A fala que vem a seguir', 'O fim da história', 'Uma pergunta', 'Um erro'], 'Os dois-pontos anunciam a fala ou uma explicação.'],
    ['📱 Você vai mandar uma mensagem perguntando se o amigo vem. Qual está pontuada certo?', ['Você vem amanhã?', 'Você vem amanhã.', 'Você, vem amanhã', 'Você vem, amanhã!'], 'É uma pergunta: termina com ponto de interrogação.'],
    ['👭 "Lia, a irmã de Bia, chegou cedo." O pedaço entre vírgulas explica quem é Lia. Ele se chama:', ['Aposto', 'Vocativo', 'Pergunta', 'Enumeração'], 'O aposto explica ou identifica um termo e fica entre vírgulas.']
  ],
  'por-4-concordancia': [
    ['🛝 Complete a frase do parquinho: "As meninas ___ no parque."', ['brincam', 'brinca', 'brincou', 'brinco'], 'Sujeito no plural (as meninas) pede verbo no plural.'],
    ['🐕 Que barulho! "O cachorro ___ muito alto."', ['latiu', 'latiram', 'latimos', 'latiste'], 'Sujeito no singular, verbo no singular.'],
    ['🍿 Detetive do erro: só uma frase sobre o cinema está certa. Qual?', ['Nós fomos ao cinema.', 'Nós foi ao cinema.', 'Nós fui ao cinema.', 'Nós foram ao cinema.'], 'Com "nós", o verbo fica "fomos".'],
    ['🏠 Qual plaquinha da rua das casas coloridas está certinha?', ['as casas amarelas', 'as casa amarelas', 'a casas amarela', 'as casas amarela'], 'Artigo, substantivo e adjetivo concordam: todos no plural.'],
    ['📚 Complete: "Os livros ___ ficaram na mesa."', ['novos', 'novo', 'nova', 'novas'], 'Livros é masculino plural: novos.'],
    ['📖 Só uma destas frases não tem erro. Ache!', ['Eu e minha irmã gostamos de ler.', 'Eu e minha irmã gosta de ler.', 'Eu e minha irmã gosto de ler.', 'Eu e minha irmã gostam de ler.'], '"Eu e minha irmã" = nós: gostamos.'],
    ['🚲 Complete: "A ___ bicicleta é azul."', ['minha', 'meu', 'meus', 'minhas'], 'Bicicleta é feminino singular: minha.'],
    ['⏰ Os amigos chegaram antes da festa. Qual frase está certa?', ['Eles chegaram cedo.', 'Eles chegou cedo.', 'Eles chegamos cedo.', 'Eles cheguei cedo.'], 'Eles pede verbo no plural: chegaram.']
  ],
  'por-4-sufixos': [
    ['🦁 O leão enfrenta qualquer desafio. Ele é:', ['corajoso', 'coragioso', 'coragemoso', 'corajozo'], 'Coragem + -oso = corajoso, com J e com S.'],
    ['🌸 Uma flor bela tem muita...', ['beleza', 'belesa', 'belezza', 'belessa'], 'Adjetivo + -eza vira substantivo: belo → beleza, com Z.'],
    ['🚗 Dar banho no carro é fazer uma:', ['lavagem', 'lavajem', 'lavação', 'lavagen'], 'O sufixo -agem se escreve com G: lavagem.'],
    ['🥚 Quem carrega os ovos sem quebrar nenhum é:', ['cuidadoso', 'cuidadozo', 'cuidadosso', 'cuidadoço'], 'O sufixo -oso se escreve com S: cuidadoso.'],
    ['✨ Tirar um sonho do papel e torná-lo real é:', ['realizar', 'realisar', 'realissar', 'realiçar'], 'Real + -izar = realizar, com Z.'],
    ['🔎 Quem faz uma pesquisa vai...', ['pesquisar', 'pesquizar', 'pesquissar', 'pesquiçar'], 'Pesquisa já tem S, então fica pesquisar (com S).'],
    ['😢 Quando a pessoa está triste, ela sente:', ['tristeza', 'tristesa', 'tristessa', 'tristeça'], 'Triste + -eza = tristeza, com Z.'],
    ['🧳 Pegadinha das malas! "Fizemos uma ___ para a praia."', ['viagem', 'viajem', 'viagen', 'viajen'], 'O substantivo é viagem, com G. "Viajem" com J é verbo: "que eles viajem".']
  ],
  'por-4-noticia': [
    ['📰 Repórter mirim! "A escola Primavera inaugurou uma horta na sexta-feira." ONDE foi?', ['Na escola Primavera', 'Na sexta-feira', 'Na horta da cidade', 'Não diz'], 'O lugar do fato é a escola Primavera.'],
    ['📰 Mesma notícia: "A escola Primavera inaugurou uma horta na sexta-feira." QUANDO foi?', ['Na sexta-feira', 'Na escola', 'Amanhã', 'Não diz'], 'O tempo do fato é a sexta-feira.'],
    ['🗣️ Caça à opinião! Qual frase é o que alguém ACHA, e não dá para conferir?', ['O passeio foi o mais legal do ano.', 'O passeio saiu às 8 horas.', 'Foram 30 alunos ao passeio.', 'O ônibus era amarelo.'], '"Mais legal" é a opinião de alguém; os outros dá para conferir.'],
    ['📏 Caça ao fato! Qual frase dá para conferir com medição ou prova?', ['Choveu 20 milímetros ontem.', 'A chuva de ontem foi chata.', 'Chuva é o melhor clima.', 'Ninguém gosta de chuva.'], 'A medida da chuva pode ser conferida: é fato.'],
    ['🗞️ O título bem grandão no alto da notícia se chama:', ['Manchete', 'Legenda', 'Rodapé', 'Assinatura'], 'A manchete é o título da notícia.'],
    ['🎙️ Você virou repórter do jornal da escola. Para que serve uma notícia?', ['Informar sobre um fato que aconteceu', 'Ensinar uma receita', 'Contar uma história inventada', 'Vender um produto'], 'A notícia informa um fato real.'],
    ['👟 "Compre já o tênis mais incrível do mundo!" Que texto é esse?', ['Um anúncio publicitário, com opinião', 'Uma notícia com fatos', 'Um poema', 'Uma receita'], 'Anúncio quer convencer e usa opiniões como "mais incrível".'],
    ['🎤 O repórter quer saber quem participou do fato. Que pergunta ele faz?', ['Quem?', 'Onde?', 'Quando?', 'Por quê?'], 'Os participantes respondem "quem".']
  ],
  'por-5-ortografia': [
    ['🕵️ O vilão escreveu 4 bilhetes. Só um tem a palavra certa. Qual?', ['exceção', 'excessão', 'esceção', 'exseção'], 'Exceção: com XC e Ç.'],
    ['🚪 Passando pela porta secreta... Qual palavra está escrita certa?', ['através', 'atravez', 'atravéz', 'atráves'], 'Através termina com S e tem acento.'],
    ['🔬 Complete o diário da cientista: "Ela fez uma ___ para o trabalho."', ['pesquisa', 'pesquiza', 'pesquissa', 'pesquiça'], 'Pesquisa é com S (som de Z entre vogais).'],
    ['👓 Quem usa óculos consegue ___ melhor. Qual está escrita certa?', ['enxergar', 'enchergar', 'inxergar', 'enxerguar'], 'Depois de EN, usa-se X: enxergar, enxada.'],
    ['🥒 Na horta da vovó tem um legume verdinho. Como se escreve?', ['chuchu', 'xuxu', 'chuxu', 'xuchu'], 'Chuchu é com CH.'],
    ['💼 Escritório do detetive! Qual palavra está escrita certa?', ['assessoria', 'acessoria', 'asessoria', 'assesoria'], 'Assessoria tem SS duas vezes.'],
    ['🌺 Qual destas palavras o jardineiro escreveu certo?', ['beleza', 'belesa', 'beléza', 'belleza'], 'Sufixo -eza (de adjetivo para substantivo) é com Z.'],
    ['🧪 No laboratório, a amostra vai para... Qual está escrita certa?', ['análise', 'análize', 'analíse', 'anályse'], 'Análise é com S.'],
    ['🌱 A letra muda! Qual destas palavras começa com H?', ['horta', 'ombro', 'ontem', 'ovelha'], 'Horta começa com H, que não tem som.']
  ],
  'por-5-acentuacao': [
    ['☕ Batida da palavra: fale "café" batendo palmas na sílaba mais forte. Ela é:', ['Oxítona', 'Paroxítona', 'Proparoxítona', 'Sem sílaba tônica'], 'A sílaba mais forte é a última: ca-FÉ.'],
    ['💡 Fale "lâmpada" batendo palmas na sílaba forte. Ela é:', ['Proparoxítona', 'Oxítona', 'Paroxítona', 'Monossílaba'], 'A sílaba forte é a antepenúltima: LÂM-pa-da.'],
    ['📜 Regra secreta das proparoxítonas: toda proparoxítona...', ['Leva acento', 'Nunca leva acento', 'Só leva acento se terminar em S', 'Só leva acento no plural'], 'Toda proparoxítona é acentuada: música, pássaro, árvore.'],
    ['🛋️ Qual etiqueta da loja de móveis está escrita certo?', ['sofá', 'sofa', 'sófa', 'sofà'], 'Oxítona terminada em A leva acento: sofá.'],
    ['🙋 "Eu ___ quero ir!" Qual palavra está certa?', ['também', 'tambem', 'tâmbem', 'tambèm'], 'Oxítona terminada em -em leva acento: também.'],
    ['🕵️ Intruso! Qual destas palavras NÃO deve levar acento?', ['mesa', 'música', 'você', 'avó'], 'Mesa é paroxítona terminada em A: sem acento.'],
    ['⚙️ Na fábrica de robôs tem uma ___ enorme. Qual está certa?', ['máquina', 'maquína', 'maquina', 'maqúina'], 'Proparoxítona: MÁ-qui-na, com acento.'],
    ['🥭 "Caju" tem a última sílaba forte. Por que não leva acento?', ['Oxítona terminada em U não leva acento', 'Toda oxítona leva acento', 'Porque é fruta', 'Porque tem 2 sílabas'], 'Oxítonas acentuadas terminam em A, E, O (e -em, -ens); U não.'],
    ['🐦 Fale "pássaro" batendo palmas. Qual sílaba é a mais forte?', ['pás', 'sa', 'ro', 'Nenhuma'], 'PÁS-sa-ro: proparoxítona.']
  ],
  'por-5-pontuacao': [
    ['👻 Na história de suspense: "Ele chegou... e ficou em silêncio." As reticências criam:', ['Uma pausa, suspense ou ideia que fica no ar', 'Uma pergunta', 'Uma lista', 'O fim de um diálogo'], 'Reticências indicam pausa, hesitação ou suspense.'],
    ['🎬 "O professor disse que o filme era "imperdível"." Para que servem as aspas?', ['Destacar ou citar palavras de alguém', 'Fazer uma pergunta', 'Separar itens', 'Terminar a frase'], 'Aspas marcam citação ou destaque.'],
    ['🏛️ "Brasília (capital do Brasil) foi inaugurada em 1960." O que vem nos parênteses?', ['Uma explicação extra', 'Uma pergunta', 'A fala de um personagem', 'Um erro'], 'Parênteses acrescentam informação complementar.'],
    ['🎒 Mochila do passeio: "Levei três coisas: lanche, garrafa e boné." Os dois-pontos anunciam:', ['Uma enumeração', 'Uma pergunta', 'O fim do texto', 'Uma emoção'], 'Os dois-pontos anunciam a lista.'],
    ['⏸️ Jogo das pausas: o ponto e vírgula (;) faz uma pausa...', ['Maior que a vírgula e menor que o ponto', 'Igual ao ponto de interrogação', 'Menor que a vírgula', 'Que termina o texto'], 'O ponto e vírgula separa partes mais longas, com pausa intermediária.'],
    ['📢 Você quer chamar a Ana. Qual frase usa a vírgula do jeito certo?', ['Ana, venha cá!', 'Ana venha, cá!', 'Ana venha cá,', 'An,a venha cá!'], 'A vírgula separa o vocativo "Ana".'],
    ['😲 Qual frase mostra SURPRESA?', ['Nossa, você cresceu!', 'Você cresceu?', 'Você cresceu.', 'Você, cresceu'], 'A exclamação expressa a surpresa.'],
    ['🛒 "Comprei: arroz, feijão e milho." Quantos itens tem nessa lista?', ['3', '2', '4', '1'], 'Arroz, feijão e milho: 3 itens.']
  ],
  'por-5-verbos': [
    ['🚀 Máquina do tempo! "Amanhã eu viajarei." Para que tempo ela foi?', ['Futuro', 'Presente', 'Passado', 'Imperativo'], '"Viajarei" fala de algo que ainda vai acontecer.'],
    ['⚽ Máquina do tempo! "Ontem nós jogamos bola." Em que tempo estamos?', ['Passado', 'Presente', 'Futuro', 'Infinitivo'], '"Ontem" e "jogamos" indicam passado.'],
    ['📚 Máquina do tempo! "Eu estudo todos os dias." Em que tempo estamos?', ['Presente', 'Passado', 'Futuro', 'Nenhum tempo'], '"Estudo" é presente: acontece agora, com frequência.'],
    ['🍕 Leve a frase para o passado: "Eu como." vira...', ['Eu comi', 'Eu comerei', 'Eu comer', 'Eu comendo'], 'Comi é passado (pretérito perfeito).'],
    ['🎡 "Eles ___ ao parque ontem." Qual palavra completa?', ['foram', 'vão', 'irão', 'foi'], 'Ontem pede passado; eles pede plural: foram.'],
    ['🎤 No show de talentos: "Tu ___ muito bem!" (cantar, presente)', ['cantas', 'canta', 'cantam', 'cantamos'], 'Com "tu", o presente é "cantas".'],
    ['🔮 Bola de cristal! Qual frase fala do FUTURO?', ['Nós visitaremos a vovó.', 'Nós visitamos a vovó ontem.', 'Nós visitávamos a vovó.', 'Nós visitar a vovó.'], '"Visitaremos" é futuro.'],
    ['📝 "A turma toda ___ a prova." (fazer, passado) Pegadinha: turma é uma só!', ['fez', 'fizeram', 'faz', 'farão'], '"A turma" é singular: fez.']
  ],
  'por-5-conjuncoes': [
    ['🔗 Palavra-ponte! "Estudei muito, MAS não fui bem." O MAS mostra:', ['Oposição', 'Adição', 'Tempo', 'Finalidade'], 'Mas liga ideias que se opõem.'],
    ['🔗 "Fiquei em casa PORQUE estava chovendo." O PORQUE mostra:', ['Causa', 'Oposição', 'Finalidade', 'Tempo'], 'Porque explica a causa.'],
    ['🔔 "QUANDO o sinal tocar, vamos sair." O QUANDO mostra:', ['Tempo', 'Causa', 'Oposição', 'Adição'], 'Quando marca o momento.'],
    ['☀️ "SE fizer sol, iremos à praia." O SE mostra:', ['Condição', 'Tempo', 'Adição', 'Oposição'], 'Se apresenta uma condição.'],
    ['🏆 "Treinei bastante PARA QUE o time vencesse." O PARA QUE mostra:', ['Finalidade', 'Causa', 'Tempo', 'Oposição'], 'Para que mostra o objetivo.'],
    ['🥖 "Comprei pão E leite." O E mostra:', ['Adição', 'Oposição', 'Condição', 'Causa'], 'E soma ideias.'],
    ['😴 Construa a ponte certa: "Queria brincar, ___ estava cansada."', ['porém', 'porque', 'quando', 'e'], 'Porém tem sentido de oposição, como "mas".'],
    ['☂️ Construa a ponte certa: "Levei guarda-chuva ___ ia chover."', ['porque', 'mas', 'se', 'ou'], 'Porque explica a causa.']
  ],
  'por-5-formacao': [
    ['🪨 Família das palavras! "Pedra" é a mãe. Qual é a filha dela?', ['pedreiro', 'pedalar', 'perder', 'prédio'], 'Pedreiro vem de pedra + -eiro.'],
    ['☔ "Guarda-chuva" foi montada juntando peças. Ela é uma palavra:', ['Composta', 'Primitiva', 'Derivada por sufixo', 'Derivada por prefixo'], 'Junta duas palavras: guarda + chuva.'],
    ['🧱 Montando palavras: em "infeliz", o pedacinho "in-" é:', ['Um prefixo', 'Um sufixo', 'Uma palavra inteira', 'Um acento'], 'Prefixo vem antes do radical: in + feliz.'],
    ['📚 Montando palavras: em "livraria", o pedacinho "-aria" é:', ['Um sufixo', 'Um prefixo', 'O radical', 'Um verbo'], 'Sufixo vem depois do radical: livr + aria.'],
    ['⬅️ Peça encaixada na frente! Qual palavra tem PREFIXO?', ['desfazer', 'casinha', 'jardineiro', 'felicidade'], 'Des + fazer: o prefixo vem antes.'],
    ['🧩 Duas palavras viraram uma só! Qual é a composta?', ['passatempo', 'passeio', 'passarinho', 'passagem'], 'Passatempo junta passa + tempo.'],
    ['🌊 Família do "mar": qual palavra é parente de verdade?', ['marinheiro', 'martelo', 'março', 'marido'], 'Marinheiro tem o radical mar e se relaciona ao mar.'],
    ['🥦 "Couve-flor" é composta. Quais peças ela junta?', ['couve + flor', 'cou + veflor', 'couv + eflor', 'só a palavra couve'], 'Duas palavras unidas por hífen.']
  ],
  'por-5-sentidos': [
    ['🪑 Palavra com duas caras! "O banco da praça estava molhado." Aqui, banco é:', ['Um assento', 'Um lugar que guarda dinheiro', 'Um monte de areia', 'Um time'], 'O contexto (praça, molhado) mostra que é assento.'],
    ['👕 "A manga da camisa rasgou." Nessa frase, manga é:', ['Parte da roupa que cobre o braço', 'Uma fruta', 'Um animal', 'Uma cor'], 'Com camisa, manga é parte da roupa.'],
    ['🦠 Na Ciência, "célula" é a menor parte de um ser vivo. E fora da Ciência, "célula" pode ser:', ['Um pequeno grupo, como uma célula de trabalho', 'Um planeta', 'Uma fruta', 'Um número'], 'A mesma palavra muda de sentido conforme o contexto.'],
    ['💛 "Ela tem um coração de ouro." O que isso quer dizer?', ['É muito bondosa', 'Tem um coração dourado', 'É rica', 'Está doente'], 'É um sentido figurado: coração de ouro = bondade.'],
    ['💡 Seu amigo gritou: "Caiu a ficha!" O que aconteceu?', ['Finalmente entendeu', 'Um papel caiu no chão', 'Acabou o dinheiro', 'Perdeu o jogo'], 'Expressão popular: entender algo de repente.'],
    ['🪑 "O pé da mesa quebrou." Esse pé é:', ['A parte que sustenta a mesa', 'O pé de uma pessoa', 'Uma planta', 'Uma medida'], 'Pé também é a base de móveis.'],
    ['🏅 "A turma estava radiante depois do jogo." Como estava a turma?', ['Muito feliz', 'Muito cansada', 'Muito triste', 'Muito quieta'], 'Pelo contexto, radiante = muito alegre.'],
    ['🌳 Palavra com duas caras! Na Matemática, raiz é uma conta. Na planta, raiz é:', ['A parte que fica na terra e puxa água', 'A flor', 'A semente', 'A folha'], 'Mesma palavra, sentidos diferentes em cada área.']
  ],
  'por-0-leitura': [
    ['🌿 Leia a pista: "Toda manhã, Pedro rega as plantas antes da escola. Elas nunca ficaram tão verdes." O que Pedro faz toda manhã?', ['Rega as plantas', 'Vai à praia', 'Toma sorvete', 'Joga bola'], 'A informação está escrita no texto.'],
    ['🌿 Mesma pista: "Toda manhã, Pedro rega as plantas antes da escola. Elas nunca ficaram tão verdes." Por que estão tão verdes?', ['Porque Pedro cuida delas todo dia', 'Porque choveu muito', 'Porque são de plástico', 'O texto não dá pista'], 'O texto dá a pista: o cuidado diário deixou as plantas verdes.'],
    ['☁️ Detetive de leitura: "Lia olhou o céu escuro, pegou o guarda-chuva e saiu correndo." Por que o guarda-chuva?', ['Parecia que ia chover', 'Estava fazendo sol', 'Ia à praia', 'Queria emprestar'], 'O céu escuro é a pista: inferimos que ia chover.'],
    ['🐢 "O jabuti caminhou devagar o dia todo e, no fim da tarde, chegou ao lago antes do coelho, que tinha parado para dormir." Qual é a lição?', ['Quem persiste chega lá, mesmo devagar', 'Coelhos dormem muito', 'Lagos são bonitos', 'Jabutis são rápidos'], 'A história mostra que a persistência venceu a pressa.'],
    ['🎂 "Bia ficou vermelha e escondeu o rosto quando todos cantaram parabéns." Como Bia se sentiu?', ['Com vergonha', 'Com raiva', 'Com sono', 'Com fome'], 'Ficar vermelha e esconder o rosto indica vergonha.'],
    ['🐺 "O lobo-guará é tímido e sai mais à noite para procurar frutas, como a lobeira." O que ele come?', ['Frutas, como a lobeira', 'Só carne', 'Peixes', 'Folhas de árvore'], 'O texto diz: procura frutas, como a lobeira.'],
    ['🏆 "Depois de tanto treino, o time finalmente ergueu a taça." O que aconteceu?', ['Venceu o campeonato', 'Perdeu o jogo', 'Desistiu', 'Quebrou a taça'], 'Erguer a taça significa ganhar.'],
    ['🐛 Mistério: "A lagarta se fechou no casulo. Semanas depois, saiu voando." Quem saiu voando?', ['Uma borboleta', 'Uma lagarta', 'Um pássaro', 'Uma abelha'], 'Inferimos que a lagarta virou borboleta.'],
    ['😂 "Tio Juca é tão distraído que já colocou o celular na geladeira." O texto quer mostrar que ele:', ['Esquece as coisas com facilidade', 'Gosta de frio', 'Não tem celular', 'Trabalha numa loja'], 'O exemplo engraçado mostra a distração.']
  ],
  'por-0-pronomes': [
    ['🐱 Quem é quem? "Maria encontrou o gato. ELA levou o gato para casa." ELA é:', ['Maria', 'O gato', 'A casa', 'Ninguém'], 'Ela retoma Maria, para não repetir o nome.'],
    ['😓 Quem é quem? "Os meninos chegaram. ELES estavam cansados." ELES são:', ['Os meninos', 'Os pais', 'As meninas', 'A escola'], 'Eles retoma "os meninos".'],
    ['⚽ De quem é? "Ana pegou a bola. A bola era DELA."', ['De Ana', 'De outra pessoa', 'Da escola', 'De ninguém'], 'Dela = de Ana.'],
    ['📖 Troque "o livro" por uma palavrinha: "Eu li o livro."', ['Eu o li.', 'Eu ele li.', 'Eu lhe li.', 'Eu li ela.'], 'Na escrita formal, "o livro" vira "o": Eu o li.'],
    ['👟 "Comprei um tênis. ESSE tênis é confortável." ESSE aponta para o tênis. Ele é um pronome:', ['Demonstrativo', 'Pessoal', 'Possessivo', 'Que indica número'], 'Esse, este, aquele são demonstrativos: mostram.'],
    ['🏅 "Pedro e eu fizemos o trabalho. NOSSO trabalho ficou ótimo." De quem é o trabalho?', ['Que o trabalho é de Pedro e de quem fala', 'Que o trabalho é só de Pedro', 'Que o trabalho é do professor', 'Que não há trabalho'], 'Nosso = de nós (Pedro e eu).'],
    ['👩‍🏫 Para não repetir "a professora" toda hora no texto, qual palavra usamos?', ['ela', 'eles', 'nós', 'tu'], 'Ela retoma a professora (feminino singular).'],
    ['🐕 "O cachorro latiu. O ANIMAL estava assustado." Quem é o ANIMAL?', ['O cachorro', 'Quem conta a história', 'O dono', 'O gato'], 'Trocar por um sinônimo também evita repetição.']
  ],
  'por-0-narrativa': [
    ['🦊 "Era uma vez, numa floresta encantada, uma raposa curiosa..." Onde a história acontece?', ['Uma floresta encantada', 'A raposa', 'Era uma vez', 'A curiosidade'], 'Cenário é o lugar onde a história acontece.'],
    ['🌋 Toda aventura precisa de um problema para começar. Ele se chama:', ['Conflito', 'Cenário', 'Título', 'Narrador'], 'O conflito é o problema que move a narrativa.'],
    ['🪟 "EU acordei cedo e corri para a janela." Quem conta a história fala em:', ['Primeira pessoa', 'Terceira pessoa', 'Não tem narrador', 'Segunda pessoa'], 'O narrador participa e usa "eu": primeira pessoa.'],
    ['🪟 "ELA acordou cedo e correu para a janela." Quem conta a história fala em:', ['Terceira pessoa', 'Primeira pessoa', 'Não tem narrador', 'Discurso direto'], 'O narrador observa e usa "ela": terceira pessoa.'],
    ['💬 Qual frase mostra a fala do personagem do jeitinho que ele falou?', ['— Vamos brincar! — gritou Leo.', 'Leo gritou que eles iam brincar.', 'Leo queria brincar.', 'Brincar era o que Leo queria.'], 'No discurso direto aparece a fala do personagem, com travessão.'],
    ['🍲 Qual frase CONTA o que a personagem disse, sem mostrar a fala dela?', ['A mãe disse que o jantar estava pronto.', '— O jantar está pronto! — disse a mãe.', 'Mãe: — Jantar!', '— Pronto! — avisou ela.'], 'No indireto, o narrador conta o que o personagem disse.'],
    ['🎬 Fim do filme: o problema se resolve. Essa parte se chama:', ['Desfecho ou resolução', 'Conflito', 'Cenário', 'Personagem'], 'Desfecho é a parte final, quando o conflito se resolve.'],
    ['😱 "— Que susto! — exclamou Nina." O verbo "exclamou" mostra que Nina falou:', ['Com emoção, em voz alta', 'Baixinho', 'Com sono', 'Perguntando'], 'Verbos de fala (disse, gritou, sussurrou) mostram o jeito da fala.']
  ]
});
