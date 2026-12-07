export interface ProblemContract {
  type: string
  title: string
  status: number
  detail?: string
  instance: string
  requestId?: string
  errors?: unknown
}
