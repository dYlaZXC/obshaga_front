/** The signed-in staff member, as the app sees them (shared by server and client). */
export interface SessionUser {
  id: number;
  email: string;
  name: string;
}
