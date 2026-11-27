// Telas de suporte são compartilhadas por todos os perfis, e cada menu tem seu próprio item.
// Devolve o grupo/submenu a destacar conforme quem está vendo (e se é a tela de abrir chamado).
export default function supportMenu(roleId, creating = false) {
    switch (Number(roleId)) {
    case 1: return { menu: 'suporte', subMenu: 'suporte-tickets' };
    case 2: return { menu: 'suporte', subMenu: 'suporte-geral' };
    case 3: return { menu: 'produtor-suporte', subMenu: creating ? 'produtor-suporte-create' : 'produtor-suporte-index' };
    default: return { menu: 'cliente-suporte', subMenu: creating ? 'cliente-suporte-create' : 'cliente-suporte-index' };
    }
}
