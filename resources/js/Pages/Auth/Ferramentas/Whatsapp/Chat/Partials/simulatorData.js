// Conversas fictícias da prévia de integração com o WhatsApp Business API.
// {marca} é trocado pelo nome da Identidade Visual.

export const LABELS = {
    financeiro: { label: 'Financeiro', color: '#D97706' },
    comercial: { label: 'Comercial', color: '#2563EB' },
    suporte: { label: 'Suporte', color: '#7C3AED' },
    produtor: { label: 'Produtor', color: '#0891B2' },
};

const pix = '00020126580014br.gov.bcb.pix0136a1b2c3d4-0000-0000-0000-demo00000000520400005303986540589.905802BR5925DEMONSTRACAO6009SAO PAULO62070503***6304ABCD';

export const CONVERSATIONS = [
    {
        id: 'mariana',
        name: 'Mariana Lopes',
        phone: '+55 41 9 0000-0101',
        label: 'financeiro',
        unread: 2,
        time: '09:42',
        crm: {
            type: 'Cliente',
            status: 'Cliente ativo',
            uc: 'UC 41000010',
            usina: 'UFV Campo Verde',
            discount: '20% de desconto',
            charge: { label: 'Cobrança 11/2026', value: 'R$ 289,90', due: 'vence 05/12', state: 'Aberta' },
            savings: 'R$ 870,40 economizados no ano',
        },
        messages: [
            { from: 'client', text: 'Bom dia! Preciso da segunda via da minha fatura', time: '09:38' },
            { from: 'bot', text: 'Olá, Mariana! 👋 Sou o assistente virtual da {marca}. Encontrei seu cadastro (UC 41000010).\n\nEscolha uma opção:\n1️⃣ Segunda via / Pix\n2️⃣ Minha economia\n3️⃣ Falar com meu consultor', time: '09:38' },
            { from: 'client', text: '1', time: '09:39' },
            { from: 'bot', text: 'Aqui está sua cobrança de 11/2026 no valor de R$ 289,90, com vencimento em 05/12. 🧾', time: '09:39' },
            { from: 'bot', type: 'document', name: 'cobranca-11-2026.pdf', size: '182 KB', time: '09:39' },
            { from: 'bot', type: 'pix', code: pix, value: 'R$ 289,90', time: '09:39' },
            { from: 'client', text: 'Perfeito, vou pagar agora pelo Pix. Obrigada!', time: '09:41' },
            { from: 'system', text: 'Pagamento de R$ 289,90 confirmado pelo Mercado Pago · cobrança marcada como paga', time: '09:42' },
            { from: 'bot', text: 'Recebemos seu pagamento! ✅ Obrigado por manter tudo em dia, Mariana. Este mês você economizou R$ 72,48 com a energia solar. 🌱', time: '09:42' },
        ],
    },
    {
        id: 'padaria',
        name: 'Padaria Pão Dourado',
        phone: '+55 41 9 0000-0102',
        label: 'comercial',
        unread: 0,
        time: '09:15',
        crm: {
            type: 'Prospect',
            status: 'Proposta emitida',
            uc: '2 unidades consumidoras',
            discount: 'Proposta com 18% de desconto',
            charge: { label: 'Conta média', value: 'R$ 2.340,00', due: 'economia estimada R$ 421/mês', state: 'Proposta' },
            savings: 'Consultor: João Oliveira',
        },
        messages: [
            { from: 'client', text: 'Oi, vi o anúncio de vocês. Como funciona a energia por assinatura?', time: '08:51' },
            { from: 'bot', text: 'Olá! ☀️ Na {marca} você recebe créditos de energia de uma usina solar parceira e paga menos na conta de luz — sem obra, sem instalar placas e sem investimento.\n\nPara calcular sua economia, me envie uma foto da sua última conta de luz. 📸', time: '08:51' },
            { from: 'client', type: 'image', caption: 'conta-luz-outubro.jpg', time: '08:53' },
            { from: 'bot', text: 'Recebi! Li aqui: consumo médio de 2.900 kWh e conta média de R$ 2.340,00. Com 18% de desconto, a economia estimada é de R$ 421 por mês (R$ 5.054 por ano). 💰', time: '08:53' },
            { from: 'system', text: 'Lead criado no CRM · proposta gerada e atribuída ao consultor João Oliveira', time: '08:54' },
            { from: 'agent', name: 'João (consultor)', text: 'Bom dia! Aqui é o João, consultor da {marca}. Preparei sua proposta com as duas unidades da padaria. Posso te ligar às 10h para explicar?', time: '09:10' },
            { from: 'agent', type: 'document', name: 'proposta-padaria-pao-dourado.pdf', size: '640 KB', time: '09:10' },
            { from: 'client', text: 'Pode sim, às 10h está ótimo 👍', time: '09:15' },
        ],
    },
    {
        id: 'carlos',
        name: 'Carlos Henrique Prado',
        phone: '+55 41 9 0000-0103',
        label: 'financeiro',
        unread: 1,
        time: 'Ontem',
        crm: {
            type: 'Cliente',
            status: 'Cliente ativo',
            uc: 'UC 41000027',
            usina: 'UFV Serra Azul',
            discount: '15% de desconto',
            charge: { label: 'Cobrança 10/2026', value: 'R$ 412,30', due: 'venceu 20/11', state: 'Vencida' },
            savings: 'R$ 640,10 economizados no ano',
        },
        messages: [
            { from: 'bot', text: 'Olá, Carlos! 🔔 Identificamos que a cobrança de 10/2026, no valor de R$ 412,30, venceu em 20/11 e ainda está em aberto.\n\nQuer receber um novo Pix com vencimento atualizado?\n1️⃣ Sim, enviar novo Pix\n2️⃣ Já paguei\n3️⃣ Falar com o consultor', time: 'Ontem 10:00' },
            { from: 'client', text: '3', time: 'Ontem 14:22' },
            { from: 'bot', text: 'Certo! Já avisei sua consultora, a Ana. Ela responde por aqui em instantes. ⏳', time: 'Ontem 14:22' },
            { from: 'system', text: 'Conversa transferida para Ana Ferreira (consultora) · alerta criado no CRM', time: 'Ontem 14:22' },
            { from: 'agent', name: 'Ana (consultora)', text: 'Oi, Carlos! Tudo bem? Vi que a fatura de outubro ficou em aberto. Consigo gerar um novo Pix para sexta-feira, pode ser?', time: 'Ontem 14:30' },
            { from: 'client', text: 'Pode sim, recebo na sexta. Obrigado pela compreensão!', time: 'Ontem 14:41' },
        ],
    },
    {
        id: 'fazenda',
        name: 'Fazenda Boa Esperança',
        phone: '+55 44 9 0000-0104',
        label: 'produtor',
        unread: 0,
        time: 'Seg',
        crm: {
            type: 'Produtor',
            status: 'Ativo',
            uc: 'UFV Boa Esperança · 75 kWp',
            discount: 'Taxa de administração 10%',
            charge: { label: 'Geração 10/2026', value: '8.640 kWh', due: '102% da média', state: 'Gerando' },
            savings: '12 clientes no rateio',
        },
        messages: [
            { from: 'bot', text: 'Olá, José! ☀️ O relatório de geração de outubro da UFV Boa Esperança está pronto:\n\n⚡ 8.640 kWh gerados (102% da média)\n👥 12 clientes atendidos no rateio\n💵 Repasse previsto: R$ 4.120,00', time: 'Seg 08:00' },
            { from: 'bot', type: 'document', name: 'relatorio-geracao-10-2026.pdf', size: '310 KB', time: 'Seg 08:00' },
            { from: 'client', text: 'Show! A usina tá rendendo bem esse mês 💪', time: 'Seg 08:40' },
        ],
    },
    {
        id: 'beatriz',
        name: 'Beatriz Nogueira',
        phone: '+55 41 9 0000-0105',
        label: 'suporte',
        unread: 0,
        time: 'Dom',
        crm: {
            type: 'Cliente',
            status: 'Contrato assinado',
            uc: 'UC 41000044',
            usina: 'Aguardando vínculo',
            discount: '20% de desconto',
            charge: { label: 'Primeira cobrança', value: '—', due: 'após a 1ª fatura compensada', state: 'Implantação' },
            savings: 'Contrato assinado em 21/11',
        },
        messages: [
            { from: 'client', text: 'Assinei o contrato semana passada. Quando começa o desconto?', time: 'Dom 19:02' },
            { from: 'bot', text: 'Oi, Beatriz! 😊 Seu contrato está assinado e agora estamos vinculando sua unidade à usina. Os créditos aparecem na fatura da concessionária em 1 a 2 ciclos de leitura.\n\nVocê recebe um aviso por aqui assim que a primeira fatura com desconto chegar. 📩', time: 'Dom 19:02' },
            { from: 'client', text: 'Ah, entendi! Obrigada 🙏', time: 'Dom 19:05' },
        ],
    },
];

// Respostas do robô para o visitante que digitar na conversa aberta.
export function botReply(text) {
    const t = text.toLowerCase();
    if (/^\s*1\b|segunda|via|boleto|pix|pagar/.test(t)) {
        return [
            { from: 'bot', text: 'Claro! Esta é a sua cobrança em aberto. Você pode pagar pelo Pix abaixo ou pelo PDF. 🧾' },
            { from: 'bot', type: 'pix', code: pix, value: 'R$ 289,90' },
        ];
    }
    if (/^\s*2\b|economia|economizei|desconto/.test(t)) {
        return [{ from: 'bot', text: '🌱 Sua economia com a energia solar:\n\n• Este mês: R$ 72,48\n• Nos últimos 12 meses: R$ 870,40\n• Desconto contratado: 20%\n\nO extrato completo está no portal do cliente.' }];
    }
    if (/^\s*3\b|consultor|atendente|humano|falar/.test(t)) {
        return [
            { from: 'bot', text: 'Vou te transferir para o seu consultor. Ele responde por aqui mesmo. ⏳' },
            { from: 'system', text: 'Conversa transferida para o consultor · alerta criado no CRM' },
        ];
    }
    if (/fatura|conta|chegou|quando/.test(t)) {
        return [{ from: 'bot', text: 'Sua próxima fatura da concessionária chega por volta do dia 18. Assim que ela for importada, envio a cobrança com o desconto por aqui. 📩' }];
    }
    if (/obrigad|valeu|ok|blz|beleza/.test(t)) {
        return [{ from: 'bot', text: 'Imagina! Qualquer coisa, é só chamar. 😊' }];
    }
    return [{ from: 'bot', text: 'Posso te ajudar com:\n1️⃣ Segunda via / Pix\n2️⃣ Minha economia\n3️⃣ Falar com meu consultor\n\nÉ só responder com o número. 😉' }];
}
