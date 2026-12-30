"use client";

import { ApiError, send } from "@/api";
import ComponentCard from "@/components/common/component-card";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LockIcon } from "@/icons";
import { useTranslations } from "next-intl";
import { FormEvent, useState } from "react";

export default function AccountSettings() {
  const t = useTranslations("accountSettings");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    if (newPassword.length < 8 || newPassword.length > 128) {
      setError(t("passwordLength"));
      return;
    }
    if (/\s/.test(newPassword)) {
      setError(t("passwordWhitespace"));
      return;
    }
    if (!/^[\x21-\x7E]+$/.test(newPassword)) {
      setError(t("passwordAscii"));
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      setError(t("passwordUppercase"));
      return;
    }
    if (!/[a-z]/.test(newPassword)) {
      setError(t("passwordLowercase"));
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      setError(t("passwordNumber"));
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newPassword)) {
      setError(t("passwordSpecial"));
      return;
    }
    if (newPassword === currentPassword) {
      setError(t("passwordUnchanged"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }
    setSubmitting(true);
    try {
      await send("/session/password", "POST", { currentPassword, newPassword });
      formElement.reset();
      setOpen(false);
      setSuccess(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401)
        setError(t("currentPasswordIncorrect"));
      else setError(caught instanceof Error ? caught.message : t("saveFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageBreadcrumb title={t("title")} />
      {success && (
        <p role="status" className="success mb-4">
          {t("saved")}
        </p>
      )}
      <ComponentCard title={t("securityTitle")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <LockIcon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-medium text-gray-800 dark:text-white/90">
                {t("changePassword")}
              </h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t("changePasswordDescription")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
          >
            {t("changePassword")}
          </Button>
        </div>
      </ComponentCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("dialogTitle")}</DialogTitle>
            <DialogDescription>{t("dialogDescription")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-5">
            <FieldGroup>
              <Field>
                <FieldLabel>{t("currentPassword")}</FieldLabel>
                <Input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={submitting}
                />
              </Field>
              <Field>
                <FieldLabel>{t("newPassword")}</FieldLabel>
                <Input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={submitting}
                />
              </Field>
              <Field>
                <FieldLabel>{t("confirmPassword")}</FieldLabel>
                <Input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={submitting}
                />
              </Field>
              {error && <FieldError>{error}</FieldError>}
            </FieldGroup>
            <DialogFooter className="mt-1">
              <DialogClose
                render={
                  <Button type="button" variant="outline" disabled={submitting}>
                    {t("cancel")}
                  </Button>
                }
              />
              <Button type="submit" disabled={submitting}>
                {submitting ? t("saving") : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
