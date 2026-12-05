import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareReservation } from "../modules/florist-fulfillment/checkout"

export type PrepareInput = Parameters<typeof prepareReservation>[1]

const reserveFloristSlotStep = createStep(
  "reserve-florist-slot",
  async (input: PrepareInput, { container }) =>
    new StepResponse(await prepareReservation(container, input))
)

export const prepareFloristCheckoutWorkflow = createWorkflow(
  "prepare-florist-checkout",
  (input: PrepareInput) => new WorkflowResponse(reserveFloristSlotStep(input))
)
