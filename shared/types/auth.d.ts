// Session type augmentation for nuxt-auth-utils user and session payloads.
declare module "#auth-utils" {
  interface User {
    id: string;

    firstName: string;
    lastName: string;
    username: string;

    admin: boolean;
  }

  interface UserSession {
    userSessionField: string;
  }

  interface SecureSessionData {
    /** User.sessionVersion when this session was issued. */
    sessionVersion: number;
  }
}

export {};
