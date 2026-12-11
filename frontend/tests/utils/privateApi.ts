import {
  AdminService,
  AuthService,
  CalculatorsService,
  JourneysService,
  OpenAPI,
  UsersService,
  ViewingsService,
} from "../../src/client"
import { firstSuperuser, firstSuperuserPassword } from "../config"

// Node.js direct backend calls (not through the Vite proxy). BACKEND_URL is a
// non-VITE env var so it does not appear in the browser client bundle.
OpenAPI.BASE = process.env.BACKEND_URL ?? "http://localhost:8000"

export const createUser = async ({
  email,
  password,
  paid = false,
}: {
  email: string
  password: string
  /** Paid access, through the superuser flag. */
  paid?: boolean
}) => {
  const tokenResponse = await AuthService.login({
    requestBody: {
      email: firstSuperuser,
      password: firstSuperuserPassword,
    },
  })

  const previousToken = OpenAPI.TOKEN
  OpenAPI.TOKEN = tokenResponse.access_token
  try {
    return await UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: paid,
        full_name: "Test User",
      },
    })
  } finally {
    OpenAPI.TOKEN = previousToken
  }
}

const asUser = async <T>(
  email: string,
  password: string,
  run: () => Promise<T>,
): Promise<T> => {
  const { access_token } = await AuthService.login({
    requestBody: { email, password },
  })
  const previousToken = OpenAPI.TOKEN
  OpenAPI.TOKEN = access_token
  try {
    return await run()
  } finally {
    OpenAPI.TOKEN = previousToken
  }
}

/**
 * A user without paid access who still has a journey and a viewing, as after
 * a pass ends (#312). Paid access comes from a temporary superuser flag.
 */
export const createLapsedUserWithData = async ({
  email,
  password,
}: {
  email: string
  password: string
}) => {
  const user = await asUser(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Lapsed Pass Holder",
      },
    }),
  )
  const { journey, viewing } = await asUser(email, password, async () => ({
    journey: await JourneysService.createJourney({
      requestBody: {
        title: "Flat in Leipzig",
        questionnaire: { property_use: "live_in", budget_euros: 250000 },
      },
    }),
    viewing: await ViewingsService.createViewing({
      requestBody: { address: "Karl-Liebknecht-Str. 1, Leipzig" },
    }),
  }))
  await asUser(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.updateUser({
      userId: user.id,
      requestBody: { is_superuser: false },
    }),
  )
  return { user, journey, viewing }
}

/** Create single-use beta pass codes as the superuser (#320). */
export async function createPassCodes(count = 1): Promise<string[]> {
  const tokenResponse = await AuthService.login({
    requestBody: { email: firstSuperuser, password: firstSuperuserPassword },
  })
  const previousToken = OpenAPI.TOKEN
  OpenAPI.TOKEN = tokenResponse.access_token
  try {
    const rows = await AdminService.createPassCodes({
      requestBody: { count, source: "playwright" },
    })
    return rows.map((row) => row.code)
  } finally {
    OpenAPI.TOKEN = previousToken
  }
}

export interface ISeedEvaluation {
  name: string
  purchasePrice: number
  squareMeters: number
  stateCode: string
  rentPerSqm: number
}

const evaluationInputs = (ev: ISeedEvaluation) => ({
  property_info: {
    address: "",
    state_code: ev.stateCode,
    square_meters: ev.squareMeters,
    purchase_price: ev.purchasePrice,
    broker_fee_percent: 3.57,
    notary_fee_percent: 1.5,
    land_registry_fee_percent: 0.5,
    transfer_tax_percent: 5.5,
  },
  rent: {
    rent_per_sqm: ev.rentPerSqm,
    personal_taxable_income: 70000,
    marginal_tax_rate_percent: 42,
  },
  operating_costs: {
    hausgeld_allocable: 180,
    property_tax_monthly: 15,
    hausgeld_non_allocable: 90,
    reserves_portion: 40,
  },
  financing: {
    loan_percent: 100,
    interest_rate_percent: 3.8,
    repayment_rate_percent: 2,
  },
})

/**
 * A user with saved property evaluations. Saving needs paid access, which
 * comes from a temporary superuser flag; with `paid: false` the flag is
 * removed afterwards, as after a pass ends.
 */
export const createUserWithEvaluations = async ({
  email,
  password,
  evaluations,
  paid,
}: {
  email: string
  password: string
  evaluations: ISeedEvaluation[]
  paid: boolean
}) => {
  const user = await asUser(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Ada Buyer",
      },
    }),
  )
  await asUser(email, password, async () => {
    for (const ev of evaluations) {
      await CalculatorsService.savePropertyEvaluation({
        requestBody: { name: ev.name, inputs: evaluationInputs(ev) },
      })
    }
  })
  if (!paid) {
    await asUser(firstSuperuser, firstSuperuserPassword, () =>
      UsersService.updateUser({
        userId: user.id,
        requestBody: { is_superuser: false },
      }),
    )
  }
  return user
}

/**
 * A user without paid access who saved a property evaluation while they had
 * it (#312). Paid access comes from a temporary superuser flag.
 */
export const createLapsedUserWithEvaluation = async ({
  email,
  password,
  evaluation,
}: {
  email: string
  password: string
  evaluation: Record<string, unknown>
}) => {
  const user = await asUser(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Lapsed Pass Holder",
      },
    }),
  )
  const { access_token } = await AuthService.login({
    requestBody: { email, password },
  })
  const response = await fetch(
    `${OpenAPI.BASE}/api/v1/calculators/property-evaluations`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(evaluation),
    },
  )
  if (response.status !== 201) {
    throw new Error(`Saving the evaluation failed: ${response.status}`)
  }
  const { id } = (await response.json()) as { id: string }
  await asUser(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.updateUser({
      userId: user.id,
      requestBody: { is_superuser: false },
    }),
  )
  return { user, evaluationId: id }
}
