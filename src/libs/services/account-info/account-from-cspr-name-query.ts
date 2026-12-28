import { NetworkSetting, getCasperNetwork } from '@src/constants';

import { accountInfoRepository } from '@background/wallet-repositories';

/** The network is part of the key: one CSPR.name can resolve to a different account on each. */
export const getAccountFromCsprNameQueryOptions = (
  csprName: string,
  networkSetting: NetworkSetting
) => ({
  queryKey: ['ACCOUNT_INFO_FROM_CSPR_NAME', csprName, networkSetting],
  queryFn: () =>
    accountInfoRepository.resolveAccountFromCsprName(
      csprName,
      getCasperNetwork(networkSetting),
      false
    )
});
