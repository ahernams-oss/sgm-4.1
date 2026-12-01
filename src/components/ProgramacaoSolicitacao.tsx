import { format } from "date-fns";
import { useState } from "react";
import { ptBR } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface Props {
  programado: boolean;
  data: string;
  hora: string;
  onProgramadoChange: (value: boolean) => void;
  onDataChange: (value: string) => void;
  onHoraChange: (value: string) => void;
}

export default function ProgramacaoSolicitacao({ programado, data, hora, onProgramadoChange, onDataChange, onHoraChange }: Props) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const date = data ? new Date(`${data}T12:00:00`) : undefined;
  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center gap-3">
        <Checkbox id="ss-programado" checked={programado} onCheckedChange={value => onProgramadoChange(value === true)} />
        <Label htmlFor="ss-programado" className="cursor-pointer font-medium">Programado</Label>
      </div>
      {programado && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="ss-data-inicio">Data de Início</Label>
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button id="ss-data-inicio" type="button" variant="outline" className="w-full justify-between font-normal">
                  {date ? format(date, "dd/MM/yyyy") : "dd/mm/aaaa"}
                  <CalendarIcon className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto p-0 pointer-events-auto">
                <Calendar mode="single" locale={ptBR} {...(date ? { selected: date } : {})} onSelect={value => { onDataChange(value ? format(value, "yyyy-MM-dd") : ""); setCalendarOpen(false); }} initialFocus className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="ss-hora-inicio">Hora de Início</Label>
            <Input id="ss-hora-inicio" type="time" step={60} value={hora} onChange={event => onHoraChange(event.target.value)} required />
          </div>
        </div>
      )}
    </div>
  );
}