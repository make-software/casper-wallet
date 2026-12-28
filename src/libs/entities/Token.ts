export const NATIVE_CSPR_TOKEN_ID = 'Casper';

interface TokenIdentity {
  id: string;
  contractPackageHash?: string;
}

/** Decided by id, never by name or symbol: a CEP-18 contract chooses both of those freely. */
export const isNativeCsprToken = (
  token: TokenIdentity | null | undefined
): boolean => token?.id === NATIVE_CSPR_TOKEN_ID && !token.contractPackageHash;
