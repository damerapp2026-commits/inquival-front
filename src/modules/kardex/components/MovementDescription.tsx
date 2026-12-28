import type { StockMovement } from '../types';

function cancellationLines(movement: StockMovement): string[] | undefined {
  const cancellation = movement.saleCancellation;
  if (!cancellation) return;

  const title = movement.movementType === 'SALE' ? 'Salida de venta anulada' : 'Reposición por anulación';
  return [
    cancellation.saleNumber ? `${title} · ${cancellation.saleNumber}` : title,
    `Cliente: ${cancellation.clientName || 'Sin cliente registrado'}`,
    `Vendedor: ${cancellation.sellerName || 'Sin vendedor registrado'}`,
    `Motivo: ${cancellation.reason || 'Sin motivo registrado'}`,
  ];
}

export function movementDescriptionForExport(movement: StockMovement): string {
  return cancellationLines(movement)?.join(' | ') ?? (movement.displayDescription || movement.description);
}

export function MovementDescription({ movement, className }: { movement: StockMovement; className: string }) {
  const lines = cancellationLines(movement);
  if (lines) {
    const [title, ...details] = lines;
    return (
      <div className="max-w-xs whitespace-normal break-words">
        <div className="font-medium text-gray-800">{title}</div>
        {details.map(line => <div key={line} className="text-xs text-gray-600">{line}</div>)}
      </div>
    );
  }

  const description = movement.displayDescription || movement.description;
  return <span className={className} title={description}>{description}</span>;
}
