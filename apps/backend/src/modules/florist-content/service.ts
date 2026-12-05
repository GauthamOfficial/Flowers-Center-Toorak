import type { Context } from "@medusajs/framework/types"
import { InjectManager, InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import { FloristEnquiry } from "./models/florist-enquiry"
import { FloristPage } from "./models/florist-page"
import { FloristPageRevision } from "./models/florist-page-revision"
import { FloristNotice } from "./models/florist-notice"
import { FloristReview } from "./models/florist-review"
import { FloristSubscription } from "./models/florist-subscription"
import { FloristRedirect } from "./models/florist-redirect"
import { FloristHandleRecord } from "./models/florist-handle-record"
import { FloristMediaAsset } from "./models/florist-media-asset"
import { FloristSiteSetting } from "./models/florist-site-setting"
import { newsletterConfirmationLifetime } from "./newsletter-token"

type EnquiryInput = {
  name: string
  email: string
  phone: string | null
  service_handle: string
  event_date: string | null
  message: string
}

export default class FloristContentService extends MedusaService({
  FloristPage,
  FloristPageRevision,
  FloristEnquiry,
  FloristNotice,
  FloristReview,
  FloristSubscription,
  FloristRedirect,
  FloristHandleRecord,
  FloristMediaAsset,
  FloristSiteSetting,
}) {
  @InjectManager()
  async acceptEnquiry(input: EnquiryInput, @MedusaContext() context: Context = {}) {
    await this.recordEnquiry(input, context)
  }

  @InjectTransactionManager()
  protected async recordEnquiry(input: EnquiryInput, @MedusaContext() context: Context = {}) {
    const now = new Date()
    const enquiry = await this.createFloristEnquiries({ ...input, consent_at: now }, context)
    await this.createFloristNotices({
      kind: "enquiry_received",
      reference: enquiry.id,
      event_key: `enquiry_received/${enquiry.id}`,
      next_attempt_at: now,
    }, context)
  }

  @InjectManager()
  async acceptNewsletter(email: string, version: string, @MedusaContext() context: Context = {}) {
    await this.recordNewsletter(email, version, context)
  }

  @InjectTransactionManager()
  protected async recordNewsletter(email: string, version: string, @MedusaContext() context: Context = {}) {
    const now = new Date()
    const [active] = await this.listFloristSubscriptions({
      email, status: ["pending", "confirmed"],
    }, { take: 1 }, context)
    if (active?.status === "confirmed" ||
        active?.terms_version === version && now.getTime() - new Date(active.requested_at).getTime() < newsletterConfirmationLifetime) return
    const recent = await this.listFloristSubscriptions({
      email, requested_at: { $gte: new Date(now.getTime() - 86_400_000) },
    }, { take: 3 }, context)
    if (recent.length >= 3) return
    if (active) {
      await this.updateFloristSubscriptions({ id: active.id, status: "superseded" }, context)
    }
    const contact = await this.createFloristSubscriptions({
      email, terms_version: version, source: "storefront_footer", requested_at: now,
    }, context)
    await this.createFloristNotices({
      kind: "newsletter_confirm", reference: contact.id,
      event_key: `newsletter_confirm/${contact.id}`, next_attempt_at: now,
    }, context)
  }
}
