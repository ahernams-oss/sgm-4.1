import * as React from 'react'
import {
  Body, Container, Head, Heading, Html, Preview, Text, Hr, Section, Img,
} from '@react-email/components'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = "LASANT CONSTRUÇÕES"
const LOGO_URL = "https://coordinate-finder.lovable.app/__l5e/assets-v1/5a89feaa-50bb-4659-ad17-c29629bff31f/logo-lasant.png"

interface ItemResumo {
  descricao: string
  quantidade: string
  unidade: string
  fabricante?: string
}

interface RequisicaoCompraAbertaProps {
  pedido?: string
  dataSolicitacao?: string
  solicitante?: string
  cliente?: string
  localEntrega?: string
  prioridade?: string
  entregaPrevista?: string
  justificativa?: string
  itens?: ItemResumo[]
  itensOmitidos?: number
}

const RequisicaoCompraAbertaEmail = ({
  pedido, dataSolicitacao, solicitante, cliente, localEntrega, prioridade,
  entregaPrevista, justificativa, itens = [], itensOmitidos = 0,
}: RequisicaoCompraAbertaProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>{`Nova solicitação de compra ${pedido || ''}${cliente ? ` — ${cliente}` : ''}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={headerSection}>
          <Img src={LOGO_URL} width="164" height="67" alt="Lasant Construções" style={logo} />
          <Heading style={h1}>{SITE_NAME}</Heading>
          <Text style={subtitle}>Nova Solicitação de Compra</Text>
        </Section>

        <Hr style={divider} />

        <Text style={text}>
          Foi aberta no SGM a solicitação de compra <strong>{pedido || '---'}</strong>.
        </Text>

        <Section style={detailsBox}>
          <Detalhe rotulo="Nº da solicitação" valor={pedido} />
          <Detalhe rotulo="Data da solicitação" valor={dataSolicitacao} />
          <Detalhe rotulo="Solicitante" valor={solicitante} />
          <Detalhe rotulo="Cliente / Centro de custo" valor={cliente} />
          <Detalhe rotulo="Local de entrega" valor={localEntrega} />
          <Detalhe rotulo="Prioridade" valor={prioridade} />
          <Detalhe rotulo="Entrega desejada" valor={entregaPrevista} />
          <Detalhe rotulo="Justificativa" valor={justificativa} />
        </Section>

        <Text style={sectionTitle}>Itens ({itens.length + itensOmitidos})</Text>
        {itens.map((item, i) => (
          <Section key={i} style={itemRow}>
            <Text style={itemDesc}>{i + 1}. {item.descricao}</Text>
            <Text style={itemMeta}>
              Quantidade: {item.quantidade} {item.unidade}
              {item.fabricante ? ` · Fabricante: ${item.fabricante}` : ''}
            </Text>
          </Section>
        ))}
        {itensOmitidos > 0 && (
          <Text style={itemMeta}>… e mais {itensOmitidos} item(ns). Consulte a solicitação completa no SGM.</Text>
        )}

        <Hr style={divider} />

        <Text style={footer}>Mensagem automática do SGM — {SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

const Detalhe = ({ rotulo, valor }: { rotulo: string; valor?: string }) =>
  valor ? (
    <>
      <Text style={detailLabel}>{rotulo}</Text>
      <Text style={detailValue}>{valor}</Text>
    </>
  ) : null

export const template = {
  component: RequisicaoCompraAbertaEmail,
  subject: (data: Record<string, any>) =>
    `Nova solicitação de compra ${data.pedido || ''}${data.cliente ? ` — ${data.cliente}` : ''}`.trim(),
  displayName: 'Solicitação de Compra aberta',
  previewData: {
    pedido: '128/2026',
    dataSolicitacao: '15/12/2026 15:26',
    solicitante: 'João Silva',
    cliente: 'Jardim Botânico',
    localEntrega: 'Almoxarifado central',
    prioridade: 'ALTA',
    entregaPrevista: '20/12/2026',
    justificativa: 'Reposição de material para manutenção preventiva.',
    itens: [
      { descricao: 'Cabo flexível 2,5 mm²', quantidade: '200', unidade: 'M', fabricante: 'Prysmian' },
      { descricao: 'Disjuntor monopolar 20 A', quantidade: '10', unidade: 'UN' },
    ],
    itensOmitidos: 0,
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', Arial, sans-serif" }
const container = { padding: '24px 32px', maxWidth: '580px', margin: '0 auto' }
const headerSection = { textAlign: 'center' as const, paddingBottom: '8px' }
const logo = { display: 'block', margin: '0 auto 16px', maxWidth: '164px', height: 'auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#1e3a6e', margin: '0 0 4px' }
const subtitle = { fontSize: '16px', color: '#4a5568', margin: '0', fontWeight: '500' as const }
const divider = { borderColor: '#e2e8f0', margin: '20px 0' }
const text = { fontSize: '14px', color: '#2d3748', lineHeight: '1.6', margin: '0 0 14px' }
const detailsBox = {
  backgroundColor: '#f7fafc', borderRadius: '8px', padding: '16px 20px',
  margin: '16px 0', border: '1px solid #e2e8f0',
}
const detailLabel = {
  fontSize: '11px', color: '#718096', textTransform: 'uppercase' as const,
  letterSpacing: '0.5px', margin: '0 0 2px', fontWeight: '600' as const,
}
const detailValue = { fontSize: '14px', color: '#1a202c', margin: '0 0 12px', fontWeight: '500' as const }
const sectionTitle = { fontSize: '14px', color: '#1e3a6e', fontWeight: '700' as const, margin: '20px 0 8px' }
const itemRow = { borderBottom: '1px solid #e2e8f0', padding: '8px 0' }
const itemDesc = { fontSize: '14px', color: '#1a202c', margin: '0 0 2px', fontWeight: '500' as const }
const itemMeta = { fontSize: '13px', color: '#4a5568', margin: '0' }
const footer = { fontSize: '13px', color: '#718096', lineHeight: '1.6', margin: '0' }
