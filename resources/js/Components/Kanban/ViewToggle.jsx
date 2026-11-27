import { Link } from '@inertiajs/react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { IconLayoutKanban, IconList, IconReceipt2 } from '@tabler/icons-react';

// Alterna entre as visões de um mesmo cadastro, que compartilham o item do menu: quadro e lista e,
// em Cobranças, os boletos/Pix. Com `options`, recebe a lista pronta ({ value, href, icon, label }).
export default function ViewToggle({ value, boardHref, listHref, slipsHref, options: custom }) {
    const sx = { px: 1.5, gap: 0.75, fontWeight: 700, textTransform: 'none' };
    const options = (custom ?? [
        boardHref && { value: 'board', href: boardHref, icon: IconLayoutKanban, label: 'Quadro' },
        listHref && { value: 'list', href: listHref, icon: IconList, label: 'Lista' },
        slipsHref && { value: 'slips', href: slipsHref, icon: IconReceipt2, label: 'Boletos e Pix' },
    ]).filter(Boolean);

    if (options.length < 2) return null;

    return (
        <ToggleButtonGroup size="small" exclusive value={value} aria-label="Modo de visualização" sx={{ bgcolor: 'background.paper' }}>
            {options.map(({ value: key, href, icon: Icon, label }) => (
                <ToggleButton key={key} value={key} component={Link} href={href} preserveState={false} sx={sx}>
                    <Icon size={17} /> {label}
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
}
