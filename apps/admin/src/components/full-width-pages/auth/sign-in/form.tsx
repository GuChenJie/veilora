"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { useSession } from "@/context/session-context";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { signInSchema, type SignInValues } from "./schema";

export default function SignInForm() {
  const t = useTranslations("auth");
  const { signIn } = useSession();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { loginName: "", password: "" },
    mode: "onTouched",
  });

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(signIn)(event)}
      className="space-y-5"
    >
      <Field data-invalid={Boolean(errors.loginName)}>
        <FieldLabel>
          {t("account")}{" "}
          <span aria-hidden="true" className="text-red-500">
            *
          </span>
        </FieldLabel>
        <Input
          {...register("loginName")}
          autoComplete="username"
          required
          aria-invalid={!!errors.loginName}
        />
        {errors.loginName && <FieldError>{t("accountRequired")}</FieldError>}
      </Field>
      <Field data-invalid={Boolean(errors.password)}>
        <FieldLabel>
          {t("password")}{" "}
          <span aria-hidden="true" className="text-red-500">
            *
          </span>
        </FieldLabel>
        <InputGroup>
          <InputGroupInput
            {...register("password")}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={!!errors.password}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="button"
              size="icon-xs"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={t(showPassword ? "hidePassword" : "showPassword")}
            >
              {showPassword ? <EyeIcon /> : <EyeCloseIcon />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        {errors.password && <FieldError>{t("passwordRequired")}</FieldError>}
      </Field>
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {t(isSubmitting ? "signingIn" : "signIn")}
      </Button>
    </form>
  );
}
