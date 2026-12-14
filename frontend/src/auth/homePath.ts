import type { Role } from '../api/client'

// Where each role lands after login.
export const homePath: Record<Role, string> = {
  admin: '/admin',
  student: '/student',
}
