import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

type ExtVariant = 'default' | 'destructive' | 'success' | 'remove' | 'info';

const DOT: Record<ExtVariant, string> = {
  success:     'bg-green-400',
  destructive: 'bg-red-400',
  remove:      'bg-white/30',
  info:        'bg-blue-400',
  default:     'bg-white/40',
};

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const variant = (props.variant ?? 'default') as ExtVariant;
        return (
          // @ts-expect-error — extended variants
          <Toast key={id} {...props}>
            {/* Color dot */}
            <span className={`mt-0.5 shrink-0 w-2 h-2 rounded-full ${DOT[variant] ?? DOT.default}`} />
            <div className="flex-1 min-w-0">
              {title && (
                <ToastTitle className="text-xs font-semibold leading-snug">
                  {title}
                </ToastTitle>
              )}
              {description && (
                <ToastDescription className="text-[11px] opacity-75 leading-snug mt-0.5 line-clamp-2">
                  {description}
                </ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}

