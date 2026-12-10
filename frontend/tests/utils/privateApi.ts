import {
  AdminService,
  AuthService,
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
}: {
  email: string
  password: string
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
