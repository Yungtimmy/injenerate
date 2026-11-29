import { Icon } from "@/components/Icon";

export function DownloadButton({
  id,
  className,
  label,
  busy,
  onClick,
}: {
  id?: string;
  className: string;
  label: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" id={id} className={className} onClick={onClick} disabled={busy} aria-busy={busy || undefined}>
      <Icon name="dl" />
      {label}
    </button>
  );
}
