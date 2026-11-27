import { Link } from '@inertiajs/react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { IconLayoutKanban, IconList, IconReceipt2 } from '@tabler/icons-react';

// Alterna entre o quadro (kanban), a lista e, em Cobranças, os boletos/Pix, que compartilham o item do menu.
export default function ViewToggle({ value, boardHref, listHref, slipsHref }) {
    const sx = { px: 1.5, gap: 0.75, fontWeight: 700, textTransform: 'none' };
    const options = [
        { value: 'board', href: boardHref, icon: IconLayoutKanban, label: 'Quadro' },
        { value: 'list', href: listHref, icon: IconList, label: 'Lista' },
        slipsHref && { value: 'slips', href: slipsHref, icon: IconReceipt2, label: 'Boletos e Pix' },
    ].filter(Boolean);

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
