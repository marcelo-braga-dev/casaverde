import { router } from '@inertiajs/react';
import { TableRow } from '@mui/material';

// Cliques em controles dentro da linha (botões, links, caixas de seleção, campos) seguem o próprio controle.
const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [role="checkbox"], [role="menuitem"], .MuiTableCell-paddingCheckbox, [data-row-click-ignore]';

function hasSelectedText() {
    const selection = window.getSelection?.();
    return Boolean(selection && selection.type === 'Range' && selection.toString().trim());
}

// Linha de tabela que abre o registro ao ser clicada, mantendo o botão de ação da linha.
// Com onOpen, o clique chama a função (ex.: abrir um painel lateral) em vez de navegar.
export default function ClickableTableRow({ href, onOpen, children, sx, onClick, onKeyDown, ...props }) {
    if (!href && !onOpen) {
        return <TableRow hover sx={sx} onClick={onClick} onKeyDown={onKeyDown} {...props}>{children}</TableRow>;
    }

    const open = (event) => {
        if (onOpen) {
            onOpen(event);
            return;
        }
        if (event.metaKey || event.ctrlKey || event.button === 1) {
            window.open(href, '_blank', 'noopener');
            return;
        }
        router.visit(href);
    };

    const handleClick = (event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.target.closest(INTERACTIVE) || hasSelectedText()) return;
        open(event);
    };

    const handleAuxClick = (event) => {
        if (onOpen || event.button !== 1 || event.target.closest(INTERACTIVE)) return;
        event.preventDefault();
        open(event);
    };

    const handleKeyDown = (event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.target !== event.currentTarget) return;
        if (event.key === 'Enter') open(event);
    };

    return (
        <TableRow
            hover
            tabIndex={0}
            onClick={handleClick}
            onAuxClick={handleAuxClick}
            onKeyDown={handleKeyDown}
            sx={[
                {
                    cursor: 'pointer',
                    '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
            {...props}
        >
            {children}
        </TableRow>
    );
}
