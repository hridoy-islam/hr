import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface Props {
  /** Employee whose status is about to change; null keeps the dialog closed */
  employee: Record<string, any> | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function StatusChangeDialog({
  employee,
  busy,
  onCancel,
  onConfirm
}: Props) {
  // Keep the last employee so the text does not change while the dialog closes
  const [shown, setShown] = useState(employee);
  useEffect(() => {
    if (employee) setShown(employee);
  }, [employee]);

  const current = employee || shown;
  const deactivating = current?.status === 'active';
  const name =
    `${current?.firstName ?? ''} ${current?.lastName ?? ''}`.trim() ||
    current?.name ||
    'this employee';

  return (
    <Dialog
      open={!!employee}
      onOpenChange={(open) => !open && !busy && onCancel()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-black">
            {deactivating ? 'Deactivate Employee' : 'Activate Employee'}
          </DialogTitle>
          <DialogDescription className="pt-2 text-black">
            Are you sure you want to make <strong>{name}</strong>{' '}
            {deactivating ? 'inactive' : 'active'}?{' '}
            {deactivating
              ? 'They will move to Former Employees and will not be able to log in.'
              : 'They will move back to All Employees and will be able to log in again.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={deactivating ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy
              ? 'Please wait...'
              : deactivating
                ? 'Make Inactive'
                : 'Make Active'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
