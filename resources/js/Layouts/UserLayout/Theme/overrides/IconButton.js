export default function IconButton(theme) {
    return {
        MuiIconButton: {
            styleOverrides: {
                root: {
                    borderRadius: 6,
                    transition: 'all 160ms ease',
                    '&:hover': {
                        transform: 'translateY(-1px)',
                    },
                },
            },
        },
    };
}
