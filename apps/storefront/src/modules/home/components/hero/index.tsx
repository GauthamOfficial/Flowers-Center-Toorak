import { STORE_NAME } from "@lib/store-name"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading } from "@modules/common/components/ui"
const Hero = () => {
  return (
    <div className="h-[75vh] w-full border-b border-ui-border-base relative bg-ui-bg-subtle">
      <div className="absolute inset-0 z-10 flex flex-col justify-center items-center text-center small:p-32 gap-6">
        <Heading
          level="h1"
          className="text-3xl leading-10 text-ui-fg-base font-normal"
        >
          {STORE_NAME}
        </Heading>
        <LocalizedClientLink href="/store" className="underline underline-offset-4">
          Shop all
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default Hero
