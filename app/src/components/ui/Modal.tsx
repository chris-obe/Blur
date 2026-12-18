import type { ReactNode } from 'react';
import { useModalDialog } from '../../hooks/useModalDialog';

interface ModalProps {
  onClose: () => void;
  children: ReactNode;
  widthClassName?: string;
  labelledBy?: string;
}

export function Modal({ onClose, children, widthClassName = 'max-w-lg', labelledBy }: ModalProps) {
  const ref = useModalDialog();
  return (
    <dialog
      ref={ref}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-auto border border-line bg-bg p-0 text-fg backdrop:bg-black/50 ${widthClassName}`}
      aria-labelledby={labelledBy}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div>{children}</div>
    </dialog>
  );
}
