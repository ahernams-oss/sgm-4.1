import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { buscarMateriaisRequisicao } from "@/lib/materiaisRequisicao.functions";
import { chaveBuscaMateriais, deveAnteciparMateriais, type MaterialRequisicao } from "@/lib/materiaisRequisicao";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function MaterialRequisicaoLista({ grupo, value, codigoComposto, onSelect }: {
  grupo: string; value: string; codigoComposto: (m: MaterialRequisicao) => string;
  onSelect: (m: MaterialRequisicao) => void;
}) {
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [pagina, setPagina] = useState(1);
  const buscar = useServerFn(buscarMateriaisRequisicao);
  const buscaNormalizada = chaveBuscaMateriais(busca);
  useEffect(() => {
    if (buscaNormalizada === buscaAplicada) return;
    const timer = setTimeout(() => { setBuscaAplicada(buscaNormalizada); setPagina(1); }, 250);
    return () => clearTimeout(timer);
  }, [buscaNormalizada, buscaAplicada]);
  const query = useInfiniteQuery({
    queryKey: ["materiais-requisicao", grupo, buscaAplicada], initialPageParam: 0,
    queryFn: ({ pageParam }) => buscar({ data: { busca: buscaAplicada, grupo, offset: pageParam } }),
    getNextPageParam: (ultimo, paginas) => {
      const carregados = paginas.reduce((n, p) => n + p.itens.length, 0);
      return ultimo.itens.length && carregados < ultimo.total ? carregados : undefined;
    }, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false,
  });
  const itens = query.data?.pages.flatMap(p => p.itens) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / 5));
  const pesquisando = buscaNormalizada !== buscaAplicada;
  useEffect(() => {
    if (!pesquisando && !query.isFetching && !query.isError && query.hasNextPage && deveAnteciparMateriais(pagina, itens.length, total)) {
      void query.fetchNextPage();
    }
  }, [pagina, itens.length, total, pesquisando, query.isFetching, query.isError, query.hasNextPage, query.fetchNextPage]);
  const visiveis = pesquisando ? [] : itens.slice((pagina - 1) * 5, pagina * 5);
  return <Command shouldFilter={false}>
    <CommandInput placeholder="Buscar material/serviço..." value={busca} onValueChange={v => { setBusca(v); setPagina(1); }} />
    <CommandList>
      {(query.isPending || pesquisando) && <p className="p-3 text-sm text-muted-foreground" role="status">Carregando materiais...</p>}
      {query.isError && <div className="p-3 text-sm" role="alert">Não foi possível carregar os materiais. <Button type="button" variant="outline" onClick={() => query.hasNextPage ? query.fetchNextPage() : query.refetch()}>Tentar novamente</Button></div>}
      {!query.isPending && !query.isError && !pesquisando && !total && <p className="p-3 text-sm text-muted-foreground">Nenhum material encontrado.</p>}
      <CommandGroup>{visiveis.map(m => <CommandItem key={m.id} value={m.id} onSelect={() => onSelect(m)}>
        <Check className={cn("mr-2 h-4 w-4 shrink-0", value === m.id ? "opacity-100" : "opacity-0")} />
        {codigoComposto(m)} - {m.descricao}
      </CommandItem>)}</CommandGroup>
    </CommandList>
    <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
      <span>{total} itens · página {pagina} de {totalPaginas}<span className="block">{itens.length} itens carregados{query.isFetchingNextPage ? " · Carregando..." : ""}</span></span>
      <div className="flex gap-1">
        <Button type="button" variant="outline" size="sm" className="h-7 px-2" disabled={pagina <= 1 || pesquisando} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
        <Button type="button" variant="outline" size="sm" className="h-7 px-2" disabled={pagina >= totalPaginas || pagina * 5 >= itens.length || pesquisando} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
      </div>
    </div>
  </Command>;
}