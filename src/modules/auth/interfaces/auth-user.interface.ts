export interface AuthUser {
  id: string;
  sessionId: string;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}
