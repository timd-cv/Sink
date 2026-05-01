import { authenticateRequest } from '../utils/auth/check'

export default eventHandler(async (event) => {
  await authenticateRequest(event)
})
