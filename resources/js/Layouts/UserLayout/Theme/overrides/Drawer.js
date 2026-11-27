export default function Drawer(theme) {
    return {
        MuiDrawer: {
            styleOverrides: {
                paper: {
                    borderRight: 0,
                },
                // A cor do menu lateral vale só para os menus (abrem pela esquerda); painéis de
                // detalhe e configuração (pela direita) usam o fundo padrão da Identidade Visual.
                paperAnchorLeft: {
                    backgroundColor: theme.palette.background.sidebar,
                    boxShadow: theme.customShadows.sidebar,
                },
                paperAnchorRight: {
                    backgroundColor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    boxShadow: theme.customShadows?.z24 ?? theme.shadows[16],
                },
            },
        },
    };
}
