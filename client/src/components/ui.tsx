import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Loader2, X, CheckCircle2, AlertCircle, Info } from 'lucide-react';

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

// ---------- Botón ----------
type Variant = 'primary' | 'secondary' | 'danger' | 'success' | 'warning' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white active:bg-brand-700 shadow-sm shadow-brand-600/30',
  secondary:
    'bg-slate-100 text-slate-800 active:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:active:bg-slate-700',
  danger: 'bg-rose-600 text-white active:bg-rose-700 shadow-sm shadow-rose-600/30',
  success: 'bg-emerald-600 text-white active:bg-emerald-700 shadow-sm shadow-emerald-600/30',
  warning: 'bg-amber-500 text-white active:bg-amber-600 shadow-sm shadow-amber-500/30',
  ghost: 'bg-transparent text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800',
};

export function Button({
  variant = 'primary',
  loading,
  className,
  children,
  icon,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'inline-flex min-h-[52px] select-none items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100',
        VARIANTS[variant],
        className
      )}
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  className,
  children,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition active:scale-95 active:bg-slate-200 dark:text-slate-300 dark:active:bg-slate-700',
        className
      )}
    >
      {children}
    </button>
  );
}

// ---------- Campos ----------
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full min-h-[52px] rounded-2xl border border-slate-200 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

// ---------- Tarjeta ----------
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-slate-200/70 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      {children}
    </div>
  );
}

// ---------- Badge ----------
export function Badge({ tone, children }: { tone: 'green' | 'amber' | 'slate' | 'blue' | 'rose'; children: ReactNode }) {
  const tones = {
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    blue: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', tones[tone])}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: 'off' | 'working' | 'paused' }) {
  if (status === 'working')
    return (
      <Badge tone="green">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Trabajando
      </Badge>
    );
  if (status === 'paused')
    return (
      <Badge tone="amber">
        <span className="h-2 w-2 rounded-full bg-amber-500" /> En pausa
      </Badge>
    );
  return (
    <Badge tone="slate">
      <span className="h-2 w-2 rounded-full bg-slate-400" /> Fuera de turno
    </Badge>
  );
}

// ---------- Spinner / vacío ----------
export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center justify-center py-10 text-slate-400', className)}>
      <Loader2 className="h-7 w-7 animate-spin" />
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-slate-100 p-4 text-slate-400 dark:bg-slate-800">{icon}</div>
      <p className="font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
    </div>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

// ---------- Modal (hoja inferior en móvil) ----------
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const [visible, setVisible] = useState(open);
  useEffect(() => {
    if (open) setVisible(true);
    else {
      const t = setTimeout(() => setVisible(false), 200);
      return () => clearTimeout(t);
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className={cn('absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-white shadow-2xl transition-transform duration-200 dark:bg-slate-900 sm:rounded-[28px]',
          open ? 'translate-y-0' : 'translate-y-full sm:translate-y-8'
        )}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
          <IconButton label="Cerrar" onClick={onClose}>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-slate-100 px-5 pb-safe-4 pt-3 dark:border-slate-800">{footer}</div>}
        {!footer && <div className="pb-safe-2" />}
      </div>
    </div>
  );
}

// ---------- Confirmación ----------
export function ConfirmModal({
  open,
  title,
  message,
  confirmText = 'Confirmar',
  variant = 'primary',
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmText?: string;
  variant?: Variant;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant={variant} loading={loading} onClick={onConfirm}>
            {confirmText}
          </Button>
        </div>
      }
    >
      <div className="text-slate-600 dark:text-slate-300">{message}</div>
    </Modal>
  );
}

// ---------- Toasts ----------
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}
let toastListener: ((t: ToastItem) => void) | null = null;
let toastId = 0;

export function toast(text: string, kind: ToastKind = 'success') {
  toastListener?.({ id: ++toastId, kind, text });
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    toastListener = (t) => {
      setItems((prev) => [...prev.slice(-2), t]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), 3200);
    };
    return () => {
      toastListener = null;
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-safe-3 z-[60] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg animate-[toastIn_.2s_ease-out]',
            t.kind === 'success' && 'bg-emerald-600',
            t.kind === 'error' && 'bg-rose-600',
            t.kind === 'info' && 'bg-slate-800'
          )}
        >
          {t.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : t.kind === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <Info className="h-4 w-4 shrink-0" />
          )}
          {t.text}
        </div>
      ))}
    </div>
  );
}

// ---------- Control segmentado ----------
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-[44px] flex-1 rounded-xl text-sm font-semibold transition',
            value === o.value
              ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-950 dark:text-brand-300'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
