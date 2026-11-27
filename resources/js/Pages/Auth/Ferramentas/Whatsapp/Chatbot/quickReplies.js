// Respostas prontas para as dúvidas mais comuns. {marca} vira o nome da Identidade Visual.
// O atalho é sugerido para cadastrar em "Respostas rápidas" do app WhatsApp Business (digitando "/").

export const CATEGORIES = [
    { key: 'funcionamento', label: 'Como funciona', color: '#2563EB' },
    { key: 'fatura', label: 'Fatura e pagamento', color: '#D97706' },
    { key: 'economia', label: 'Desconto e economia', color: '#16A34A' },
    { key: 'contrato', label: 'Contrato e cadastro', color: '#7C3AED' },
    { key: 'produtor', label: 'Produtores', color: '#0891B2' },
];

export const QUICK_REPLIES = [
    {
        category: 'funcionamento',
        shortcut: '/funciona',
        question: 'Como funciona a energia solar por assinatura?',
        answer: 'Funciona assim: uma usina solar parceira da {marca} gera energia e injeta na rede da concessionária. Essa energia vira créditos que são abatidos na sua conta de luz. ☀️\n\nVocê não precisa instalar placas, fazer obra nem investir nada, e paga menos pela mesma energia.',
    },
    {
        category: 'funcionamento',
        shortcut: '/obra',
        question: 'Preciso instalar placas ou fazer alguma obra?',
        answer: 'Não precisa! 😊 A energia vem de uma usina solar remota. Nada muda na sua casa ou empresa: o mesmo relógio, a mesma rede e a mesma concessionária. Só a conta fica mais barata.',
    },
    {
        category: 'funcionamento',
        shortcut: '/concessionaria',
        question: 'Vou deixar de ser cliente da concessionária?',
        answer: 'Não. Você continua cliente da concessionária, que segue responsável pela entrega da energia e pela manutenção da rede. A {marca} cuida dos créditos de energia solar que reduzem o valor da sua conta.',
    },
    {
        category: 'fatura',
        shortcut: '/duasfaturas',
        question: 'Vou receber duas cobranças?',
        answer: 'Você recebe a conta da concessionária, já com os créditos solares descontados (fica bem menor), e a cobrança da {marca} referente à energia solar, com o seu desconto aplicado. Somando as duas, você paga menos do que pagava antes. 💡',
    },
    {
        category: 'fatura',
        shortcut: '/segundavia',
        question: 'Como pego a segunda via / o Pix?',
        answer: 'Você encontra a cobrança, o Pix copia e cola e o boleto na sua área do cliente na plataforma {marca}, em "Cobranças". Se preferir, me avise que eu envio por aqui mesmo. 🧾',
    },
    {
        category: 'fatura',
        shortcut: '/vencimento',
        question: 'Qual é o vencimento da cobrança?',
        answer: 'O vencimento acompanha a data da sua fatura da concessionária. Você recebe um lembrete alguns dias antes, e a data também aparece na sua área do cliente. 📅',
    },
    {
        category: 'fatura',
        shortcut: '/atraso',
        question: 'Perdi o vencimento, e agora?',
        answer: 'Sem problemas, isso acontece! Me avise e eu gero um novo Pix com vencimento atualizado para você regularizar. Manter em dia garante a continuidade do seu desconto. 🙏',
    },
    {
        category: 'economia',
        shortcut: '/desconto',
        question: 'Quanto vou economizar?',
        answer: 'A economia depende do seu consumo e do desconto contratado. Para calcular certinho, me envie uma foto da sua última conta de luz que eu preparo uma simulação sem compromisso. 📸💰',
    },
    {
        category: 'economia',
        shortcut: '/quandocomeca',
        question: 'Quando começa o desconto?',
        answer: 'Depois que o contrato é assinado, vinculamos sua unidade à usina. Os créditos costumam aparecer na conta em 1 a 2 ciclos de leitura da concessionária. Você recebe um aviso assim que a primeira fatura com desconto chegar. 📩',
    },
    {
        category: 'economia',
        shortcut: '/extrato',
        question: 'Onde vejo quanto já economizei?',
        answer: 'Na sua área do cliente da {marca} tem o histórico de cada mês com a economia acumulada. 🌱 Se quiser, te mando o resumo por aqui.',
    },
    {
        category: 'contrato',
        shortcut: '/documentos',
        question: 'Quais documentos preciso enviar?',
        answer: 'Para o cadastro precisamos de:\n• Última conta de luz\n• Documento com foto (CPF/RG ou CNH) do titular\n• Para empresas: cartão CNPJ e contrato social\n\nPode enviar por aqui mesmo. 📎',
    },
    {
        category: 'contrato',
        shortcut: '/fidelidade',
        question: 'Tem fidelidade ou multa?',
        answer: 'As condições de prazo e cancelamento estão descritas no seu contrato. Posso te enviar o resumo das cláusulas ou tirar qualquer dúvida específica. 📑',
    },
    {
        category: 'contrato',
        shortcut: '/mudanca',
        question: 'Vou me mudar. O que acontece?',
        answer: 'É só nos avisar com antecedência! Dá para transferir os créditos para a nova unidade consumidora, se ela for da mesma concessionária. Me passe o novo endereço que eu verifico para você. 🏠',
    },
    {
        category: 'produtor',
        shortcut: '/arrendar',
        question: 'Tenho uma usina. Como funciona a parceria?',
        answer: 'A {marca} conecta sua usina a clientes que querem energia mais barata. Você recebe pela energia gerada, e nós cuidamos dos clientes, do rateio, das cobranças e dos relatórios. ☀️\n\nMe passe a potência (kWp), a cidade e a concessionária que eu preparo uma proposta.',
    },
    {
        category: 'produtor',
        shortcut: '/repasse',
        question: 'Quando recebo o repasse da usina?',
        answer: 'O repasse é feito todo mês, depois da leitura da concessionária e da compensação dos créditos. O relatório de geração e o valor ficam disponíveis no seu portal de produtor. 📊',
    },
];

export const AUTOMATIC_MESSAGES = [
    {
        key: 'greeting',
        title: 'Mensagem de saudação',
        where: 'WhatsApp Business › Ferramentas comerciais › Mensagem de saudação',
        text: 'Olá! 👋 Obrigado por falar com a {marca}, energia solar por assinatura.\n\nJá vou te atender. Se for sobre cobrança, me diga o nome do titular da conta de luz para agilizar. ☀️',
    },
    {
        key: 'away',
        title: 'Mensagem de ausência',
        where: 'WhatsApp Business › Ferramentas comerciais › Mensagem de ausência',
        text: 'Olá! Nosso atendimento é de segunda a sexta, das 8h às 18h. 🕗\n\nDeixe sua mensagem que respondemos assim que voltarmos. A segunda via e o Pix também estão na sua área do cliente da {marca}.',
    },
];
