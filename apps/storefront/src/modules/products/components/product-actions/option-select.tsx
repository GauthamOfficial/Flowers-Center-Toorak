import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import React from "react"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  name: string
  disabled: boolean
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  name,
  "data-testid": dataTestId,
  disabled,
}) => {
  const filteredOptions = (option.values ?? []).map((v) => v.value)

  return (
    <fieldset className="flex flex-col gap-y-3" disabled={disabled}>
      <legend className="florist-footer-heading !text-[var(--florist-muted)] mb-3">{title}</legend>
      <div
        className="flex flex-wrap justify-between gap-2"
        data-testid={dataTestId}
      >
        {filteredOptions.map((v) => {
          const id = `${name}-${v}`.replace(/[^A-Za-z0-9_-]/g, "-")
          return (
            <div key={v} className="flex-1">
              <input
                type="radio"
                id={id}
                name={name}
                value={v}
                checked={v === current}
                onChange={() => updateOption(option.id, v)}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={clx(
                  "flex items-center justify-center cursor-pointer border h-12 px-3 text-[0.78rem] uppercase tracking-[0.14em] transition-colors duration-300 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--florist-green)] peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed",
                  {
                    "border-[var(--florist-green)] bg-[var(--florist-green)] text-[var(--florist-porcelain)]": v === current,
                    "border-[var(--florist-border)] bg-[var(--florist-porcelain)] hover:border-[var(--florist-ink)]":
                      v !== current,
                  }
                )}
                data-testid="option-button"
              >
                {v}
              </label>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

export default OptionSelect
