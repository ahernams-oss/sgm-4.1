import { Children, isValidElement, useEffect, useMemo, useRef, type ReactNode } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useColumnOrder } from "@/hooks/useColumnOrder";

// Grade cujos filhos (cartões ou gráficos, cada um com `key`) o usuário pode trocar de lugar.
// A ordem é só apresentação e fica guardada por usuário e por grade (useColumnOrder).

function Item({ id, organizando, className, children }: { id: string; organizando: boolean; className?: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !organizando });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("relative min-w-0 [&>*]:h-full", isDragging && "z-20 opacity-80", className)}
    >
      {children}
      {organizando && (
        <div
          {...attributes}
          {...listeners}
          aria-label="Arrastar para mudar de lugar"
          className="absolute inset-0 z-10 flex cursor-grab touch-none items-start justify-end rounded-lg border-2 border-dashed border-primary/60 bg-primary/5 p-1.5 active:cursor-grabbing"
        >
          <span className="rounded-md bg-primary p-1 text-primary-foreground shadow-sm">
            <GripVertical className="h-4 w-4" />
          </span>
        </div>
      )}
    </div>
  );
}

export default function GradeReordenavel({ pageKey, className, organizando, restaurar = 0, classes, children }: {
  /** Identifica a grade na preferência guardada do usuário. */
  pageKey: string;
  className?: string;
  organizando: boolean;
  /** Mudar este número devolve a grade à ordem original. */
  restaurar?: number;
  /** Classes extras por item (ex.: ocupar duas colunas). */
  classes?: Record<string, string>;
  children: ReactNode;
}) {
  const itens = Children.toArray(children).filter(isValidElement).map((el) => ({ id: String(el.key ?? "").replace(/^\./, "").replace(/\$/g, ""), el }));
  const chave = itens.map((i) => i.id).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const padrao = useMemo(() => chave.split("|"), [chave]);
  const { order, setOrder, resetOrder } = useColumnOrder(pageKey, padrao);
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ultimoRestaurar = useRef(restaurar);
  useEffect(() => {
    if (restaurar !== ultimoRestaurar.current) { ultimoRestaurar.current = restaurar; void resetOrder(); }
  }, [restaurar, resetOrder]);

  // Ordem guardada + itens novos no fim; itens que não existem mais são ignorados.
  const ids = [...order.filter((id) => padrao.includes(id)), ...padrao.filter((id) => !order.includes(id))];
  const porId = new Map(itens.map((i) => [i.id, i.el]));

  const aoSoltar = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const de = ids.indexOf(String(e.active.id));
    const para = ids.indexOf(String(e.over.id));
    if (de >= 0 && para >= 0) void setOrder(arrayMove(ids, de, para));
  };

  return (
    <DndContext id={`grade-${pageKey}`} sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}>
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={className}>
          {ids.map((id) => (
            <Item key={id} id={id} organizando={organizando} className={classes?.[id]}>{porId.get(id)}</Item>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
