interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="bg-surface border border-hairline rounded-lg max-w-md w-full p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-action-title" className="font-serif text-xl text-brand leading-snug">
          {title}
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed mt-2.5">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-10 px-4 border border-hairline rounded-md text-sm font-medium text-ink-muted hover:text-ink hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-10 px-5 rounded-md text-sm font-medium text-white disabled:opacity-50 transition-colors whitespace-nowrap ${
              destructive
                ? 'bg-festival hover:opacity-90'
                : 'bg-brand hover:bg-brand-hover'
            }`}
          >
            {busy ? 'Saving…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
