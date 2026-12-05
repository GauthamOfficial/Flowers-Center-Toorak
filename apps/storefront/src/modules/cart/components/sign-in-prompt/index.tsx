import { Button, Heading, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const SignInPrompt = () => {
  return (
    <div className="florist-panel-soft flex flex-col gap-4 small:flex-row small:items-center small:justify-between">
      <div>
        <Heading level="h2" className="!text-[1.6rem] leading-tight">
          Already have an account?
        </Heading>
        <Text className="mt-1 text-sm font-light text-[var(--florist-muted)]">
          Sign in for a better experience.
        </Text>
      </div>
      <div>
        <LocalizedClientLink href="/account">
          <Button variant="secondary" className="h-11 px-6" data-testid="sign-in-button">
            Sign in
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default SignInPrompt
