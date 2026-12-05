import { defineWidgetConfig } from "@medusajs/admin-sdk"
// Loads the Admin brand theme for the whole dashboard; widget modules are bundled on start.
import "../styles/florist-admin.css"

/** Brand mark above the Admin sign-in form. */
const FloristBrand = () => (
  <div className="florist-admin-brand">
    <strong>Flowers Center Toorak</strong>
    <span>Studio admin</span>
    <p>Sign in to manage orders, products and content</p>
  </div>
)

export const config = defineWidgetConfig({ zone: "login.before" })
export default FloristBrand
