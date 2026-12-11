import { toast } from "sonner"
import { i18next } from "@/i18n"

const useCustomToast = () => {
  const showSuccessToast = (description: string) => {
    toast.success(i18next.t("common:toast.success"), {
      description,
    })
  }

  const showErrorToast = (description: string, title?: string) => {
    toast.error(title ?? i18next.t("common:toast.error"), {
      description,
    })
  }

  return { showSuccessToast, showErrorToast }
}

export default useCustomToast
