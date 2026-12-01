// Missões: cada pergunta aparece dentro de uma pequena história do ambiente escolhido para a trilha.
// O conteúdo da pergunta não muda (vem da habilidade BNCC); muda a moldura, para aprender brincando.
(function () {
  'use strict';
  const M = {
    praia: {
      mat: [['🦀', 'Kiko, o caranguejo', 'está contando conchas e se enrolou nas contas. Ajuda ele?'], ['🐠', 'Peixinha Lu', 'precisa resolver este enigma para abrir o baú do recife.']],
      por: [['🐬', 'Duda, a golfinha', 'escreveu um recado na areia. Ajude a deixar tudo certinho!'], ['🦜', 'Papagaio Zeca', 'só repete palavras certas. Qual ele deve dizer?']],
      cie: [['🐢', 'Tita, a tartaruga', 'quer entender como a natureza funciona. Você sabe?'], ['🔭', 'A cientista da praia', 'achou um mistério na areia. Desvende!']],
      geo: [['⛵', 'Capitão Nino', 'vai navegar e precisa ler o mapa direitinho.'], ['🗺️', 'O mapa do tesouro', 'tem uma pista escondida. Descubra qual é!']],
      his: [['🏰', 'A guardiã do castelo de areia', 'guarda histórias antigas. Responda e ganhe a chave!'], ['📜', 'Uma garrafa chegou com uma mensagem', 'do passado. O que ela conta?']]
    },
    parque: {
      mat: [['🤡', 'Pipoca, o palhaço', 'embaralhou os números do parque. Coloque tudo em ordem!'], ['🎟️', 'A bilheteria', 'só libera a montanha-russa para quem resolver esta conta.']],
      por: [['🎪', 'O apresentador do circo', 'vai ler um anúncio e precisa da sua ajuda com as palavras.'], ['🎠', 'Os cavalinhos do carrossel', 'só giram com a palavra certa!']],
      cie: [['🎈', 'O balão curioso', 'quer saber como as coisas funcionam lá embaixo.'], ['🔬', 'A barraca das experiências', 'tem um desafio para você.']],
      geo: [['🗺️', 'O mapa do parque', 'está sem algumas pistas. Ajude a completar!'], ['🎡', 'Lá do alto da roda-gigante', 'dá para ver muita coisa. O que você descobre?']],
      his: [['🎭', 'O teatro do parque', 'vai contar uma história de antigamente. Ajude o ator!'], ['🕰️', 'A máquina do tempo do parque', 'só funciona com a resposta certa.']]
    },
    floresta: {
      mat: [['🐿️', 'Esquilo Tico', 'está guardando bolotas para o inverno e precisa contar certo.'], ['🦉', 'Dona Coruja', 'deixou um enigma no tronco da árvore.']],
      por: [['🦊', 'Raposinho', 'está escrevendo uma carta para os amigos da floresta. Ajude!'], ['🍄', 'O cogumelo falante', 'só entende frases bem escritas.']],
      cie: [['🐝', 'A abelha Mel', 'quer explicar a natureza para os filhotes.'], ['🌱', 'A sementinha', 'quer saber como vai crescer. Você ajuda?']],
      geo: [['🧭', 'A bússola da floresta', 'aponta para uma resposta. Qual é?'], ['🦌', 'O cervo explorador', 'quer conhecer outros lugares.']],
      his: [['🌳', 'A árvore mais velha da floresta', 'lembra de muita coisa. Ajude a contar!'], ['📖', 'O livro achado na trilha', 'guarda uma pergunta sobre o passado.']]
    },
    espaco: {
      mat: [['👽', 'Zib, o alienígena', 'está calculando a rota da nave. Confere a conta?'], ['🤖', 'Robô Bip', 'precisa da resposta certa para ligar os motores.']],
      por: [['🛰️', 'O satélite', 'recebeu uma mensagem da Terra. Ajude a entender!'], ['👩‍🚀', 'A astronauta Lia', 'está escrevendo o diário de bordo.']],
      cie: [['🔭', 'O telescópio', 'encontrou um mistério científico.'], ['🪐', 'O planeta curioso', 'quer saber como as coisas funcionam na Terra.']],
      geo: [['🌍', 'Vista lá do espaço,', 'a Terra guarda muitos lugares. Qual é a resposta?'], ['🚀', 'A nave vai pousar', 'e precisa saber onde. Ajude a navegar!']],
      his: [['☄️', 'Um cometa antigo', 'passou pela Terra há muito tempo e quer saber o que mudou.'], ['📡', 'Uma mensagem do passado', 'chegou à estação espacial.']]
    }
  };
  const TIPOS = ['Missão', 'Enigma', 'Desafio', 'Mistério'];
  // escolhe sempre a mesma moldura para a mesma pergunta (o id não muda)
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) };
  function moldura(tema, materia, qid, i, n) {
    const t = M[tema] || M.praia; const lista = t[materia] || t.mat; const h = hash(qid);
    const [ic, quem, fala] = lista[h % lista.length];
    const tipo = i === n - 1 ? '🎁 Pergunta do baú' : `${TIPOS[h % TIPOS.length]} ${i + 1}`;
    return { ic, quem, fala, tipo };
  }
  window.MISSOES = { moldura };
})();
