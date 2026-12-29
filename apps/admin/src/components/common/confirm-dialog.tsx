"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslations } from "next-intl";

export interface Confirmation {
  title: string;
  description?: string;
  action: () => void;
}

export default function ConfirmDialog({
  request,
  dismiss,
}: {
  request: Confirmation | null;
  dismiss: () => void;
}) {
  const t = useTranslations("common");
  return (
    <Dialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogTitle>{request?.title}</DialogTitle>
        {request?.description && (
          <DialogDescription>{request.description}</DialogDescription>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={dismiss}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              dismiss();
              request?.action();
            }}
          >
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
