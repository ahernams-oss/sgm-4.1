export interface CartaoCesta { codigo: string; controle: number; nome: string; cpf?: string; local: string; localRetirada?: string; dataRetirada: string; }

interface ClienteOpcaoCesta {
  id: string;
  tipo: "Cliente" | "Fornecedor";
  nome: string;
  nomeFantasia?: string;
  codigo?: number;
  cnpj?: string;
}

/** O seletor da campanha lista somente clientes e permite localizar pelos dados cadastrais. */
export function opcoesClientesCesta<T extends ClienteOpcaoCesta>(clientes: T[]) {
  const opcoes = clientes
    .filter(cliente => cliente.tipo === "Cliente")
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map(cliente => ({
      id: cliente.id,
      descricao: `${cliente.codigo ? `${cliente.codigo} — ` : ""}${cliente.nome}`,
      textoBusca: `${cliente.codigo ?? ""} ${cliente.nome} ${cliente.nomeFantasia ?? ""} ${cliente.cnpj ?? ""}`,
    }));
  return [{ id: "", descricao: "Todos os clientes acessíveis", textoBusca: "todos clientes acessíveis" }, ...opcoes];
}

const PREFIXO = "SGM-CESTA:";

export function diaBrasiliaCesta(agora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(agora);
  return ["year", "month", "day"].map(tipo => partes.find(p => p.type === tipo)?.value ?? "").join("-");
}

/** Data e horário civis de Brasília, sem conversão pelo fuso do aparelho. */
export function formatarRetiradaKit(data: string | null, hora?: string | null): string {
  if (!data) return "—";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}${hora ? ` às ${hora.slice(0, 5)}` : ""}`;
}

export function horarioRetiradaKitValido(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

export function validadeQrCesta(data: string | null, hoje = diaBrasiliaCesta()) {
  if (!data) return "sem_data";
  if (data < hoje) return "expirado";
  if (data > hoje) return "fora_do_dia";
  return "valido";
}

export type SelecaoClientesCesta = string | readonly string[];

/** Lista vazia representa todos os clientes já carregados pelo escopo de acesso do usuário. */
export function clienteCestaSelecionado(clienteId: string | undefined, selecao: SelecaoClientesCesta): boolean {
  const ids = typeof selecao === "string" ? (selecao ? [selecao] : []) : selecao;
  return ids.length === 0 || (!!clienteId && ids.includes(clienteId));
}

export function novosFuncionariosCesta<T extends { id: string; status: string; clienteId: string }>(funcionarios: T[], existentes: { funcionario_id: string }[], clientes: SelecaoClientesCesta) {
  const ids = new Set(existentes.map(l => l.funcionario_id));
  return funcionarios.filter(f => f.status === "Ativo" && clienteCestaSelecionado(f.clienteId, clientes) && !ids.has(f.id));
}

export function pendentesCestaPorCliente<T extends { id: string; funcionario_id: string; retirado_em: string | null }>(cartoes: T[], clientesDosFuncionarios: Map<string, { clienteId: string }>, clientes: SelecaoClientesCesta) {
  return cartoes.filter(l => !l.retirado_em && clienteCestaSelecionado(clientesDosFuncionarios.get(l.funcionario_id)?.clienteId, clientes));
}

/** Conteúdo gravado no QR do cartão. */
export const conteudoQrCesta = (codigo: string) => `${PREFIXO}${codigo}`;

/** Extrai o código do cartão lido; retorna null quando o QR não é um cartão de cesta. */
export function codigoDoQr(texto: string): string | null {
  const t = texto.trim();
  if (!t.startsWith(PREFIXO)) return null;
  const c = t.slice(PREFIXO.length);
  return /^[0-9a-f]{32}$/.test(c) ? c : null;
}

function carregarImagem(src: string): Promise<string> {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d")?.drawImage(img, 0, 0); ok(c.toDataURL("image/png")); };
    img.onerror = falha;
    img.src = src;
  });
}

/** Gera PDF A4 com 4 cartões por página (2x2), no modelo Lasant. */
export async function gerarPdfCartoesCesta(cartoes: CartaoCesta[], campanha: string) {
  let logo: string | null = null;
  try { logo = await carregarImagem("/Logo_Lasant.png"); } catch { /* sem logo */ }
  const pdf = await criarPdfCartoesCesta(cartoes, campanha, logo);
  pdf.save(`cartoes-${campanha.replace(/\s+/g, "-")}.pdf`);
}

/** Shared renderer: no browser APIs; sending creates only the employee's card. */
export async function criarPdfCartoesCesta(cartoes: CartaoCesta[], campanha: string, logo: string | null = null, formatoIndividual = false) {
  const [{ jsPDF }, QR] = await Promise.all([import("jspdf"), import("qrcode")]);
  const individual = formatoIndividual && cartoes.length === 1;
  const pdf = new jsPDF({ unit: "mm", format: individual ? [114, 155] : "a4" });
  const W = 90, H = 135, X = [12, 108], Y = [10, 152];
  const azul: [number, number, number] = [27, 42, 74], ouro: [number, number, number] = [232, 168, 48];
  for (let i = 0; i < cartoes.length; i++) {
    const c = cartoes[i];
    if (!c) continue;
    if (i > 0 && i % 4 === 0) pdf.addPage();
    const x = X[i % 2] ?? 12, y = Y[Math.floor((i % 4) / 2)] ?? 10;
    pdf.setDrawColor(200); pdf.setLineDashPattern([1.5, 1.5], 0); pdf.rect(x, y, W, H); pdf.setLineDashPattern([], 0);
    pdf.setLineWidth(0.8); pdf.setDrawColor(...azul); pdf.line(x + W - 30, y + 5, x + W - 5, y + 5); pdf.line(x + W - 5, y + 5, x + W - 5, y + 25);
    pdf.line(x + 5, y + H - 5, x + 30, y + H - 5); pdf.line(x + 5, y + H - 5, x + 5, y + H - 25);
    pdf.setDrawColor(...ouro); pdf.line(x + W - 28, y + 8, x + W - 8, y + 8); pdf.line(x + 8, y + H - 8, x + 26, y + H - 8);
    pdf.setLineWidth(0.2);
    if (logo) pdf.addImage(logo, "PNG", x + 18, y + 9, 54, 16);
    else { pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.setTextColor(...azul); pdf.text("LASANT", x + W / 2, y + 21, { align: "center" }); }
    const qr = await QR.toDataURL(conteudoQrCesta(c.codigo), { margin: 1, width: 400, errorCorrectionLevel: "M" });
    pdf.addImage(qr, "PNG", x + 25, y + 29, 40, 40);
    pdf.setFontSize(7); pdf.setTextColor(120); pdf.text(campanha, x + W / 2, y + 73, { align: "center" });
    // Marca d'água: árvore de Natal e mensagem
    const gs = (pdf as unknown as { GState?: new (o: { opacity: number }) => unknown; setGState?: (g: unknown) => void });
    if (gs.GState && gs.setGState) gs.setGState.call(pdf, new gs.GState({ opacity: 0.12 }));
    const cx = x + W / 2, base = y + 122;
    pdf.setFillColor(22, 120, 60);
    pdf.triangle(cx, base - 44, cx - 16, base - 22, cx + 16, base - 22, "F");
    pdf.triangle(cx, base - 34, cx - 22, base - 8, cx + 22, base - 8, "F");
    pdf.triangle(cx, base - 22, cx - 28, base + 6, cx + 28, base + 6, "F");
    pdf.setFillColor(120, 70, 30); pdf.rect(cx - 4, base + 6, 8, 6, "F");
    pdf.setFillColor(...ouro); pdf.circle(cx, base - 45, 2.5, "F");
    if (gs.GState && gs.setGState) gs.setGState.call(pdf, new gs.GState({ opacity: 1 }));
    pdf.setFont("helvetica", "bolditalic"); pdf.setFontSize(13); pdf.setTextColor(176, 30, 40);
    pdf.text("Feliz Natal!", x + W / 2, y + 79, { align: "center" });
    const campos: [string, string][] = [["Colaborador:", c.nome], ["CPF:", c.cpf || "—"], ["Local de trabalho:", c.local], ["Local de retirada:", c.localRetirada || "—"], ["Data de retirada do kit:", c.dataRetirada], ["Controle interno:", String(c.controle)]];
    let ty = y + 85;
    for (const [rot, val] of campos) {
      pdf.setTextColor(...azul); pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.text(rot, x + 10, ty);
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(40);
      const linhas = (pdf.splitTextToSize(val, W - 20) as string[]).slice(0, 1);
      pdf.text(linhas, x + 10, ty + 3.8);
      ty += 8;
    }
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(6); pdf.setTextColor(80);
    pdf.text("Após esta data, gere um novo cartão. Horário de Brasília.", x + W / 2, y + H - 2, { align: "center" });
  }
  return pdf;
}
