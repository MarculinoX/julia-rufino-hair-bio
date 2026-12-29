/* Conteúdo padrão do site de Júlia Rufino Hair.
   É o ponto de partida: tudo aqui pode ser alterado no painel (admin.html).
   Depois da primeira alteração no painel, vale o que está no banco de dados.

   A CONFIRMAR com Júlia (o site já se adapta enquanto estiver vazio):
   preços, duração, endereço, horários, sinal/cancelamento e formas de pagamento. */
window.SITE_DEFAULT = {
  version: 2,

  profile: {
    brand: "Júlia Rufino Hair",
    nickname: "Júlia",
    tagline: "Penteados & Alinhamento Capilar",
    roles: "Beleza, elegância e acabamento impecável",
    about:
      "Oi, eu sou Júlia Rufino, hair stylist em Juazeiro do Norte ✨\n" +
      "Trabalho com penteados e alinhamento capilar: de coques e cachos a tranças nagô e penteados de noiva.\n" +
      "Em cada atendimento, busco beleza, elegância e um acabamento impecável.",
    photo: "assets/img/julia-rufino.jpg",
    instagram: "juliarufinohair",
    whatsapp: "5588988858922",
    phoneDisplay: "(88) 98885-8922",
    placeName: "Júlia Rufino Hair",
    address: "",  // vazio = o site mostra só a cidade e oferece pedir a localização no WhatsApp
    city: "Juazeiro do Norte – CE",
    mapsUrl: "",
    rating: "",   // vazio = não mostra
    visitNote: "Atendimento com hora marcada. Fale pelo WhatsApp para combinar o local e o horário."
  },

  // false = não mostra horários nem "Aberto agora"; todos os dias podem ser sugeridos.
  showHours: false,
  // 0 = domingo ... 6 = sábado. Só vale quando showHours for true.
  hours: [
    { day: 0, closed: true, open: "08:00", close: "18:00" },
    { day: 1, closed: false, open: "08:00", close: "18:00" },
    { day: 2, closed: false, open: "08:00", close: "18:00" },
    { day: 3, closed: false, open: "08:00", close: "18:00" },
    { day: 4, closed: false, open: "08:00", close: "18:00" },
    { day: 5, closed: false, open: "08:00", close: "18:00" },
    { day: 6, closed: false, open: "08:00", close: "18:00" }
  ],

  announcement: {
    active: true,
    text: "Tem festa, formatura ou casamento chegando? Consulte sua data com antecedência.",
    button: "Consultar"
  },

  categories: [
    { id: "penteados", name: "Penteados", icon: "bun", returnDays: null,
      intro: "Para festas, formaturas, ensaios e outras ocasiões especiais." },
    { id: "noivas", name: "Noivas", icon: "veil", returnDays: null,
      intro: "Um penteado pensado para o vestido, o véu e o seu estilo." },
    { id: "alinhamento", name: "Alinhamento", icon: "strands", returnDays: null,
      intro: "Fios mais alinhados e com menos frizz." }
  ],

  // cash/card: null = "Sob consulta".
  services: [
    { id: "p1", cat: "penteados", name: "Penteado", cash: null, card: null, duration: "", desc: "Solto, semipreso ou preso, conforme a ocasião.", active: true },
    { id: "p2", cat: "penteados", name: "Coque", cash: null, card: null, duration: "", desc: "Do clássico polido ao despojado.", active: true },
    { id: "p3", cat: "penteados", name: "Cachos", cash: null, card: null, duration: "", desc: "Cachos modelados, com movimento e definição.", active: true },
    { id: "p4", cat: "penteados", name: "Tranças nagô", cash: null, card: null, duration: "", desc: "Trançado rente à raiz, com desenho à sua escolha.", active: true },
    { id: "n1", cat: "noivas", name: "Penteado de noiva", cash: null, card: null, duration: "", desc: "Orçamento conforme a data, o local e o penteado.", active: true },
    { id: "a1", cat: "alinhamento", name: "Alinhamento capilar", cash: null, card: null, duration: "", desc: "O valor pode variar com o comprimento e o volume do cabelo.", active: true }
  ],

  policies: {
    deposit: 0,        // 0 = sem sinal (o site não menciona sinal)
    depositText: "",
    cancelText: "",
    payments: []       // vazio = não mostra
  },

  // Fotos de trabalhos. Sem fotos, o site convida a ver o Instagram.
  gallery: [],

  bridal: {
    active: true,
    title: "Vai casar?",
    text: "Conte sobre o seu grande dia e receba um orçamento pelo WhatsApp.",
    items: ["Penteado para a noiva", "Informe se madrinhas e familiares também vão se arrumar", "Envie suas fotos de referência na conversa"]
  },

  posts: [],
  courses: [],
  testimonials: [],

  // Textos sugeridos: revisar com Júlia.
  care: [
    { id: "c1", title: "Penteados e coques",
      before: ["Separe fotos de referência do que você gosta.",
               "Pergunte pelo WhatsApp como o cabelo deve estar: limpo no dia ou lavado na véspera.",
               "Vista uma roupa com botões ou decote aberto, para não desmanchar o penteado ao se trocar."],
      after:  ["Evite passar as mãos e escovar o cabelo durante o evento.",
               "Na hora de desfazer, retire os grampos um a um, sem puxar.",
               "Desembarace com calma, das pontas para a raiz."] },
    { id: "c2", title: "Tranças nagô",
      before: ["Venha com o cabelo limpo, seco e desembaraçado.",
               "Avise se o couro cabeludo estiver sensível ou irritado."],
      after:  ["Durma com touca ou fronha de cetim.",
               "Mantenha o couro cabeludo limpo e seque bem depois de lavar.",
               "Se sentir dor ou repuxamento, fale com Júlia."] },
    { id: "c3", title: "Alinhamento capilar",
      before: ["Conte quais químicas já fez, como coloração, descoloração ou alisamento.",
               "Avise antes se tem alergias, se está grávida ou se está amamentando."],
      after:  ["Siga o prazo indicado por Júlia para a primeira lavagem.",
               "Prefira shampoo suave e use protetor térmico antes de secador ou chapinha."] }
  ],

  faq: [
    { id: "f1", q: "Como confirmo meu horário?", a: "Escolha os serviços, sugira o dia e envie o pedido pelo WhatsApp. Júlia responde confirmando a disponibilidade e o valor." },
    { id: "f2", q: "Quanto custa?", a: "O valor pode variar com o serviço, o comprimento e o volume do cabelo. Envie seu pedido pelo WhatsApp para receber o orçamento." },
    { id: "f3", q: "Posso levar fotos de referência?", a: "Pode, e ajuda muito! Envie as fotos na conversa do WhatsApp, junto com uma foto atual do seu cabelo." },
    { id: "f4", q: "Com quanta antecedência devo reservar?", a: "Quanto antes, melhor, principalmente para casamentos, formaturas e datas de fim de ano." },
    { id: "f5", q: "Vou casar. Como peço um orçamento?", a: "Na seção Noivas, preencha a data, o local e quantas pessoas vão se arrumar. A mensagem vai pronta para o WhatsApp." }
  ]
};
