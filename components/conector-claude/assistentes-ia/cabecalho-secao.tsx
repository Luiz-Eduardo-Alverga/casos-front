/** Ícone em círculo, nome e o que vier ao lado (pílula, botão) das seções Softflow e Brainiac. */
export function CabecalhoSecao({
  icone,
  nome,
  children,
}: {
  icone: React.ReactNode;
  nome: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-text-primary">
        {icone}
      </span>
      <h3 className="text-base font-semibold text-text-primary">{nome}</h3>
      {children}
    </div>
  );
}
