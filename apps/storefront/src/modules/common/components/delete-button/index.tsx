import { deleteLineItem } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { Spinner, Trash } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import { useState } from "react"

const DeleteButton = ({
  id,
  children,
  className,
  label = "Remove item",
  "data-testid": testId,
}: {
  id: string
  children?: React.ReactNode
  className?: string
  label?: string
  "data-testid"?: string
}) => {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState("")

  const handleDelete = async (id: string) => {
    setIsDeleting(true)
    setError("")
    await deleteLineItem(id)
      .then(notifyCartUpdated)
      .catch((error) => {
        setError(error instanceof Error ? error.message : "The item could not be removed.")
        setIsDeleting(false)
      })
  }

  return (
    <div
      className={clx(
        "flex items-center justify-between text-small-regular",
        className
      )}
    >
      <button
        className="flex gap-x-1 text-ui-fg-subtle hover:text-ui-fg-base cursor-pointer"
        onClick={() => handleDelete(id)}
        type="button"
        aria-label={label}
        disabled={isDeleting}
        data-testid={testId}
      >
        {isDeleting ? <Spinner className="animate-spin" /> : <Trash />}
        <span>{children}</span>
      </button>
      {error && <span role="alert" className="text-red-800">{error}</span>}
    </div>
  )
}

export default DeleteButton
