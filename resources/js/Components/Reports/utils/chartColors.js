export const chartColors = {
    primary: '#4361EE',
    primaryDark: '#3550D4',
    primaryDarker: '#2A3FAE',
    primaryLight: '#E0E7FF',

    secondary: '#0D9488',
    accent: '#38BDF8',

    black: '#050505',
    graphite: '#111827',

    success: '#16A34A',
    warning: '#D89614',
    error: '#C62828',
    info: '#0284C7',

    grey: '#64748B',
    lightGrey: '#E2E8F0',

    palette: [
        '#4361EE',
        '#0D9488',
        '#38BDF8',
        '#A78BFA',
        '#F59E0B',
        '#F472B6',
        '#64748B',
        '#94A3B8',
    ],
};

export function statusColor(status) {
    const map = {
        paid: chartColors.success,
        open: chartColors.warning,
        waiting_payment: chartColors.warning,
        overdue: chartColors.error,
        cancelled: chartColors.grey,
        failed: chartColors.error,
        approved: chartColors.success,
        pending_review: chartColors.warning,
        rejected: chartColors.error,
        active: chartColors.success,
        inactive: chartColors.grey,
        issued: chartColors.info,
        signed: chartColors.success,
        prospect: chartColors.grey,
        proposta_emitida: chartColors.info,
        contrato_assinado: chartColors.success,
    };

    return map[status] || chartColors.primary;
}
