export type Account = {
  uid: string;
  email: string | null;
  displayName: string;
  handle: string;
  provider: 'firebase' | 'demo';
  createdAt: string;
  minor: boolean;
};

export type AuthInput = {
  email: string;
  password: string;
  displayName?: string;
  minor?: boolean;
};
