import Layout from "@/Layouts/UserLayout/Layout.jsx";
import { Head, router, useForm, usePage } from "@inertiajs/react";
import { getStatusLabel } from "@/Utils/statusLabels.js";
import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControlLabel,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    Tab,
    LinearProgress,
    Tooltip,
} from "@mui/material";
import SearchableSelect from "@/Components/Form/SearchableSelect.jsx";
import Grid from "@mui/material/Grid2";
import TabContext from "@mui/lab/TabContext";
import TabList from "@mui/lab/TabList";
import TabPanel from "@mui/lab/TabPanel";
import {
    IconAlertTriangle,
    IconCalculator,
    IconCheck,
    IconCircleCheck,
    IconDeviceFloppy,
    IconExternalLink,
    IconFileInvoice,
    IconInfoCircle,
    IconListCheck,
    IconPencil,
    IconReceipt,
    IconTrash,
    IconWallet,
    IconX,
} from "@tabler/icons-react";
import onlyDigits from "@/Utils/onlyDigits";
import useBrandName from '@/Hooks/useBrandName';

/* ─── helpers ─────────────────────────────────────────────────────────── */
const isInvalid = (v) => v === null || v === undefined || String(v).trim() === "" || v === "-";

const parseBrazilianNumber = (value) => {
    if (value === null || value === undefined || value === "") return NaN;
    if (typeof value === "number") return value;
    let n = String(value).replace("R$", "").replace(/\s/g, "").trim();
    const hasComma = n.includes(","), hasDot = n.includes(".");
    if (hasComma && hasDot) n = n.replace(/\./g, "").replace(",", ".");
    else if (hasComma) n = n.replace(",", ".");
    return Number(n);
};
const isInvalidNumber = (v) => { if (isInvalid(v)) return true; const n = parseBrazilianNumber(v); return Number.isNaN(n) || n <= 0; };
const isInvalidField = ({ value, validation = "text" }) => validation === "money" || validation === "positive" ? isInvalidNumber(value) : isInvalid(value);
const normalizeNumberForCompare = (v) => { const n = parseBrazilianNumber(v); return Number.isNaN(n) ? "" : n.toFixed(2); };
const normalizeDecimalTyping = (v) => String(v).replace(/[^\d.,]/g, "").replace(/(,.*),/g, "$1").replace(/(\..*)\./g, "$1");
const inputDecimalValue = (v) => { const n = parseBrazilianNumber(v); return (Number.isNaN(n) || n <= 0) ? "" : String(v); };
const formatMoney = (v) => { if (isInvalid(v)) return ""; const n = parseBrazilianNumber(v); if (Number.isNaN(n)) return v; return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
const formatNumber = (v) => { if (isInvalid(v)) return ""; const n = parseBrazilianNumber(v); if (Number.isNaN(n)) return v; return n.toLocaleString("pt-BR"); };
const abs = (v) => { if (isInvalid(v)) return v; const n = parseBrazilianNumber(v); return Number.isNaN(n) ? v : Math.abs(n); };
const formatDate = (v) => {
    if (isInvalid(v)) return "";
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split("-"); return `${d}/${m}/${y}`; }
    const dt = new Date(v);
    return Number.isNaN(dt.getTime()) ? v : dt.toLocaleDateString("pt-BR");
};
const toInputDate = (v) => {
    if (isInvalid(v)) return "";
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dt = new Date(v);
    return Number.isNaN(dt.getTime()) ? v : dt.toISOString().slice(0, 10);
};

/* ─── sub-components ──────────────────────────────────────────────────── */
const SectionHeader = ({ icon, label, gradient }) => (
    <Stack direction="row" alignItems="center" spacing={1.5} mb={2}>
        <Box sx={{ width: 36, height: 36, borderRadius: 1.5, background: gradient, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {icon}
        </Box>
        <Typography variant="h6" fontWeight={950} letterSpacing="-0.02em">{label}</Typography>
        <Divider sx={{ flex: 1 }} />
    </Stack>
);

const InfoRow = ({ label, children }) => (
    <Stack direction="row" justifyContent="space-between" alignItems="center" py={0.8} sx={{ borderBottom: "1px solid", borderColor: "divider", "&:last-child": { border: 0 } }}>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Box sx={{ textAlign: "right", maxWidth: "60%" }}>{typeof children === "string" || typeof children === "number" ? <Typography variant="body2" fontWeight={700}>{children || "—"}</Typography> : children}</Box>
    </Stack>
);

const ExtractedField = ({ label, value, validation = "text" }) => {
    const invalid = isInvalidField({ value, validation });
    return (
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 1.5, height: "100%", borderRadius: 2, borderColor: invalid ? "error.main" : "divider", bgcolor: invalid ? "rgba(239,68,68,0.04)" : "transparent", transition: "all .2s" }}>
                <Typography variant="caption" color={invalid ? "error.main" : "text.secondary"} fontWeight={600}>{label}</Typography>
                <Typography fontWeight={700} color={invalid ? "error.main" : "text.primary"} sx={{ mt: 0.25, fontSize: "0.9rem", wordBreak: "break-word" }}>
                    {invalid ? <Stack direction="row" alignItems="center" spacing={0.5}><IconX size={14} /><span>Inválido</span></Stack> : (value || "—")}
                </Typography>
            </Paper>
        </Grid>
    );
};

const BreakdownTable = ({ title, description, items, kwhTotal, amountTotal, showKwh = true, showAmount = true }) => (
    <Box sx={{ mb: 2.5 }}>
        <Typography variant="body2" fontWeight={800} sx={{ mb: 0.25 }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>{description}</Typography>
        {items.length > 0 ? (
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Linha da fatura</TableCell>
                            {showKwh && <TableCell sx={{ fontWeight: 700 }} align="right">Quantidade (kWh)</TableCell>}
                            {showAmount && <TableCell sx={{ fontWeight: 700 }} align="right">Valor</TableCell>}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {items.map((item, index) => (
                            <TableRow key={`${item.descricao}-${index}`}>
                                <TableCell>{item.descricao || "—"}</TableCell>
                                {showKwh && <TableCell align="right">{formatNumber(abs(item.quantidade)) ? `${formatNumber(abs(item.quantidade))} kWh` : "—"}</TableCell>}
                                {showAmount && <TableCell align="right">{formatMoney(abs(item.valor)) || "—"}</TableCell>}
                            </TableRow>
                        ))}
                        <TableRow sx={{ bgcolor: "rgba(139,92,246,0.06)" }}>
                            <TableCell sx={{ fontWeight: 800 }}>Total</TableCell>
                            {showKwh && <TableCell align="right" sx={{ fontWeight: 800 }}>{formatNumber(abs(kwhTotal)) ? `${formatNumber(abs(kwhTotal))} kWh` : "—"}</TableCell>}
                            {showAmount && <TableCell align="right" sx={{ fontWeight: 800 }}>{formatMoney(abs(amountTotal)) || "—"}</TableCell>}
                        </TableRow>
                    </TableBody>
                </Table>
            </TableContainer>
        ) : (
            <Typography variant="body2" color="text.secondary">Nenhuma linha da fatura corresponde a este cálculo.</Typography>
        )}
    </Box>
);

/* ─── Page ────────────────────────────────────────────────────────────── */
const Page = ({ bill, activeCharge = null, suggestedUsinaId, energyBreakdown, usinas = [], consumerUnits = [] }) => {
    const brandName = useBrandName();
    const { flash } = usePage().props;
    const [tab, setTab] = useState("dados");
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [injectedValuesConfirmed, setInjectedValuesConfirmed] = useState(false);
    const { delete: destroyBill, processing: deleting } = useForm({});

    useEffect(() => { setInjectedValuesConfirmed(bill.review_status === "approved"); }, [bill.id]);

    const initialData = useMemo(() => ({
        consumer_unit_id: bill.consumer_unit_id ?? "",
        usina_id: bill.usina_id ?? suggestedUsinaId ?? "",
        concessionaria_id: bill.concessionaria_id ?? bill.concessionaria?.id ?? "",
        review_notes: bill.review_notes ?? "",
        nome: bill.nome ?? bill.extracted_payload?.nome ?? "",
        unidade_consumidora: bill.unidade_consumidora ?? bill.extracted_payload?.unidade_consumidora ?? "",
        numero_instalacao: bill.numero_instalacao ?? bill.extracted_payload?.numero_instalacao ?? "",
        reference_label: bill.reference_label ?? bill.extracted_payload?.reference_label ?? "",
        reference_month: bill.reference_month ?? bill.extracted_payload?.reference_month ?? "",
        reference_year: bill.reference_year ?? bill.extracted_payload?.reference_year ?? "",
        vencimento: toInputDate(bill.vencimento ?? bill.extracted_payload?.vencimento),
        valor_total: inputDecimalValue(bill.valor_total ?? bill.extracted_payload?.valor_total),
        consumo_kwh: inputDecimalValue(bill.consumo_kwh ?? bill.extracted_payload?.consumo_kwh),
        injected_energy_kwh: inputDecimalValue(abs(bill.injected_energy_kwh)),
        injected_energy_amount: inputDecimalValue(abs(bill.injected_energy_amount)),
        injected_consumption_kwh: inputDecimalValue(abs(bill.injected_consumption_kwh)),
        injected_consumption_amount: inputDecimalValue(abs(bill.injected_consumption_amount)),
        injected_consumption_discount_percent: isInvalid(bill.injected_consumption_discount_percent) ? "" : String(bill.injected_consumption_discount_percent),
    }), [bill, suggestedUsinaId]);

    const { data, setData, put, processing, errors, setError, clearErrors } = useForm(initialData);
    const [savedData, setSavedData] = useState(initialData);

    useEffect(() => { setSavedData(initialData); setData(initialData); }, [initialData]);

    const requiredFields = [
        { label: "Nome do titular", value: data.nome, validation: "text" },
        { label: "Unidade Consumidora", value: data.unidade_consumidora, validation: "positive" },
        { label: "Número da instalação", value: data.numero_instalacao, validation: "text" },
        { label: "Referência / Mês-Ano", value: data.reference_label, validation: "text" },
        { label: "Vencimento", value: formatDate(data.vencimento), validation: "text" },
        { label: "Valor total / Valor cobrado", value: formatMoney(data.valor_total), validation: "money" },
        { label: "Consumo kWh", value: formatNumber(data.consumo_kwh), validation: "positive" },
        { label: "Concessionária", value: bill.concessionaria?.nome, validation: "text" },
        { label: "PDF", value: bill.pdf_original_name, validation: "text" },
        { label: "Origem da importação", value: bill.import_source, validation: "text" },
    ];

    const invalidFields = requiredFields.filter((f) => isInvalidField(f));
    const pendingIssues = (bill.issues ?? []).filter((i) => !i.is_resolved);

    const decimalFields = ["valor_total", "consumo_kwh", "injected_energy_kwh", "injected_energy_amount", "injected_consumption_kwh", "injected_consumption_amount", "injected_consumption_discount_percent"];

    const hasUnsavedChanges = Object.keys(savedData).some((key) => {
        if (decimalFields.includes(key)) return normalizeNumberForCompare(savedData[key]) !== normalizeNumberForCompare(data[key]);
        return String(savedData[key] ?? "") !== String(data[key] ?? "");
    });

    const hasInjectedData = [bill.injected_energy_kwh, bill.injected_energy_amount, bill.injected_consumption_kwh, bill.injected_consumption_amount]
        .some((v) => v !== null && v !== undefined);
    const injectedConfirmed = !hasInjectedData || injectedValuesConfirmed;

    const differsFromBreakdown = (billValue, breakdownValue) => {
        const a = Math.abs(parseBrazilianNumber(billValue) || 0);
        const b = Math.abs(parseBrazilianNumber(breakdownValue) || 0);
        return Math.abs(a - b) > 0.01;
    };
    const injectedEnergyIsManual = differsFromBreakdown(bill.injected_energy_kwh, energyBreakdown.injected_energy.kwh_total)
        || differsFromBreakdown(bill.injected_energy_amount, energyBreakdown.injected_energy.amount_total);
    const injectedConsumptionIsManual = differsFromBreakdown(bill.injected_consumption_kwh, energyBreakdown.injected_consumption.kwh_total)
        || differsFromBreakdown(bill.injected_consumption_amount, energyBreakdown.injected_consumption.amount_total);

    const canApprove = bill.review_status !== "approved" && invalidFields.length === 0 && !hasUnsavedChanges && injectedConfirmed && !processing;

    const submit = (e) => {
        e.preventDefault();
        if (isInvalidNumber(data.valor_total)) {
            setError("valor_total", "Informe um valor total válido maior que zero.");
            return;
        }
        clearErrors("valor_total");
        put(route("consultor.cliente.faturas.update", bill.id), { preserveScroll: true, onSuccess: () => setSavedData({ ...data }) });
    };

    const todayIso = new Date().toISOString().slice(0, 10);
    const billPastDue = bill.review_status !== "approved" && toInputDate(bill.vencimento) !== "" && toInputDate(bill.vencimento) < todayIso;
    const [chargeDueDate, setChargeDueDate] = useState("");
    const approve = () => {
        if (!canApprove) return;
        router.post(route("consultor.cliente.faturas.approve", bill.id), { charge_due_date: chargeDueDate || null }, { preserveScroll: true });
    };
    const resolveIssue = (issueId) => router.post(route("consultor.cliente.faturas.issues.resolve", issueId), {}, { preserveScroll: true });
    const confirmDelete = () => destroyBill(route("consultor.cliente.faturas.destroy", bill.id), { onSuccess: () => setDeleteOpen(false) });
    const clearInvalidDecimalOnFocus = (field) => { if (isInvalidNumber(data[field])) setData(field, ""); };
    const formatDecimalOnBlur = (field) => { const n = parseBrazilianNumber(data[field]); if (!Number.isNaN(n) && n > 0) setData(field, n.toFixed(2)); };

    const reviewStatusColor = bill.review_status === "approved" ? "success" : bill.review_status === "pending_review" ? "warning" : "default";
    const parserStatusColor = bill.parser_status === "success" ? "success" : bill.parser_status === "error" ? "error" : "default";

    return (
        <Layout titlePage={`Fatura de Concessionária #${bill.id}`} menu="financeiro" subMenu="financeiro-faturas" backPage>
            <Head title={`Fatura de Concessionária #${bill.id}`} />

            {/* ── Hero Card ──────────────────────────────────────────── */}
            <Card sx={{ mb: 3, borderRadius: "var(--cv-radius-xl)", border: "1px solid var(--cv-border-soft)", boxShadow: "var(--cv-shadow-md)", overflow: "hidden" }}>
                <Box sx={{ background: "linear-gradient(135deg,#f59e0b22,#d9770622)", p: { xs: 2.5, md: 3 } }}>
                    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "center" }} justifyContent="space-between" spacing={2}>
                        <Stack direction="row" alignItems="center" spacing={2}>
                            <Box sx={{ width: 52, height: 52, borderRadius: 2, background: "linear-gradient(135deg,#f59e0b,#d97706)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                <IconFileInvoice size={26} color="#fff" />
                            </Box>
                            <Box>
                                <Typography variant="h5" fontWeight={900} letterSpacing="-0.03em">Fatura de Concessionária #{bill.id}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {bill.client_profile?.nome || bill.client_profile?.razao_social || "Cliente não vinculado"} · {bill.reference_label || `${bill.reference_month}/${bill.reference_year}` || "Referência não definida"}
                                </Typography>
                            </Box>
                        </Stack>
                        <Stack direction="row" spacing={1} flexWrap="wrap">
                            <Chip label={getStatusLabel(bill.review_status)} color={reviewStatusColor} size="small" sx={{ fontWeight: 700 }} />
                            <Chip label={`Extração de Dados: ${getStatusLabel(bill.parser_status)}`} color={parserStatusColor} size="small" variant="outlined" />
                        </Stack>
                    </Stack>

                    {/* progress bar: fields complete */}
                    <Box sx={{ mt: 2 }}>
                        <Stack direction="row" justifyContent="space-between" mb={0.5}>
                            <Typography variant="caption" color="text.secondary" fontWeight={600}>Completude dos dados</Typography>
                            <Typography variant="caption" fontWeight={700} color={invalidFields.length === 0 ? "success.main" : "warning.main"}>
                                {requiredFields.length - invalidFields.length}/{requiredFields.length} campos válidos
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={((requiredFields.length - invalidFields.length) / requiredFields.length) * 100}
                            color={invalidFields.length === 0 ? "success" : "warning"}
                            sx={{ height: 6, borderRadius: 3 }}
                        />
                    </Box>
                </Box>
            </Card>

            {/* ── Alerts ────────────────────────────────────────────── */}
            <Stack spacing={1} mb={3}>
                {flash?.error && <Alert severity="error" sx={{ borderRadius: 2 }}>{flash.error}</Alert>}
                {flash?.success && <Alert severity="success" sx={{ borderRadius: 2 }}>{flash.success}</Alert>}
                {flash?.warning && <Alert severity="warning" sx={{ borderRadius: 2 }}>{flash.warning}</Alert>}
                {errors.charge_due_date && <Alert severity="error" sx={{ borderRadius: 2 }}>{errors.charge_due_date}</Alert>}
                {invalidFields.length > 0 ? (
                    <Alert severity="warning" icon={<IconAlertTriangle size={18} />} sx={{ borderRadius: 2 }}>
                        <strong>{invalidFields.length} campo(s) inválido(s):</strong> {invalidFields.map(f => f.label).join(", ")}. Corrija antes de aprovar.
                    </Alert>
                ) : (
                    <Alert severity="success" sx={{ borderRadius: 2 }}>Todos os dados obrigatórios estão preenchidos e válidos.</Alert>
                )}
                {hasUnsavedChanges && (
                    <Alert severity="info" sx={{ borderRadius: 2 }}>Você possui alterações não salvas. Salve antes de aprovar a fatura de concessionária.</Alert>
                )}
                {hasInjectedData && !injectedValuesConfirmed && (
                    <Alert severity="warning" icon={<IconAlertTriangle size={18} />} sx={{ borderRadius: 2 }}>
                        Confirme os valores de energia injetada (aba "Dados") antes de aprovar a fatura.
                    </Alert>
                )}
                {pendingIssues.length > 0 && (
                    <Alert severity="error" sx={{ borderRadius: 2 }}>
                        <strong>{pendingIssues.length} pendência(s) não resolvida(s)</strong> precisam de atenção.
                    </Alert>
                )}
            </Stack>

            {/* ── Stats Row ─────────────────────────────────────────── */}
            <Grid container spacing={2} mb={3}>
                {[
                    { label: "Valor Total", value: formatMoney(data.valor_total) || "—", color: "#f59e0b" },
                    { label: "Consumo kWh", value: formatNumber(data.consumo_kwh) ? `${formatNumber(data.consumo_kwh)} kWh` : "—", color: "#10b981" },
                    { label: "Vencimento", value: formatDate(data.vencimento) || "—", color: "#3b82f6" },
                    { label: "Pendências", value: pendingIssues.length === 0 ? "Nenhuma" : `${pendingIssues.length} aberta(s)`, color: pendingIssues.length > 0 ? "#ef4444" : "#64748b" },
                ].map((s) => (
                    <Grid key={s.label} size={{ xs: 6, md: 3 }}>
                        <Card sx={{ borderRadius: "var(--cv-radius-xl)", border: "1px solid var(--cv-border-soft)", boxShadow: "var(--cv-shadow-md)", p: 2, textAlign: "center" }}>
                            <Typography variant="h6" fontWeight={900} color={s.color}>{s.value}</Typography>
                            <Typography variant="caption" color="text.secondary" fontWeight={600}>{s.label}</Typography>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            {/* ── Main Content ──────────────────────────────────────── */}
            <Grid container spacing={3}>
                {/* LEFT COLUMN */}
                <Grid size={{ xs: 12, md: 7 }}>
                    <Card sx={{ borderRadius: "var(--cv-radius-xl)", border: "1px solid var(--cv-border-soft)", boxShadow: "var(--cv-shadow-md)" }}>
                        <Box sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
                            <TabContext value={tab}>
                                <Box sx={{ px: 2 }}>
                                    <TabList onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
                                        <Tab icon={<IconInfoCircle size={16} />} iconPosition="start" label="Dados" value="dados" />
                                        <Tab icon={<IconPencil size={16} />} iconPosition="start" label={`Edição Manual${hasUnsavedChanges ? " *" : ""}`} value="edicao" />
                                        <Tab
                                            icon={pendingIssues.length > 0 ? <IconAlertTriangle size={16} /> : <IconListCheck size={16} />}
                                            iconPosition="start"
                                            label={`Pendências (${bill.issues?.length ?? 0})`}
                                            value="pendencias"
                                        />
                                    </TabList>
                                </Box>

                                {/* TAB: Dados extraídos */}
                                <TabPanel value="dados" sx={{ p: 2.5 }}>
                                    <SectionHeader icon={<IconFileInvoice size={18} color="#fff" />} label="Campos Extraídos do PDF" gradient="var(--cv-gradient-primary)" />
                                    <Grid container spacing={1.5}>
                                        {requiredFields.map((field) => (
                                            <ExtractedField key={field.label} label={field.label} value={field.value} validation={field.validation} />
                                        ))}
                                    </Grid>

                                    <Divider sx={{ my: 3 }} />

                                    <SectionHeader icon={<IconCalculator size={18} color="#fff" />} label="Cálculos de Energia Injetada" gradient="var(--cv-gradient-primary)" />
                                    <Grid container spacing={1.5} mb={2}>
                                        <Grid size={{ xs: 12, sm: 6 }}>
                                            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, height: "100%" }}>
                                                <Typography variant="caption" color="text.secondary" fontWeight={600}>Energia Injetada</Typography>
                                                <Typography fontWeight={800} sx={{ mt: 0.25, fontSize: "0.95rem" }}>
                                                    {formatNumber(abs(bill.injected_energy_kwh)) ? `${formatNumber(abs(bill.injected_energy_kwh))} kWh` : "—"}
                                                </Typography>
                                            </Paper>
                                        </Grid>
                                        <Grid size={{ xs: 12, sm: 6 }}>
                                            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, height: "100%" }}>
                                                <Typography variant="caption" color="text.secondary" fontWeight={600}>Consumo Injetado</Typography>
                                                <Typography fontWeight={800} sx={{ mt: 0.25, fontSize: "0.95rem" }}>
                                                    {formatMoney(abs(bill.injected_consumption_amount)) || "—"}
                                                </Typography>
                                            </Paper>
                                        </Grid>
                                    </Grid>
                                    {injectedEnergyIsManual ? (
                                        <Alert severity="info" icon={<IconPencil size={18} />} sx={{ borderRadius: 2, mb: 2.5 }}>
                                            <strong>Energia Injetada</strong> foi inserida manualmente — não corresponde mais ao cálculo automático das linhas do PDF.
                                        </Alert>
                                    ) : (
                                        <BreakdownTable
                                            title="Como chegamos em Energia Injetada"
                                            description='Soma das linhas da fatura cuja descrição começa com "ENERGIA INJ. OUC MPT TE".'
                                            items={energyBreakdown.injected_energy.items}
                                            kwhTotal={energyBreakdown.injected_energy.kwh_total}
                                            amountTotal={energyBreakdown.injected_energy.amount_total}
                                            showAmount={false}
                                        />
                                    )}
                                    {injectedConsumptionIsManual ? (
                                        <Alert severity="info" icon={<IconPencil size={18} />} sx={{ borderRadius: 2, mb: 2.5 }}>
                                            <strong>Consumo Injetado</strong> foi inserido manualmente — não corresponde mais ao cálculo automático das linhas do PDF.
                                        </Alert>
                                    ) : (
                                        <BreakdownTable
                                            title="Como chegamos em Consumo Injetado"
                                            description='Soma das linhas da fatura cuja descrição começa com "ENERGIA INJ. OUC MPT TE", "ENERGIA INJ. OUC MPT TUS" ou "ENERGIA INJ. BAND.".'
                                            items={energyBreakdown.injected_consumption.items}
                                            kwhTotal={energyBreakdown.injected_consumption.kwh_total}
                                            amountTotal={energyBreakdown.injected_consumption.amount_total}
                                            showKwh={false}
                                        />
                                    )}

                                    <Box sx={{ mb: 1 }}>
                                        <Typography variant="body2" fontWeight={800} sx={{ mb: 0.25 }}>Como chegamos no Desconto sobre consumo injetado</Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
                                            Valor do Consumo Injetado multiplicado pela margem de desconto ativa do cliente no momento da extração da fatura.
                                        </Typography>
                                        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                            <Stack direction="row" alignItems="center" justifyContent="center" spacing={1.5} flexWrap="wrap">
                                                <Typography fontWeight={700}>{formatMoney(abs(energyBreakdown.discount.base_amount)) || "—"}</Typography>
                                                <Typography color="text.secondary">×</Typography>
                                                <Typography fontWeight={700}>{formatNumber(energyBreakdown.discount.percent)}%</Typography>
                                                <Typography color="text.secondary">=</Typography>
                                                <Typography fontWeight={800} color="error.main">{formatMoney(abs(energyBreakdown.discount.amount)) || "—"}</Typography>
                                            </Stack>
                                        </Paper>
                                    </Box>

                                    <Box sx={{ mb: 1 }}>
                                        <Typography variant="body2" fontWeight={800} sx={{ mb: 0.25 }}>Como chegamos no Valor da Fatura ao Cliente</Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
                                            A margem de desconto é a <strong>comissão da {brandName}</strong> e é sempre <strong>subtraída</strong> do Consumo Injetado — nunca somada — para chegar no valor cobrado do cliente.
                                        </Typography>
                                        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                            <Stack direction="row" alignItems="center" justifyContent="center" spacing={1.5} flexWrap="wrap" sx={{ mb: 1.5 }}>
                                                <Typography fontWeight={700}>{formatMoney(abs(energyBreakdown.discount.base_amount)) || "—"}</Typography>
                                                <Typography color="error.main" fontWeight={700}>−</Typography>
                                                <Typography fontWeight={700} color="error.main">{formatMoney(abs(energyBreakdown.discount.amount)) || "—"}</Typography>
                                                <Typography color="text.secondary">=</Typography>
                                                <Typography fontWeight={800} color="success.main">{formatMoney(energyBreakdown.discount.final_amount) || "—"}</Typography>
                                            </Stack>
                                            <Divider sx={{ mb: 1 }} />
                                            <InfoRow label="Consumo Injetado (total)">
                                                {formatMoney(abs(energyBreakdown.discount.base_amount)) || "—"}
                                            </InfoRow>
                                            <InfoRow label={`Valor do Desconto (${formatNumber(energyBreakdown.discount.percent)}%)`}>
                                                <Typography variant="body2" fontWeight={700} color="error.main">
                                                    − {formatMoney(abs(energyBreakdown.discount.amount)) || "—"}
                                                </Typography>
                                            </InfoRow>
                                            <InfoRow label="Valor da Fatura ao Cliente">
                                                <Typography variant="body2" fontWeight={800} color="success.main">
                                                    {formatMoney(energyBreakdown.discount.final_amount) || "—"}
                                                </Typography>
                                            </InfoRow>
                                        </Paper>
                                    </Box>

                                    {hasInjectedData && (
                                        <Paper
                                            elevation={0}
                                            onClick={() => setInjectedValuesConfirmed((prev) => !prev)}
                                            sx={{
                                                mt: 2,
                                                p: 2,
                                                borderRadius: 3,
                                                cursor: "pointer",
                                                userSelect: "none",
                                                border: "2px solid",
                                                borderColor: injectedValuesConfirmed ? "success.main" : "warning.main",
                                                bgcolor: injectedValuesConfirmed ? "rgba(16,185,129,0.08)" : "rgba(245,158,11,0.10)",
                                                boxShadow: injectedValuesConfirmed
                                                    ? "0 0 0 4px rgba(16,185,129,0.12)"
                                                    : "0 0 0 4px rgba(245,158,11,0.16)",
                                                transition: "all .2s",
                                                "&:hover": { boxShadow: injectedValuesConfirmed ? "0 0 0 6px rgba(16,185,129,0.16)" : "0 0 0 6px rgba(245,158,11,0.22)" },
                                            }}
                                        >
                                            <Stack direction="row" alignItems="center" spacing={1.5}>
                                                <Box sx={{
                                                    width: 40, height: 40, borderRadius: "50%", flexShrink: 0,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    bgcolor: injectedValuesConfirmed ? "success.main" : "warning.main",
                                                    color: "#fff",
                                                }}>
                                                    {injectedValuesConfirmed ? <IconCircleCheck size={22} /> : <IconAlertTriangle size={22} />}
                                                </Box>
                                                <FormControlLabel
                                                    sx={{ m: 0, flex: 1 }}
                                                    onClick={(e) => e.stopPropagation()}
                                                    control={
                                                        <Checkbox
                                                            checked={injectedValuesConfirmed}
                                                            onChange={(e) => setInjectedValuesConfirmed(e.target.checked)}
                                                            color={injectedValuesConfirmed ? "success" : "warning"}
                                                            size="medium"
                                                            sx={{ p: 1 }}
                                                        />
                                                    }
                                                    label={
                                                        <Box>
                                                            <Typography variant="body1" fontWeight={900} color={injectedValuesConfirmed ? "success.dark" : "warning.dark"}>
                                                                {injectedValuesConfirmed ? "Valores confirmados" : "Confirmação obrigatória"}
                                                            </Typography>
                                                            <Typography variant="body2" color="text.secondary" fontWeight={600}>
                                                                Confirmo que os valores de energia injetada acima estão corretos
                                                            </Typography>
                                                        </Box>
                                                    }
                                                />
                                            </Stack>
                                        </Paper>
                                    )}

                                    <Divider sx={{ my: 3 }} />

                                    <SectionHeader icon={<IconReceipt size={18} color="#fff" />} label="Vínculo e Metadados" gradient="var(--cv-gradient-primary)" />
                                    <Stack spacing={0}>
                                        <InfoRow label="Cliente">{bill.client_profile?.nome || bill.client_profile?.razao_social || "—"}</InfoRow>
                                        <InfoRow label="Unidade Consumidora">
                                            {bill.consumer_unit?.display_label || bill.consumer_unit?.uc_code || (
                                                <Typography variant="body2" fontWeight={700} color="error.main">Não vinculada</Typography>
                                            )}
                                        </InfoRow>
                                        <InfoRow label="Usina vinculada">{bill.usina?.uc || "—"}</InfoRow>
                                        <InfoRow label="Extração de Dados">
                                            <Chip label={getStatusLabel(bill.parser_status)} color={parserStatusColor} size="small" />
                                        </InfoRow>
                                        <InfoRow label="Criado por">{bill.created_by?.name || "—"}</InfoRow>
                                        <InfoRow label="Revisado por">{bill.reviewed_by?.name || "—"}</InfoRow>
                                        <InfoRow label="Arquivo PDF">{bill.pdf_original_name || "—"}</InfoRow>
                                    </Stack>

                                    <Divider sx={{ my: 2.5 }} />
                                    {billPastDue && (
                                        <Alert severity="warning" sx={{ mb: 2 }}>
                                            O vencimento desta fatura já passou. Informe o vencimento da cobrança para ela já nascer aberta;
                                            sem data, a cobrança fica em rascunho.
                                            <TextField
                                                type="date"
                                                size="small"
                                                label="Vencimento da cobrança"
                                                value={chargeDueDate}
                                                onChange={(e) => setChargeDueDate(e.target.value)}
                                                InputLabelProps={{ shrink: true }}
                                                inputProps={{ min: todayIso }}
                                                sx={{ display: "block", mt: 1.5, bgcolor: "background.paper" }}
                                            />
                                        </Alert>
                                    )}
                                    <Stack direction="row" spacing={1.5} flexWrap="wrap">
                                        {bill.review_status !== "approved" && (
                                            <Tooltip title={!canApprove ? (!injectedConfirmed ? "Confirme os valores de energia injetada antes de aprovar" : "Corrija os campos inválidos e salve antes de aprovar") : ""}>
                                                <span>
                                                    <Button color="success" variant="contained" startIcon={<IconCircleCheck size={18} />} onClick={approve} disabled={!canApprove} sx={{ fontWeight: 700 }}>
                                                        Aprovar Fatura de Concessionária
                                                    </Button>
                                                </span>
                                            </Tooltip>
                                        )}
                                        {bill.charge_waived_at && !activeCharge && (
                                            <Alert severity="info" sx={{ borderRadius: 2, width: "100%" }}>
                                                Esta fatura foi marcada para não ser cobrada. Gerar a cobrança desfaz essa marcação.
                                            </Alert>
                                        )}
                                        {bill.review_status === "approved" && !activeCharge && (
                                            <Button variant="contained" startIcon={<IconWallet size={18} />} color="warning" onClick={() => router.post(route("admin.financeiro.cobrancas.generate-from-bill", bill.id))} sx={{ fontWeight: 700 }}>
                                                Gerar Cobrança
                                            </Button>
                                        )}
                                        {activeCharge && (
                                            <Button variant="contained" startIcon={<IconWallet size={18} />} href={route("admin.financeiro.cobrancas.show", activeCharge.id)} sx={{ fontWeight: 700 }}>
                                                Ver cobrança #{activeCharge.id}
                                            </Button>
                                        )}
                                        <Button href={route("consultor.cliente.faturas.pdf", bill.id)} target="_blank" variant="outlined" startIcon={<IconExternalLink size={18} />}>
                                            Abrir PDF
                                        </Button>
                                        <Button color="error" variant="outlined" startIcon={<IconTrash size={18} />} onClick={() => setDeleteOpen(true)} sx={{ fontWeight: 700, ml: "auto" }}>
                                            Excluir Fatura de Concessionária
                                        </Button>
                                    </Stack>
                                </TabPanel>

                                {/* TAB: Edição Manual */}
                                <TabPanel value="edicao" sx={{ p: 2.5 }}>
                                    <SectionHeader icon={<IconPencil size={18} color="#fff" />} label="Correção Manual dos Dados" gradient="var(--cv-gradient-primary)" />
                                    {activeCharge && (
                                        <Alert severity="info" sx={{ borderRadius: 2, mb: 2 }}>
                                            Esta fatura já gerou a cobrança #{activeCharge.id}. Para corrigir os dados, cancele a cobrança escolhendo “Cancelar para corrigir a fatura”; depois de salvar a correção, use “Gerar Cobrança”.
                                        </Alert>
                                    )}
                                    <form onSubmit={submit}>
                                        <Stack spacing={2}>
                                            <TextField fullWidth label="Nome do titular" value={data.nome} error={Boolean(errors.nome)} helperText={errors.nome} onChange={(e) => setData("nome", e.target.value)} size="small" />
                                            <Grid container spacing={1.5}>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Unidade Consumidora" value={data.unidade_consumidora} error={Boolean(errors.unidade_consumidora)} helperText={errors.unidade_consumidora} onChange={(e) => setData("unidade_consumidora", onlyDigits(e.target.value))} size="small" slotProps={{ htmlInput: { inputMode: "numeric" } }} />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Número da instalação" value={data.numero_instalacao} error={Boolean(errors.numero_instalacao)} helperText={errors.numero_instalacao} onChange={(e) => setData("numero_instalacao", e.target.value)} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Referência / Mês-Ano" value={data.reference_label} error={Boolean(errors.reference_label)} helperText={errors.reference_label} onChange={(e) => setData("reference_label", e.target.value)} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth type="date" label="Vencimento" value={data.vencimento} error={Boolean(errors.vencimento)} helperText={errors.vencimento} InputLabelProps={{ shrink: true }} onChange={(e) => setData("vencimento", e.target.value)} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Valor total" value={data.valor_total} error={Boolean(errors.valor_total)} helperText={errors.valor_total || "Ex: 50415.00"} onFocus={() => clearInvalidDecimalOnFocus("valor_total")} onBlur={() => formatDecimalOnBlur("valor_total")} onChange={(e) => setData("valor_total", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Consumo kWh" value={data.consumo_kwh} error={Boolean(errors.consumo_kwh)} helperText={errors.consumo_kwh || "Ex: 100 ou 100.50"} onFocus={() => clearInvalidDecimalOnFocus("consumo_kwh")} onBlur={() => formatDecimalOnBlur("consumo_kwh")} onChange={(e) => setData("consumo_kwh", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                            </Grid>

                                            <Divider />

                                            <Typography variant="body2" fontWeight={800}>Energia Injetada e Consumo Injetado</Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                Ajuste manualmente se o cálculo automático a partir das linhas do PDF não refletir a fatura corretamente.
                                            </Typography>
                                            <Grid container spacing={1.5}>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Energia Injetada (kWh)" value={data.injected_energy_kwh} error={Boolean(errors.injected_energy_kwh)} helperText={errors.injected_energy_kwh || "Ex: 2034 ou 2034.50"} onFocus={() => clearInvalidDecimalOnFocus("injected_energy_kwh")} onBlur={() => formatDecimalOnBlur("injected_energy_kwh")} onChange={(e) => setData("injected_energy_kwh", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Energia Injetada (R$)" value={data.injected_energy_amount} error={Boolean(errors.injected_energy_amount)} helperText={errors.injected_energy_amount || "Ex: 560.86"} onFocus={() => clearInvalidDecimalOnFocus("injected_energy_amount")} onBlur={() => formatDecimalOnBlur("injected_energy_amount")} onChange={(e) => setData("injected_energy_amount", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Consumo Injetado (kWh)" value={data.injected_consumption_kwh} error={Boolean(errors.injected_consumption_kwh)} helperText={errors.injected_consumption_kwh || "Ex: 5031 ou 5031.74"} onFocus={() => clearInvalidDecimalOnFocus("injected_consumption_kwh")} onBlur={() => formatDecimalOnBlur("injected_consumption_kwh")} onChange={(e) => setData("injected_consumption_kwh", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField fullWidth label="Consumo Injetado (R$)" value={data.injected_consumption_amount} error={Boolean(errors.injected_consumption_amount)} helperText={errors.injected_consumption_amount || "Ex: 1147.91"} onFocus={() => clearInvalidDecimalOnFocus("injected_consumption_amount")} onBlur={() => formatDecimalOnBlur("injected_consumption_amount")} onChange={(e) => setData("injected_consumption_amount", normalizeDecimalTyping(e.target.value))} size="small" />
                                                </Grid>
                                                <Grid size={{ xs: 12, md: 6 }}>
                                                    <TextField
                                                        fullWidth
                                                        label="Margem de desconto (%)"
                                                        value={data.injected_consumption_discount_percent}
                                                        error={Boolean(errors.injected_consumption_discount_percent)}
                                                        helperText={errors.injected_consumption_discount_percent || "Ex: 20 ou 20.50 — entre 0 e 100"}
                                                        onFocus={() => { if (Number.isNaN(parseBrazilianNumber(data.injected_consumption_discount_percent))) setData("injected_consumption_discount_percent", ""); }}
                                                        onBlur={() => { const n = parseBrazilianNumber(data.injected_consumption_discount_percent); if (!Number.isNaN(n)) setData("injected_consumption_discount_percent", Math.min(100, Math.max(0, n)).toFixed(2)); }}
                                                        onChange={(e) => setData("injected_consumption_discount_percent", normalizeDecimalTyping(e.target.value))}
                                                        size="small"
                                                    />
                                                </Grid>
                                            </Grid>

                                            <Divider />

                                            <SearchableSelect
                                                fullWidth
                                                size="small"
                                                label="Unidade Consumidora"
                                                value={data.consumer_unit_id}
                                                onChange={(value) => setData("consumer_unit_id", value)}
                                                options={[
                                                    { value: "", label: "Nenhuma" },
                                                    ...consumerUnits.map((uc) => ({ value: uc.id, label: uc.display_label || uc.uc_code })),
                                                ]}
                                                error={Boolean(errors.consumer_unit_id)}
                                                helperText={errors.consumer_unit_id}
                                            />

                                            <SearchableSelect
                                                fullWidth
                                                size="small"
                                                label="Usina vinculada"
                                                value={data.usina_id}
                                                onChange={(value) => setData("usina_id", value)}
                                                options={[
                                                    { value: "", label: "Nenhuma" },
                                                    ...usinas.map((u) => ({
                                                        value: u.id,
                                                        label: `UC ${u.uc || u.id}${suggestedUsinaId === u.id ? " — sugerida" : ""}`,
                                                    })),
                                                ]}
                                                error={Boolean(errors.usina_id)}
                                                helperText={errors.usina_id}
                                            />

                                            <TextField fullWidth multiline rows={4} label="Observações da revisão" value={data.review_notes} error={Boolean(errors.review_notes)} helperText={errors.review_notes} onChange={(e) => setData("review_notes", e.target.value)} size="small" />

                                            <Button fullWidth type="submit" variant="contained" disabled={processing || !hasUnsavedChanges || Boolean(activeCharge)} startIcon={<IconDeviceFloppy size={18} />} sx={{ fontWeight: 700, py: 1.2 }}>
                                                {processing ? "Salvando..." : "Salvar Correções"}
                                            </Button>
                                            {bill.review_status !== "approved" && (
                                                <Typography variant="caption" color="text.secondary" textAlign="center">
                                                    Salvar não aprova a fatura. Depois de salvar, clique em “Aprovar” na aba de dados: ao aprovar, a cobrança já é gerada e aberta.
                                                </Typography>
                                            )}
                                        </Stack>
                                    </form>
                                </TabPanel>

                                {/* TAB: Pendências */}
                                <TabPanel value="pendencias" sx={{ p: 2.5 }}>
                                    <SectionHeader icon={<IconListCheck size={18} color="#fff" />} label="Pendências da Fatura de Concessionária" gradient={pendingIssues.length > 0 ? "linear-gradient(135deg,#ef4444,#dc2626)" : "linear-gradient(135deg,#10b981,#059669)"} />
                                    {bill.issues?.length > 0 ? (
                                        <Stack spacing={1.5}>
                                            {bill.issues.map((issue) => (
                                                <Paper key={issue.id} variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: issue.is_resolved ? "success.light" : "warning.light", bgcolor: issue.is_resolved ? "rgba(16,185,129,0.04)" : "rgba(245,158,11,0.04)" }}>
                                                    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "center" }} justifyContent="space-between" spacing={2}>
                                                        <Box>
                                                            <Stack direction="row" alignItems="center" spacing={1} mb={0.25}>
                                                                {issue.is_resolved ? <IconCircleCheck size={16} color="#10b981" /> : <IconAlertTriangle size={16} color="#f59e0b" />}
                                                                <Typography fontWeight={700} variant="body2">
                                                                    {issue.message || issue.description || issue.type || `Pendência #${issue.id}`}
                                                                </Typography>
                                                            </Stack>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {issue.is_resolved ? "Resolvida" : "Pendente de resolução"}
                                                            </Typography>
                                                        </Box>
                                                        {!issue.is_resolved && (
                                                            <Button size="small" color="success" variant="outlined" startIcon={<IconCheck size={14} />} onClick={() => resolveIssue(issue.id)} sx={{ flexShrink: 0, fontWeight: 700 }}>
                                                                Resolver
                                                            </Button>
                                                        )}
                                                    </Stack>
                                                </Paper>
                                            ))}
                                        </Stack>
                                    ) : (
                                        <Stack alignItems="center" py={4} spacing={1}>
                                            <IconCircleCheck size={48} color="#10b981" />
                                            <Typography color="text.secondary">Nenhuma pendência encontrada.</Typography>
                                        </Stack>
                                    )}
                                </TabPanel>
                            </TabContext>
                        </Box>
                    </Card>
                </Grid>

                {/* RIGHT COLUMN */}
                <Grid size={{ xs: 12, md: 5 }}>
                    {/* Resumo técnico */}
                    <Card sx={{ borderRadius: "var(--cv-radius-xl)", border: "1px solid var(--cv-border-soft)", boxShadow: "var(--cv-shadow-md)", mb: 3 }}>
                        <CardContent sx={{ p: 2.5 }}>
                            <SectionHeader icon={<IconInfoCircle size={18} color="#fff" />} label="Resumo Técnico" gradient="var(--cv-gradient-primary)" />
                            <Stack spacing={0}>
                                <InfoRow label="Campos analisados">{requiredFields.length}</InfoRow>
                                <InfoRow label="Campos inválidos">
                                    <Typography variant="body2" fontWeight={700} color={invalidFields.length > 0 ? "error.main" : "success.main"}>
                                        {invalidFields.length}
                                    </Typography>
                                </InfoRow>
                                <InfoRow label="Alterações pendentes">
                                    <Typography variant="body2" fontWeight={700} color={hasUnsavedChanges ? "warning.main" : "text.primary"}>
                                        {hasUnsavedChanges ? "Sim" : "Não"}
                                    </Typography>
                                </InfoRow>
                                <InfoRow label="Status da Extração de Dados">{bill.parser_status ? getStatusLabel(bill.parser_status) : "Sem status"}</InfoRow>
                                <InfoRow label="Arquivo PDF">
                                    <Typography variant="body2" fontWeight={700} color={!bill.pdf_original_name ? "error.main" : "text.primary"} noWrap sx={{ maxWidth: 180 }}>
                                        {bill.pdf_original_name || "Inválido"}
                                    </Typography>
                                </InfoRow>
                                <InfoRow label="Origem">{bill.import_source || "—"}</InfoRow>
                            </Stack>
                        </CardContent>
                    </Card>

                    {/* PDF viewer */}
                    <Card sx={{ borderRadius: "var(--cv-radius-xl)", border: "1px solid var(--cv-border-soft)", boxShadow: "var(--cv-shadow-md)" }}>
                        <CardContent sx={{ p: 2.5 }}>
                            <SectionHeader icon={<IconFileInvoice size={18} color="#fff" />} label="PDF da Fatura de Concessionária" gradient="var(--cv-gradient-primary)" />
                            <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
                                <iframe
                                    src={route("consultor.cliente.faturas.pdf", bill.id)}
                                    title="PDF da fatura de concessionária"
                                    style={{ width: "100%", height: "560px", border: "none", display: "block" }}
                                />
                            </Box>
                            <Button fullWidth href={route("consultor.cliente.faturas.pdf", bill.id)} target="_blank" variant="outlined" startIcon={<IconExternalLink size={16} />} sx={{ mt: 1.5, fontWeight: 700 }}>
                                Abrir em nova aba
                            </Button>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* ── Dialog: Excluir fatura de concessionária ──────────────────────────────── */}
            <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 900 }}>Excluir Fatura de Concessionária</DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2.5 }}>
                    <Alert severity="error" sx={{ mb: 2 }}>Esta ação não pode ser desfeita.</Alert>
                    <Typography>
                        Deseja excluir permanentemente a fatura de concessionária <strong>#{bill.id}</strong>
                        {bill.client_profile?.nome || bill.client_profile?.razao_social
                            ? ` de ${bill.client_profile.nome || bill.client_profile.razao_social}`
                            : ""}?
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                        Serão removidos o PDF, as pendências, as cobranças geradas e os boletos/transações de pagamento vinculados a esta fatura de concessionária.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2.5 }}>
                    <Button variant="outlined" color="inherit" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancelar</Button>
                    <Button variant="contained" color="error" onClick={confirmDelete} disabled={deleting}>
                        Excluir Permanentemente
                    </Button>
                </DialogActions>
            </Dialog>
        </Layout>
    );
};

export default Page;
