import BuscaSelect from "@/components/BuscaSelect";

interface OpcaoCentroCusto {
  id: string;
  nome: string;
}

interface FiltroCentroCustoDestacadoProps {
  value: string;
  onValueChange: (value: string) => void;
  options: OpcaoCentroCusto[];
}

export default function FiltroCentroCustoDestacado({ value, onValueChange, options }: FiltroCentroCustoDestacadoProps) {
  return (
    <div data-testid="filtro-centro-custo-destacado" className="w-full max-w-[45rem] rounded-lg border-2 border-primary/40 bg-primary/5 p-3 space-y-1">
      <p className="text-sm font-semibold text-primary">Centro de Custo</p>
      <BuscaSelect
        label="Filtrar por Centro de Custo"
        value={value}
        onValueChange={onValueChange}
        options={[
          { id: "Todos", descricao: "Todos os Centros de Custo" },
          ...options.map(option => ({ id: option.id, descricao: option.nome })),
        ]}
        placeholder="Todos os Centros de Custo"
        placeholderBusca="Digite parte do centro de custo..."
        limite={100}
      />
    </div>
  );
}
