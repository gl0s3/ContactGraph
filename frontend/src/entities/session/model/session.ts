export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface AuthResult {
  user: User;
  sessionId: string;
  expiresIn: number;
}
