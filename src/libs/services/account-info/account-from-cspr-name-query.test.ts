import { NetworkSetting } from '@src/constants';

import { accountInfoRepository } from '@background/wallet-repositories';

import { getAccountFromCsprNameQueryOptions } from './account-from-cspr-name-query';

jest.mock('@background/wallet-repositories', () => ({
  accountInfoRepository: { resolveAccountFromCsprName: jest.fn() }
}));

describe('getAccountFromCsprNameQueryOptions', () => {
  it('keys the same name separately on each network', () => {
    const mainnet = getAccountFromCsprNameQueryOptions(
      'bob.cspr',
      NetworkSetting.Mainnet
    );
    const testnet = getAccountFromCsprNameQueryOptions(
      'bob.cspr',
      NetworkSetting.Testnet
    );

    expect(mainnet.queryKey).toContain(NetworkSetting.Mainnet);
    expect(testnet.queryKey).toContain(NetworkSetting.Testnet);
    expect(mainnet.queryKey).not.toEqual(testnet.queryKey);
  });

  it('asks the network it is keyed by', async () => {
    await getAccountFromCsprNameQueryOptions(
      'bob.cspr',
      NetworkSetting.Testnet
    ).queryFn();

    expect(
      accountInfoRepository.resolveAccountFromCsprName
    ).toHaveBeenCalledWith('bob.cspr', 'testnet', false);
  });
});
