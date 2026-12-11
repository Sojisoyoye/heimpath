import { AxiosError } from "axios"
import { ApiError } from "./client/core/ApiError"
import { i18next } from "./i18n"

function extractErrorMessage(err: Error): string {
  if (err instanceof AxiosError) {
    if (err.code === "ERR_NETWORK") {
      return i18next.t("common:toast.connectionMessage")
    }
    return err.message
  }

  if (err instanceof ApiError) {
    const errDetail = (err.body as Record<string, unknown>)?.detail
    if (Array.isArray(errDetail) && errDetail.length > 0) {
      return errDetail[0]?.message ?? i18next.t("common:toast.validationFailed")
    }
    if (typeof errDetail === "string" && errDetail) {
      return errDetail
    }
    // Structured detail: {code, message}
    const detailMessage = (errDetail as { message?: unknown } | undefined)
      ?.message
    if (typeof detailMessage === "string" && detailMessage) {
      return detailMessage
    }
  }

  return err.message || i18next.t("common:toast.unexpectedError")
}

function extractErrorTitle(err: Error): string {
  if (err instanceof AxiosError && err.code === "ERR_NETWORK") {
    return i18next.t("common:toast.connectionError")
  }

  if (err instanceof ApiError) {
    if (err.status === 429) return i18next.t("common:toast.tooManyRequests")
    if (err.status === 422) return i18next.t("common:toast.validationError")
    if (err.status >= 500) return i18next.t("common:toast.serverError")
  }

  return i18next.t("common:toast.error")
}

export const handleError = function (
  this: (description: string, title?: string) => void,
  err: Error,
) {
  const errorMessage = extractErrorMessage(err)
  const errorTitle = extractErrorTitle(err)
  this(errorMessage, errorTitle)
}

export const getInitials = (name: string): string => {
  return name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
}
