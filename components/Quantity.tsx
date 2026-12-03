import { Icon } from './Icon';

export function Quantity({ value, name, onChange, disabled = false }: { value: number; name: string; onChange: (delta: number) => void; disabled?: boolean }) {
  return <div className="quantity"><button type="button" aria-label={`Diminuir ${name}`} onClick={() => onChange(-1)} disabled={disabled}><Icon name="minus" size={14}/></button><span aria-label={`${value} unidades`}>{value}</span><button type="button" aria-label={`Aumentar ${name}`} onClick={() => onChange(1)} disabled={disabled || value >= 20}><Icon name="plus" size={14}/></button></div>;
}
