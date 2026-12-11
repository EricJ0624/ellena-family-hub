type Props = {
  src: string;
  className?: string;
};

export function FamilyLogShareMapImage({ src, className }: Props) {
  return (
    <div
      className={
        className ??
        'relative min-h-24 min-w-0 flex-1 overflow-hidden rounded-md border border-slate-200 bg-slate-100'
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
    </div>
  );
}
