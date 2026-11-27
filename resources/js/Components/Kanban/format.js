export const formatCurrency = (value) => (value === null || value === undefined
    ? null
    : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));

export const formatKwh = (value) => (value === null || value === undefined
    ? null
    : `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kWh`);

export const initials = (name = '') => name
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((part) => part.length > 2 || /^[A-Z]/.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

export const whatsappUrl = (phone) => {
    const digits = String(phone || '').replace(/\D+/g, '');
    if (digits.length < 10) return null;
    return `https://wa.me/${digits.startsWith('55') ? digits : `55${digits}`}`;
};

export const daysLabel = (days) => {
    if (days === null || days === undefined) return null;
    if (days === 0) return 'Hoje';
    return days === 1 ? '1 dia' : `${days} dias`;
};

export const formatNumber = (value, unit, digits = 0) => (value === null || value === undefined
    ? null
    : `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: digits })}${unit ? ` ${unit}` : ''}`);

export const MONTH_OPTIONS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
    .map((label, index) => ({ value: index + 1, label }));

export const yearOptions = (span = 3) => {
    const current = new Date().getFullYear();
    return Array.from({ length: span + 1 }, (_, index) => ({ value: current - index, label: String(current - index) }));
};

export const formatMoney = (value) => (value === null || value === undefined
    ? null
    : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
