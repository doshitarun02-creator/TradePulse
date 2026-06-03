import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useEffect } from "react";

function Toast({ open, type = "success", message, onClose }) {
  useEffect(() => {
    if (!open) return undefined;

    const timer = setTimeout(() => {
      onClose?.();
    }, 3200);

    return () => clearTimeout(timer);
  }, [open, onClose]);

  const isError = type === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2 }}
          className="fixed right-4 top-4 z-[70] w-[calc(100%-2rem)] max-w-sm sm:right-6 sm:top-6"
        >
          <div
            className={[
              "flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl",
              isError
                ? "border-red-500/20 bg-red-500/10 text-red-200"
                : "border-emerald-500/20 bg-emerald-500/10 text-emerald-200",
            ].join(" ")}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {message || (isError ? "Something went wrong." : "Success")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onClose?.()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-current/80 transition hover:bg-white/10 hover:text-current"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export default Toast;
