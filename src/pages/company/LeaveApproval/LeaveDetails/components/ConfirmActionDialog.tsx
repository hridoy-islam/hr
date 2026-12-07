import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  title: string;
  message: React.ReactNode;
  warning?: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmActionDialog: React.FC<Props> = ({
  open,
  title,
  message,
  warning,
  confirmLabel,
  busy,
  onCancel,
  onConfirm
}) => (
  <Dialog open={open} onOpenChange={(v) => !v && !busy && onCancel()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-black">
          <AlertTriangle className="h-5 w-5 text-red-500" />
          {title}
        </DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <p className="text-sm text-black">{message}</p>
        {warning && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            {warning}
          </div>
        )}
      </div>
      <DialogFooter className="mt-4">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? 'Please wait...' : confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default ConfirmActionDialog;
