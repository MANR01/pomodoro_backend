export interface AuthUser {
  id: string;
}

export interface AccessTokenPayload {
  sub: string;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}
